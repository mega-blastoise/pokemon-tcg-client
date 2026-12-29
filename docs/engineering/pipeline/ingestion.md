---
title: TCGdex Ingestion
description: Safe literal parsing, explicit crosswalks, draft batches, resolution receipts, and PR preparation.
order: 5
---

New sets enter from a **local checkout** of `tcgdex/cards-database` at a pinned commit. TCGdex is an *import source*. It never overwrites accepted fork values silently.

## Safe parsing (`parseTCGdexLiteral`)

TCGdex card files are TypeScript modules. The importer **never imports, transpiles, or evaluates** them. It uses `ts.createSourceFile` to get an AST, and that is why `typescript` is a runtime dependency of `tcg-tools`. Accepted syntax: import declarations (ignored), named `const` declarations with literal initializers, and a default export of a literal or of one of those local constants. Expressions may be strings, substitution-free templates, numbers (including negative), booleans, `null`, arrays, and object literals with plain property assignments, optionally wrapped in parentheses, `as`, or `satisfies`. Computed keys, spreads, calls, and duplicate or unsafe property names throw, as does any other statement. Inputs have a size limit and a nesting depth limit of 32. All source reads use `git show <commit>:<path>`, so the working tree is irrelevant.

## The crosswalk

Identity comes **only** from a reviewed crosswalk, never from name matching:

```json
{
  "schemaVersion": 1,
  "sourceRepository": "tcgdex/cards-database",
  "sourceCommit": "<40-hex>",
  "sourceSetId": "me01",
  "sourceDirectory": "data/Mega Evolution/Mega Evolution",
  "setId": "me1",
  "review": { "approved": true, "reviewedBy": "maintainer", "reviewedAt": "2026-11-01T12:00:00-05:00" },
  "cards": [
    { "sourceNumber": "003", "canonicalId": "me1-3", "canonicalNumber": "3" },
    { "sourceNumber": "003-rh", "canonicalId": "me1-3", "canonicalNumber": "3", "variantOf": "me1-3" }
  ]
}
```

`validateCrosswalk` runs before any import and throws unless the crosswalk carries an **approved review receipt** (`reviewedBy` plus an ISO `reviewedAt` with timezone). The identity mapping is itself a human decision. It also rejects unsafe `sourceDirectory` paths, duplicate source numbers, duplicate canonical IDs among primaries, IDs outside `<setId>-`, and any `variantOf` that does not equal its own `canonicalId` and share that primary's `canonicalNumber`. A variant cannot create a new identity. The shipped `examples/crosswalk.json` is deliberately unapproved, so it fails until a reviewer signs it. Covered fixtures include `me01` → `me1`, `30th` → `me55` with alphabetic R/G/B identities, `30th-c` → `me55c` with Classic Charizard and Raikou renumbering, same-name LEGEND halves, promo finish variants, and rule-box or stage errors. See `examples/crosswalk.json`.

## `importTCGdex` → batch directory

```text
<output>/batch.json            schemaVersion, status:"draft", setId, crosswalk, source hashes,
                               per-card: accepted (fork), provider (raw), candidate, proposed, issues
<output>/proposed-cards.json   editable fork-format JSON (variants excluded from primaries)
```

Conflict policy: **existing accepted fork values win**. Provider differences become `conflict` issues. Fields the converter does not map become `unsupported` issues but stay in the provider evidence. Missing values become `missing` issues. The importer does not invent set metadata such as dates, totals, or series. Those still need a reviewed `sets/en.json` entry.

## `validateBatch(batchDir, inventory)`

It re-checks everything from disk rather than trusting `batch.json` summaries. Deleting issue summaries cannot hide source-record issues.

- The crosswalk is still valid, and the proposal matches the mapped identities.
- The inventory covers the exact identities.
- `proposedHash` is the hash of the current proposal.
- `resolutions.json` entries are checked against that hash:

```json
[{ "cardId": "me1-3", "field": "artist", "decision": "keep-accepted",
   "reason": "Fork value matches scan", "evidence": "scan://me1-3", "proposedHash": "<64-hex>" }]
```

| Decision | Valid only if |
| --- | --- |
| `keep-accepted` | The proposed value equals the accepted value |
| `corrected` | The proposed value exists and **differs** from accepted |
| `inapplicable` | Accompanied by a reason and evidence (not for unreadable text) |

Editing `proposed-cards.json` changes `proposedHash`, which invalidates every older receipt. Status is `ready-for-human-review` only with zero errors and zero unresolved issues. Otherwise it is `draft`, and the CLI exits with 2.

## `prepareReview` and `submitDraftPR`

`prepare` writes a fresh review packet (JSON plus `review.md`) with approval unset. `submit` validates the branch name and returns the `gh pr create --repo mega-blastoise/pokemon-tcg-data --head <branch> --draft …` command. It runs that command only with `--execute`. It **never** creates, commits, or pushes the branch.

The fork branch workflow is manual by design:

1. Copy the accepted records and inventory/provenance into a fork branch, then commit.
2. Build against that intermediate SHA (`build-snapshot` requires a clean checkout).
3. Copy the resulting `generated/v1/` into the branch as a second commit.
4. Open the draft PR. Merge only a complete reviewed set, then freeze the merged SHA in `dataset-source.json`.
