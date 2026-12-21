---
title: Pipeline Overview
description: How tcg-tools turns the canonical fork into reviewed, verified snapshots.
order: 1
---

`@johto-ai/tcg-tools` is a **Bun-only** maintainer package of about 4.5k lines. It is a library (`dist/index.js`) plus a CLI (`dist/cli.js`, bin `tcg-tools`). Every command reads pinned inputs, writes to a **fresh** output location, and prints JSON to stdout.

## Two workflows

:::tabs
@tab Release a snapshot

```text
dataset-source.json ──► loadBaseline()          clean checkout @ pinned commit, normalize all records
                           │                     audit + candidate inventories/receipts (unapproved)
                           ▼
                        loadInventoryReview()   committed inventories/en/*.json + provenance/en/*.json
                           │                     (falls back to candidates → issues)
                           ▼
 assets/manifest.json ─► buildSnapshot()         stage → rewrite image URLs → generated/v1 + SQLite
                           │                     → verifySnapshot(staging) → atomic rename
                           ▼
                        verifySnapshot()        independent re-check (+ --release-ready gates)
                           ▼
                        scripts/release.ts prepare data → tarball → publish (assets first, then npm)
```

@tab Add or update a set

```text
TCGdex checkout @ commit + reviewed crosswalk.json
        │
        ▼
 import      → .local/<batch>/batch.json + proposed-cards.json   (drafts, never the fork)
        ▼
 validate    → issues; maintainer writes resolutions.json bound to proposedHash   (exit 2 while draft)
        ▼
 prepare     → review packet (JSON + review.md), approval unset
        ▼
 human copies accepted changes into a fork branch, commits raw + sidecars,
 builds against that SHA, commits generated/v1, opens PR
        ▼
 submit      → prints `gh pr create --draft …` (runs only with --execute)
```

Optional: `extract` (local Ollama) produces draft printed fields for missing text. See [Ollama Extraction](/pipeline/ollama).

:::

## Module map

| Module | Lines | Responsibility |
| --- | --- | --- |
| `baseline.ts` | about 300 | Pin and cleanliness checks, load and normalize, frozen-identity requirements, audit |
| `normalize.ts` | about 330 | Raw fork record to `Card` / `CardSet`, with no invented facts |
| `inventory.ts` | about 320 | Inventory and printed-field receipt validation, plus review loading |
| `snapshot.ts` | about 870 | `buildSnapshot`, `verifySnapshot`, release gates |
| `tcgdex.ts` | about 620 | AST-literal parser, crosswalk, `importTCGdex` |
| `review.ts` | about 400 | `validateBatch`, `prepareReview`, `submitDraftPR` |
| `assets.ts` | about 490 | Asset inventory, bounded acquisition, verification, URL rewrite |
| `ollama.ts` | about 440 | Local endpoint guard, model inspection, extraction, scoring, qualification |
| `files.ts` | about 50 | `sha256`, `stableJson`, `within`, atomic `writeJson`, `gitText` |
| `cli.ts` | about 340 | Argument parsing and dispatch |

## Pins

`dataset-source.json` at the repo root is the single source pin:

```json
{
  "repository": "mega-blastoise/pokemon-tcg-data",
  "commit": "90f27d0e14cefe48ccb2b8922a7a356b2fcf0072",
  "baselineCommit": "39a26a144c8b6ef6c2fb17b2c29d0bb7121e3a11"
}
```

`commit` moves forward as sets are added (here, Delta Reign for data preview.3); `baselineCommit` doesn't. A 1.0 data release also needs `"assetBundle": { "runId", "artifactId", "manifestSha256" }`; see [Releases](/operations/releases). `baselineCommit` is frozen in code as `INITIAL_BASELINE_COMMIT` for the canonical repository and cannot be redefined.

## Exit codes

| Code | Meaning |
| --- | --- |
| `0` | Success. For `build-snapshot`, a *draft* build is still success. Check `releaseReady` in the output. |
| `2` | Data is still unfinished: `audit` found issues, or `validate` / `prepare` status is `draft` |
| `1` | Operational or configuration failure. stderr gets `{"error":"TCG_TOOLS_FAILED","message":…}` |
