---
title: Snapshot Builder
description: buildSnapshot and verifySnapshot — staging, determinism, gates, and safe replacement.
order: 4
---

`snapshot.ts` is the largest tools module (about 870 lines). `buildSnapshot` is roughly a 300-line function. It is the highest-value refactor target in tools (see [Status & Priorities](/more/assessment)), so this page walks through it in order.

## `buildSnapshot(options)`

```ts
interface BuildSnapshotOptions {
  baseline: Baseline;          // from loadBaseline()
  outputDir: string;
  dataVersion: string;         // explicit semver, e.g. "1.0.0" or "0.0.0-catalog-audit"
  builderVersion?: string;     // tools package version (0.0.0 in source)
  builderCommit?: string;      // full SHA of this repo — required for release
  inventoriesDir?: string;     // draft-only override
  assetManifestPath?: string;  // accepted assets/manifest.json
  assetOrigin?: string;        // https origin; must match the manifest
  releaseReady?: boolean;      // request release gates (throws if unmet)
}
```

### Phase 1: output safety

- `outputDir` must be **outside** the source checkout.
- An existing `outputDir` may contain only `manifest.json`, `pokemon-data.sqlite3.db`, `generated`, `reports`, and `assets`. Anything else is refused.
- If an existing manifest is `releaseReady`, remember that: an accepted snapshot cannot be replaced by a draft.
- Create the staging directory `.<name>.staging-XXXX` **next to** the output, on the same filesystem, so the final rename is atomic.

### Phase 2: inputs and issues

- `loadInventoryReview` produces the review issues.
- Load the asset manifest, or synthesize an empty unapproved one listing every required URL as `missing`.
- Copy each accepted asset byte file once into `staging/assets`. Re-hash it, and treat a mismatch as a hard error.
- `rewriteAssetUrls` replaces source image URLs with owned `origin/assets/sha256/<hash>.<ext>` URLs wherever a checked mapping exists.
- `sourceIdentityIssues`: every frozen required set and card ID is still present.
- `ownedImageIssues`: every image URL is on the owned origin, and no required image is `null`.
- Generated-content check: `generatedSourceIssues` compares the freshly generated `generated/v1` bytes to the files **committed in the fork** at the pinned SHA. Stale or missing files become issues.
- A missing or short `builderCommit` becomes an issue.

### Phase 3: write both formats from one record set

```text
generated/v1/sets.json
generated/v1/search-index.json    toSearchEntry(card, set) for every card
generated/v1/assets.json
generated/v1/cards/<setId>.json   per set
generated/v1/manifest.json        { schemaVersion, counts, files: {path: sha256} }

pokemon-data.sqlite3.db           journal_mode=DELETE, page_size=4096, user_version=1
                                  SQLITE_SCHEMA; one transaction:
                                  identity row + sets + cards (search columns from the SAME entries)
```

Deterministic bytes come from `stableJSON` (sorted keys), ID-sorted records, a fixed page size, and the DELETE journal mode. Two builds in the pinned environment are byte-identical: about 2.9 s per build, verified by `test:catalog` and the data release workflow.

### Phase 4: manifest, reports, verify, replace

- Write the outer `manifest.json`. `releaseReady` is `options.releaseReady === true && issues.length === 0`, and `issues` is sorted and deduplicated.
- Write `reports/`: `baseline.json`, `required-identities.json`, `review.json`, `release-issues.json`, and `candidate-inventories/`, `candidate-provenance/`.
- Run `verifySnapshot(staging)`. **Drafts are verified too.**
- Gates, in order:
  1. `releaseReady` was requested but issues exist: throw `SnapshotValidationError` listing up to 20 issues. Staging is kept as evidence.
  2. The existing output was accepted and the new build is a draft: throw. The accepted output stays.
- Replace: rename `output` to `output.previous-<uuid>`, rename staging to `output`, and roll back if the second rename fails.

> [!NOTE]
> `.previous-<uuid>` backups are never cleaned up automatically. Over many local builds they accumulate. Prune them manually.

## `verifySnapshot(dir, { releaseReady?, baseline? })`

This is an independent re-check. It does not trust the build report:

- Manifest schema; `baseUrl` equals the commit-pinned raw URL; `manifestPath === "generated/v1/manifest.json"`.
- Recomputes every file hash in the content manifest and the outer manifest's DB, content-manifest, and asset-manifest hashes.
- Opens SQLite, checks `PRAGMA integrity_check` and foreign keys, and compares the identity row.
- Reads **every** SQLite record and its query columns and compares them against the browser JSON. It also re-derives `toSearchEntry` and compares that to both the columns and `search-index.json`. A test proves this catches "semantic query-column corruption even after a database checksum is rewritten".
- With `baseline`, checks source fidelity and required identities.
- With `releaseReady`, enforces the full release gate set, including asset bytes, owned URLs, and a clean pin.

## Release-ready requirements, in summary

The entire frozen catalog present; every set with an approved inventory and receipt; no missing printed fields without documented inapplicability; every image on an owned, checked origin; committed `generated/v1` matching the build; a clean source pin; a full `builderCommit`.

The data preview.3 snapshot reports **3,246** issues. The first item is "389 image references still point outside the verified owned asset mapping".
