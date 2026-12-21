---
title: Baseline & Normalization
description: Loading the pinned fork, preserving frozen identities, and normalizing records without inventing facts.
order: 2
---

## `loadBaseline({ sourceDir, source, baselineCommit? })`

Pre-flight checks, all of which throw:

1. `source.commit` is a full 40-hex SHA. `source.repository` is `owner/name`.
2. `sourceDir` **is** the Git top-level, not a subdirectory.
3. `git rev-parse HEAD` equals the pinned commit.
4. `git status --porcelain` is empty. A dirty checkout is rejected.
5. For the canonical repo, `baselineCommit` must equal `INITIAL_BASELINE_COMMIT` (`39a26a14…`). Fixture repos default to their own commit.
6. `git merge-base --is-ancestor baselineCommit commit`. The pinned commit must descend from the baseline. This requires **full history** (`fetch-depth: 0` in CI).

Loading:

- Reads `sets/en.json`, then `cards/en/<setId>.json` per set. Each file's **original text** is SHA-256 hashed into a `SourceReference { kind: "baseline", id: path, sha256 }` attached to every record.
- Rejects duplicate set or card IDs, and cards whose ID does not start with `<setId>-`.
- Tallies every raw field, missing `artist` / `rarity` / `legalities`, and image hostnames.
- Flags orphan `cards/en/*.json` files with no set.
- Sorts sets and cards by ID for reproducible output.
- **Required identities** come from the baseline commit through `git show <baseline>:sets/en.json` and the card files. Every one must still be present. Otherwise an issue is raised: "a complete subset cannot publish".
- Produces unapproved `candidateInventories` (expected IDs equal current IDs) and `candidateProvenance` (unresolved missing printed fields).

The audit is an observation, not a gate. Its counts (176 sets, 20,635 cards) are never hard-coded as validation constants.

## Normalization rules (`normalize.ts`)

`CARD_FIELDS` and `SET_FIELDS` list every raw key the normalizer understands. `assertKnownFields` throws on anything else, so a new upstream field forces an explicit decision.

| Raw | Normalized | Rule |
| --- | --- | --- |
| `hp: "120"` | `120` | Numeric string to int. Absent becomes `null` |
| `number` | unchanged string | Never parsed |
| `attacks[].damage: "20×"` | unchanged string | |
| `legalities: { standard: "Legal" }` | `{ standard: { status: "unknown", reportedStatus: "Legal", verifiedAt: null, source } , … }` | Never promoted to a ruling |
| absent `legalities` | all three formats `unknown`, `reportedStatus: null` | |
| `updatedAt: "2025/09/25 15:00:00"` | `"2025-09-25T15:00:00"` + `updatedAtTimezone: null` | No invented `Z` |
| `releaseDate: "2025/09/26"` | `"2025-09-26"` | |
| `level`, `ancientTrait` | preserved | Legacy fields are kept |
| `tcgplayer` / `cardmarket` blocks | `marketplace.{tcgplayerId,Url,cardmarketId,Url}` | Prices dropped |
| `total`, `printedTotal` | `reportedTotal`, `printedTotal` | Separate from actual `cardCount` |

Fidelity measured over the full baseline: every card containing `level` (2,404), `ancientTrait` (59), `resistances` (4,925), `attacks` (17,447), `abilities` (4,113), `rules` (6,345), or `regulationMark` (8,360) still has it after normalization.

## Known source anomalies (from the audit)

- **Missing fields:** 1,611 cards have no artist, 295 no rarity, and 191 no legalities. Unknown legality is allowed. Artist and rarity gaps must be resolved or marked inapplicable in receipts.
- **Reported total ≠ actual records:** `sm10` (234 vs 238), `sm11` (260 vs 261), `smp` (250 vs 251), `sve` (8 vs 16), `svp` (75 vs 165), `xy7` (100 vs 101). Reviewed inventories, not totals, decide completeness.
- **Punctuation IDs:** `ex10-!` and `ex10-?` (Unown). Set IDs never contain `!` or `?`, so no unsafe file path can result.
