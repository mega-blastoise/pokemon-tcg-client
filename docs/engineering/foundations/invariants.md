---
title: Invariants & Decisions
description: Rules every change must preserve, with the reasoning behind them.
order: 3
---

Treat this page as a review checklist. Each invariant is enforced somewhere in code or tests, and breaking one is a design change, not a refactor.

## Identity

| Invariant | Why | Enforced by |
| --- | --- | --- |
| Canonical IDs are opaque strings. Never derive them from name or collector number. | `cel25c-15_A1` has printed number `15`, `me55c-106p` has `106`, and `ex10-!` / `ex10-?` are real Unown IDs | `identifierSchema`, crosswalk validation, tests in `test-ingestion` and `test-runtime` |
| Collector numbers stay strings (`"182a"`, `"R"`, `"!"`). | Alphanumeric and secret-rare numbers have no numeric identity | `cardSchema.number`, `collectorNumberKey` sort key only |
| Existing IDs are never renamed to match a provider. | The fork is the authority; TCGdex is an import source | `validateCrosswalk`, review gates |
| Every frozen-baseline set and card ID must remain in any release. | Prevents a later commit from quietly publishing a smaller catalog | `sourceIdentityIssues` in `snapshot.ts`, `required-identities.json` |

## Data honesty

| Invariant | Why |
| --- | --- |
| Do not fabricate absent values. `null` means absent; the receipts separate *inapplicable* from *unfinished*. | Absence must stay distinguishable from a known value |
| Legacy legality flags become `reportedStatus` with `status: "unknown"`. | The package does not rule on tournament legality |
| Unzoned timestamps stay unzoned (`updatedAtTimezone: null`). | Appending `Z` would invent a UTC claim |
| HP is a number or `null`. Damage stays a string (`"20×"`, `"10+"`). | Printed expressions are not numbers |
| Unknown source fields **fail** normalization. | New fields must not disappear silently |
| No live prices. Marketplace IDs and URLs are retained only. | Out of scope for v1 |

## Snapshot and runtime

| Invariant | Why |
| --- | --- |
| One client instance equals one frozen snapshot. | Page traversal cannot switch versions mid-iteration |
| Browser `baseUrl` must be exactly `https://raw.githubusercontent.com/<repo>/<commit>/`. | No branch URL or third-party host can change the data |
| Every fetched browser file is hash-checked **before** parsing. | Corruption and tampering show up as `SNAPSHOT_MISMATCH`, never as wrong data |
| Native opens the DB read-only, and only after hashing the whole file. | A tampered or partial file never gets a connection |
| Drafts (`releaseReady: false`) need `allowDraft: true`. | Maintainer snapshots cannot leak into production by default |
| Native imports never enter browser bundles. | Enforced by export conditions plus `smoke-browser.ts` bundle inspection |
| Returned records are clones of frozen cached data. | Callers can mutate results without corrupting the cache |

## API semantics

| Invariant | Detail |
| --- | --- |
| Missing record → `null`. Empty search → empty page. | Never an error, and never confused with failure |
| Failure → `TCGError` with a stable `code`. | Fetch, parse, or DB failure is never turned into an empty result |
| `getMany` preserves order, duplicates, and null positions. | Each duplicate position gets its own clone |
| Text search is literal, AND-ed terms after normalization. | Not Lucene, and no operators |
| Default order: `releaseDate DESC`, then natural number, then `id`. | `id` is the final tie-breaker for every sort |
| Limits are 1–250 (default 50) with a non-negative offset. Unknown query keys are rejected. | Strict Zod schemas |

## Process

| Invariant | Why |
| --- | --- |
| Tools never write to the canonical fork. | Imports produce batch directories; humans copy reviewed changes |
| No command approves its own output. | `review.approved` with `reviewedBy` and an ISO `reviewedAt` with timezone is human-only |
| Snapshot builds never invoke a model or fetch images. | Rebuilds are reproducible from pinned inputs only |
| A failed build preserves the previous output; an accepted snapshot cannot be replaced by a draft. | Staging directory plus rename, with a `.previous-<uuid>` backup |
| Release publishes the exact bytes that were verified, without rebuilding. | Artifacts cross a job boundary and are re-hashed |
| Assets are content-addressed and never deleted. Never `aws s3 sync --delete`. | Old snapshots must keep resolving |
| PR submission and network acquisition require explicit flags (`--execute`, `--acquire`). | Nothing leaves the machine by accident |

## Key decisions (from SPEC.md)

- **Async API over sync SQLite.** One interface everywhere. It is honestly documented as blocking on native runtimes. Measured Bun warm searches have a median of about 31 ms and a max of about 106 ms. Search blocks the event loop.
- **Lexical search without FTS5.** `instr()` scans keep the SQLite file portable, with no extension requirements, and keep behavior identical to the browser's JS filter.
- **Browser loads from GitHub raw at a commit**, not from a CDN of its own. This is zero-infrastructure for text data. Images go to owned S3/CloudFront.
- **Standard format = regulation marks H, I, J.** Derived from printed marks because source legality flags are unverified. This is a hard-coded constant, so rotation requires a code release. See [Status & Priorities](/more/assessment).
