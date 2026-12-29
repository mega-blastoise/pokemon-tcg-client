---
title: Schema & Errors
description: The Zod data model, schema versioning, and the TCGError taxonomy.
order: 2
---

`schema.ts` is the single source of truth for public records **and** snapshot metadata. The builder in `tcg-tools`, both stores, and the agent all import it. Every object schema is `.strict()`, so an unexpected key is a validation failure, not a silent pass-through.

## Versioning

```ts
export const SCHEMA_VERSION = 1 as const;
```

- `SCHEMA_VERSION` is a **data format** version, independent of npm versions.
- `checkSchemaVersion(value)` runs before Zod parsing so a future format yields `UNSUPPORTED_SCHEMA` rather than a confusing `INVALID_DATA`.
- It applies to the snapshot manifest, the content manifest, the SQLite identity row, and inventories.

Bump it when a reader built for the old version would misread new data: removed fields, changed meaning, or a new required file. Adding a nullable field is still a breaking change, because the schemas are `.strict()` and old clients reject unknown keys. See [Extension Recipes](/more/extending#add-a-field-to-card).

## Models

| Schema | Notes |
| --- | --- |
| `identifierSchema` | `^[A-Za-z0-9][A-Za-z0-9._!?-]*$`, max 200. Allows `!` and `?` for Unown |
| `setIdentifierSchema` | Same, but without `!` and `?`, max 100 |
| `cardSchema` | About 35 fields: identity, classification, HP (`int \| null`), attacks with string `damage`, abilities, rules, weaknesses and resistances, retreat, artist, rarity, flavor, dex numbers, `legalities`, `regulationMark`, `images`, `marketplace`, `variants`, `sources` |
| `setSchema` | `printedTotal` / `reportedTotal` (descriptive) vs `cardCount` (actual), `updatedAtTimezone`, `completeness { kind, cutoff, inventoryHash, reviewed }` |
| `legalityFactSchema` | `status: legal \| banned \| not-legal \| unknown`, `reportedStatus`, `verifiedAt`, `source` |
| `sourceReferenceSchema` | `kind: baseline \| tcgdex \| manual \| ollama \| official`, plus id, url, version, sha256, `observedAt`, `verifiedAt` |
| `searchEntrySchema` | Derived index row: ids, filter fields, `releaseDate`, `normalizedName`, `numberKey`, `text` |
| `inventorySchema` | `kind: fixed \| rolling`, `cutoff`, `expectedIds[]`, `review { approved, reviewedBy, reviewedAt }` |
| `contentManifestSchema` | Inner browser manifest: `files: Record<path, sha256>`, `counts` |
| `snapshotManifestSchema` | Outer manifest. See [Architecture](/foundations/architecture#snapshot-identity-two-manifests) |

`observedAt` (when a source was retrieved) and `verifiedAt` (when someone confirmed it) are deliberately separate fields. Do not populate `verifiedAt` from fetch times.

## `TCGError`

```ts
class TCGError extends Error {
  readonly code: TCGErrorCode;
  readonly status: number | undefined; // HTTP status when a fetch reached a server
  // cause: original error (Zod error, fetch error, SQLite error, abort reason)
}
```

| Code | Raised when | Where |
| --- | --- | --- |
| `CONFIGURATION` | Draft without `allowDraft`; browser without `snapshot`; browser given paths; `databasePath` without a manifest; unreadable manifest | `validation.ts`, both stores |
| `DATA_PACKAGE_MISSING` | Native default resolution cannot import `@johto-ai/tcg-data` | `native-store.ts` |
| `UNSUPPORTED_RUNTIME` | Bun below 1.4.3, Node below 24.6, or no `fetch` / `crypto.subtle` | entries, `browser-store.ts` |
| `UNSUPPORTED_SCHEMA` | `schemaVersion` ≠ 1, missing SQLite JSON functions, non-STRICT tables, or an unknown `requiredFeature` | `validation.ts`, `native-store.ts` |
| `SNAPSHOT_MISMATCH` | Hash, identity, count, `baseUrl`, ID-prefix, or index↔record disagreement | everywhere |
| `INVALID_DATA` | Zod failure on a record, bad JSON or UTF-8, or an unsafe manifest path | `validation.ts`, stores |
| `INVALID_QUERY` | Bad ID syntax, query schema violation, or non-array `getMany` input | `client.ts`, `query.ts` |
| `FETCH_FAILED` | Non-2xx response (`status` set) or a transport exception | `browser-store.ts` |
| `ABORTED` | Creation or request signal aborted | `lifecycle.ts`, `browser-store.ts` |
| `DATABASE_FAILED` | Any non-`TCGError` thrown by SQLite or file reads | `native-store.ts` |
| `CLIENT_CLOSED` | Any call after `close()` | `client.ts`, stores |

> [!TIP]
> When you add a failure mode, reuse a code if callers would handle it the same way. A new code is a public API addition and must be handled in every adapter.

## Validation helpers (`validation.ts`)

- `parseRecord(schema, value, description)` runs `safeParse` and throws `INVALID_DATA` with the Zod error as `cause`.
- `parseSnapshot(value, allowDraft)` checks the version, parses, enforces the draft gate, and enforces the **exact** `baseUrl`.
- `parseJson` keeps syntax errors as `INVALID_DATA`, distinct from transport errors.
- `sha256(bytes)` uses Web Crypto, so it works in every runtime. It copies the input to avoid shared-buffer issues.
- `assertRelativePath` rejects absolute paths, backslashes, empty, `.`, and `..` segments, and `?#%:`. It guards every manifest-supplied path.
