---
title: Architecture
description: Data flow, snapshot identity, runtime isolation, and the release model.
order: 1
---

## Layers

| Layer | Owns | Never does |
| --- | --- | --- |
| Canonical fork (`pokemon-tcg-data`) | Raw `sets/en.json`, `cards/en/<set>.json`, plus reviewed `inventories/`, `provenance/`, and committed `generated/v1/` | Contain build tooling |
| Tools (`tcg-tools`) | Reading a pinned fork, normalizing, gating, and building and verifying snapshots; drafting imports | Modify the fork, approve data, or publish as a side effect |
| Data (`tcg-data`) | Shipping one finalized SQLite file plus its manifest | Rebuild or validate; it only *locates* files |
| Client (`tcg-client`) | Validating a snapshot, then answering queries identically on every runtime | Write data, call the network on native runtimes, or follow moving branches |
| Agent and apps | Conversational verification of each runtime's client | Ship to end users (all private) |

## Snapshot identity: two manifests

A dataset is identified by **two** manifests. The split avoids a self-referential hash.

```text
manifest.json  (outer "snapshot manifest", shipped in tcg-data and handed to browsers)
├─ schemaVersion: 1, dataVersion: "1.0.0", releaseReady, issues[]
├─ source:   { repository: "mega-blastoise/pokemon-tcg-data", commit: <40-hex> }
├─ builder:  { version, commit, bunVersion, sqliteVersion }
├─ counts:   { sets, cards }
├─ inventoryHash
├─ database: { path: "pokemon-data.sqlite3.db", sha256, requiredFeatures: ["json","strict"] }
├─ browser:  { baseUrl: "https://raw.githubusercontent.com/<repo>/<commit>/",
│              manifestPath: "generated/v1/manifest.json", manifestSha256 }
└─ assets:   { origin, manifestPath, manifestSha256 }

generated/v1/manifest.json  (inner "content manifest", committed INSIDE the fork)
├─ schemaVersion, counts
└─ files: { "sets.json": sha256, "search-index.json": sha256,
            "assets.json": sha256, "cards/<setId>.json": sha256, ... }
```

The inner content manifest lives in the fork, so it cannot contain the fork commit that contains it. The outer manifest is written *after* the fork commit is frozen. It pins that commit and hashes the inner manifest. The SQLite file embeds a `snapshot_metadata.identity` row with `schemaVersion`, `dataVersion`, `source`, and `counts`, but not its own hash.

**Trust chain at runtime:**

- *Native:* manifest → SHA-256 of the whole `.db` file → embedded identity row → `requiredFeatures` probe → row counts.
- *Browser:* manifest → `baseUrl` must equal `raw.githubusercontent.com/<repo>/<commit>/` → inner manifest hash → each fetched file's hash from the inner manifest → schema parse → count and identity cross-checks.

## Runtime isolation

Isolation uses **package export conditions**, not runtime `if` statements. A runtime branch around `import "bun:sqlite"` would still drag the native module into browser bundles.

```json
".": {
  "types":   "./dist/index.d.ts",
  "bun":     "./dist/bun.js",
  "node":    "./dist/node.js",
  "browser": "./dist/browser.js",
  "default": "./dist/browser.js"
}
```

- `client.ts` defines the base `PokemonTCGClient`, whose `protected static createStore` defaults to `createBrowserStore`.
- `bun.ts` and `node.ts` each subclass it and override **only** `createStore` with a `NativeDriver` (file read, path resolve, open read-only DB).
- `createClientAsync` uses `new this(await this.createStore(options))`, so the subclass's factory wins through `this` in a static context.
- `scripts/build-package.ts` bundles each entry separately with its own `target`, keeping `packages: "external"`.

## Data flow for one query

:::tabs
@tab Native (Bun/Node)

```text
tcg.cards.search(q)
  → client.check()                    closed? aborted?
  → normalizeCardQuery(q)             Zod: bounds, defaults, strict keys → INVALID_QUERY
  → NativeStore.searchCards
      cardSqlPlan(q)                  WHERE … instr(search_text, ?) … ORDER BY …
      SELECT COUNT(*) …               total
      SELECT data … LIMIT ? OFFSET ?  page rows
      parseRecord(cardSchema, row)    every returned row is re-validated
  → Page<Card>
```

@tab Browser

```text
tcg.cards.search(q)
  → normalizeCardQuery(q)
  → BrowserStore.searchCards
      index()        fetch search-index.json once (≈11.8 MB raw / 1.26 MB gzip), verify hash, parse
      filter(matchesCard) → sort(compareEntries) → paginate
      sets()         sets.json (cached)
      cards(set)     fetch cards/<setId>.json for each distinct set on the page
      toSearchEntry(card) must deep-equal the index entry → else SNAPSHOT_MISMATCH
  → Page<Card> (structuredClone of frozen cached records)
```

:::

## Release model

Code and data are **independently versioned** streams:

| Stream | Tag | Publishes | Workflow |
| --- | --- | --- | --- |
| Code | `tcg/vX.Y.Z` | `tcg-client` and `tcg-tools` | `.github/workflows/release-code.yml` |
| Data | `tcg/data-vX.Y.Z` | `tcg-data`, with immutable S3/CloudFront assets first | `.github/workflows/release-data.yml` |

Source `package.json` versions stay `0.0.0`. `scripts/stamp-release.ts` stamps copies in a fresh staging directory. A build job produces exact tarballs plus `SHA256SUMS`. A separate privileged `production` environment job re-verifies and publishes **those same bytes** using npm trusted publishing (OIDC). See [Releases](/operations/releases).

## Where the complexity is

These areas concentrate the risk. Review their checks before their helpers:

1. **Shared browser downloads with per-caller cancellation** (`browser-store.ts`, the `Pending.waiters` counter).
2. **Snapshot staging, verification, and atomic replacement** (`tools/src/snapshot.ts`).
3. **Model qualification gating** (`tools/src/ollama.ts`, `requireQualification`).
4. **The release artifact handoff across jobs** (`scripts/release.ts`).
