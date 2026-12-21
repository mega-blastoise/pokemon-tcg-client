---
title: Status & Priorities
description: What is done, what blocks the first release, and a ranked list of refactors and gaps.
order: 2
---

This page is an assessment written for planning the next phase, based on a full read of the code and the measured local runs from October 2026, updated for the preview releases of December 2026.

## Where things stand

| Area | State |
| --- | --- |
| Client API, three adapters, typed errors, cancellation | **done** Parity verified on the full catalog for Bun 1.4.3, Node 24.6.0, and Node 26.8.1 |
| Snapshot builder and verifier | **done** Byte-identical rebuilds; gates refuse drafts |
| TCGdex ingestion and review packets | **done** Fixture-tested; no real set imported yet |
| Asset pipeline and S3/CloudFront template | **live** Stack deployed; 41,465 images for 176 sets uploaded and served (data preview.2); later releases upload only new sets ([asset ledger](/pipeline/assets#asset-ledger)) |
| npm packages | **previews** Four packages under the `preview` dist-tag, published from a maintainer machine |
| Ollama extraction | **unqualified** Fake-server tested; no model qualified |
| Release workflows | **never run** Previews publish locally; the 1.0 tag workflows still need the `production` environment and npm trusted publishers |
| Real-browser smoke and live CORS | **passing in CI** Packed bundle in real Chromium, plus a live CORS fetch of the pinned fork |
| Chat apps | **working** Private verification tools |

## First-release blockers (ordered)

The data preview.3 snapshot reports **3,246 release issues**. Green CI and asset hosting, the first two blockers in October, are done. What remains:

1. **Remaining images.** 389 image references still point upstream: Delta Reign's cards, symbol and logo, plus 105 images that are gone upstream (HTTP 404/410) and need another source. For 1.0 the accepted bytes must also be pinned as a workflow artifact (`assetBundle`).
2. **Catalog review.** Approve inventories and printed-field receipts for **all 176** sets. That includes 1,611 missing artists, 295 missing rarities, and 6 reported-total discrepancies (`sm10`, `sm11`, `smp`, `sve`, `svp`, `xy7`). This is the largest *human* cost.
3. **Commit `generated/v1`** with the reviewed sidecars into the fork, then pin the merged SHA.
4. **npm trusted publishers and the `production` environment.** The npm scope exists; previews used a maintainer token.

> [!TIP]
> Blocker 3 is manual work across about 350 review files. The highest-leverage tooling investment is probably a **review UI** that renders a set's inventory, candidate receipt, and card images side by side and writes the approved JSON. The web app already has most of the pieces (card grid, detail drawer, Bun server).

## Ranked refactor and improvement list

Ranked by value relative to risk. Items 1–4 are worth doing before the first release.

### 1. Rename the two `stableJSON` / `stableJson` helpers in tools

`normalize.ts` exports `stableJSON`, which **recursively sorts keys**. `files.ts` exports `stableJson`, which **does not**. `snapshot.ts` uses the former. `review.ts` (for `proposedHash`) and `ollama.ts` (for `ollamaConfigHash`) use the latter. Those hashes are correct today only because objects are built in a fixed key order. One case-sensitive character separates "deterministic" from "order-dependent". Rename them to `canonicalJson` and `prettyJson`, and decide which one each hash should use. Duplicate `sha256` helpers exist in both files as well. **Low effort, prevents a subtle receipt-invalidation bug.**

### 2. Make metadata filters case-consistent, or expose facets

`name` and `text` fold case and accents, but `type`, `subtype`, `rarity`, and `regulationMark` are exact and case-sensitive: `type: "fire"` returns 0 results without an error. Pick one:

- (a) fold case for the metadata filters, in both `matchesCard` and `cardSqlPlan`, or
- (b) add a `facets()` / `cards.distinct(field)` API so callers and the agent can discover exact values.

The agent currently hard-codes the 11 energy types in `tools.ts`, which will drift. **(b) is also a consumer feature.**

### 3. Move Standard rotation out of code

`STANDARD_REGULATION_MARKS = ["H","I","J"]` is compiled into the client, so every annual rotation needs a code release even though code and data are deliberately separate streams. Options: put `formats: { standard: { regulationMarks, effectiveDate } }` in the snapshot manifest (a data change, plus a `SCHEMA_VERSION` bump), or accept a client option override. **Decide before 1.0, because it shapes the manifest schema.**

### 4. Split `buildSnapshot` / `verifySnapshot`

`snapshot.ts` is about 870 lines, and `buildSnapshot` is one roughly 300-line function mixing output safety, issue collection, two writers, manifest assembly, gating, and replacement. Extract `collectReleaseIssues()`, `writeBrowserViews()`, `writeSqlite()`, `assembleManifest()`, and `replaceOutput()`. The test suite is strong here (12 targeted tests plus the catalog parity run), so the refactor is safe, and this is where future release gates will be added.

### 5. Streaming hash for native initialization

`createNativeStore` reads the **entire** 87 MB database into memory to hash it, about 68 ms on Bun and 110 ms on Node, with peak memory to match. That runs on every client construction, which matters for serverless or CLI startup. Use `Bun.CryptoHasher` / `crypto.createHash` over a file stream, or offer an opt-in `verify: "identity"` mode that trusts the embedded identity row plus counts, for read-only installs from npm with integrity already checked.

### 6. Browser search performance and memory

- The first search downloads and Zod-parses the 11.8 MB index of about 20k entries. Every search then re-filters and re-sorts all entries. Memoize the last normalized query's ordered matches so pagination does not repeat the work.
- Parsed set files are cached for the client's lifetime, up to about 55 MB after a full traversal. Consider an LRU for set files.
- Consider a compact columnar index format in a future `SCHEMA_VERSION`. Gzip already brings it to 1.26 MB on the wire, so parse time is the main cost.

### 7. Decouple the apps from `.local/catalog-check-*`

The TUI and web app discover snapshots produced by `test:catalog`, which needs a sibling fork checkout. Add a `bun run dev-snapshot` script that builds a draft into `.local/dev-snapshot`, and have `findLocalSnapshot` prefer it.

### 8. Smaller cleanups

- `bun.ts` version check: replace the nested condition with a shared `atLeast(version, [1,4,3])` helper also used by `node.ts`.
- `cli.ts`: one flat `parseArgs` namespace accepts irrelevant flags silently. Give each command its own options and reject flags that do not apply.
- Tests use two layouts (`packages/*/test-*.test.ts` and `packages/tools/test/`). Pick one.
- `packages/data/build.ts` builds with `target: "browser"` even though the module imports `node:fs/promises`. Use `node` to avoid confusion.
- `scripts/release.ts` (about 810 lines) could split by stream. It is well guarded by tests, so this is low priority.
- `.previous-<uuid>` snapshot backups are never pruned.
- Documentation is spread across `SPEC.md`, `IMPLEMENTATION.md`, `RESEARCH.md`, `docs/*.md`, READMEs, and these sites. Make these sites canonical and trim the rest to pointers.

## Consumer-facing gaps (feature backlog)

| Gap | Notes |
| --- | --- |
| No facets or distinct values | See item 2 |
| No numeric filters (HP, retreat, energy cost) | The agent prompt says outright that HP is not filterable |
| No multi-value or OR filters (`types: ["Fire","Water"]`) | Today callers run several searches |
| No persistent browser cache | Each page load re-downloads; IndexedDB or Cache API keyed by content hash would be safe because the content is immutable |
| Text search is substring-based | `"draw"` matches "withdraw"; no word boundaries or phrases |
| `variants` always empty | No baseline card has variants; only TCGdex imports populate them |
| Native search blocks the event loop | Up to about 106 ms measured; document worker usage or add an async worker adapter |
| English only | `language: "en"` is a schema literal |

## Risks to watch

- **`node:sqlite` is experimental** on the supported floor (24.6). API changes in Node minors can break the Node adapter, and the 26.x CI matrix entry is the early warning.
- **GitHub raw as a CDN.** Rate limits and availability are outside your control, and failures surface as `FETCH_FAILED`. Mirroring `generated/v1` to the owned CloudFront origin would require relaxing the exact `baseUrl` rule in `parseSnapshot`, for example by allowing an origin that is also pinned in the manifest.
- **ACP adapter churn.** `claude-agent-acp` is pinned to 0.97.0. The agent relies on `_meta.claudeCode.options` passthrough and on the permission-title format, both of which are unstable surfaces.
