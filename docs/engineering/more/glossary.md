---
title: Glossary
description: Terms used across the codebase and these docs.
order: 3
---

| Term | Meaning |
| --- | --- |
| **Canonical fork** | `mega-blastoise/pokemon-tcg-data`, the authoritative card JSON. Tools read it and never write to it. |
| **Baseline** | The fork's records at `INITIAL_BASELINE_COMMIT` (`39a26a14…`): 176 sets and 20,635 cards. Every later release must keep all of those identities. |
| **Pin** | A full 40-hex Git SHA in `dataset-source.json`. Never a branch. |
| **Snapshot** | One immutable dataset: SQLite file, outer manifest, `generated/v1` browser views, assets, and reports. |
| **Snapshot manifest** (outer) | `manifest.json`. Pins source commit, builder, counts, and the DB, browser, and asset hashes. Shipped in `tcg-data` and handed to browser clients. |
| **Content manifest** (inner) | `generated/v1/manifest.json`. Hashes of every browser JSON file. Committed inside the fork. |
| **Draft** | A snapshot with `releaseReady: false`. Requires `allowDraft: true` to open. |
| **Release-ready** | Every gate passes and `--release-ready` was requested. |
| **Inventory** | A reviewed list of the exact card IDs that make a set complete. Kind is `fixed` or `rolling` (with a cutoff). |
| **Printed-field receipt** | A reviewed record of unresolved and inapplicable printed fields per set (`provenance/en/<set>.json`). |
| **Candidate** | An auto-generated, **unapproved** inventory or receipt describing existing data. |
| **Crosswalk** | A reviewed mapping from TCGdex source numbers to canonical IDs and printed numbers. |
| **Batch** | A draft import directory (`batch.json`, `proposed-cards.json`). |
| **Resolution** | A per-field decision (`keep-accepted`, `corrected`, or `inapplicable`) bound to a `proposedHash`. |
| **Owned asset** | An image served from the project's CloudFront origin under `assets/sha256/<hash>.<ext>`. |
| **Qualification receipt** | Maintainer approval that an exact Ollama config meets agreed accuracy and repeatability criteria. Required for `extract-batch`. |
| **Store** | An internal `SnapshotStore` implementation (`NativeStore` or `BrowserStore`) behind the public client. |
| **Search entry** | The derived per-card row (`SearchEntry`) used for filtering and ordering in both runtimes. |
| **Number key** | `collectorNumberKey(number)`, the natural-sort key. It never replaces the displayed number. |
| **Code stream / data stream** | The two independent release tag families: `tcg/vX.Y.Z` and `tcg/data-vX.Y.Z`. |
| **ACP** | Agent Client Protocol, the stdio JSON-RPC protocol the agent uses to drive Claude via `claude-agent-acp`. |
| **MCP bridge** | The loopback HTTP MCP server that exposes `mcp__tcg__*` tools per session. |
