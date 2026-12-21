---
title: Entry Points
description: Package exports, conditional resolution, and the browser-safe subpaths.
order: 7
---

## `@johto-ai/tcg-client`

| Import | Resolves to | Use |
| --- | --- | --- |
| `@johto-ai/tcg-client` | Bun → `bun.js`; Node → `node.js`; browser and other → `browser.js` | Default. Picks the right adapter |
| `@johto-ai/tcg-client/browser` | `browser.js` | Force the browser client (import maps, workers) |
| `@johto-ai/tcg-client/schema` | `schema.js` | Zod schemas and types: `cardSchema`, `setSchema`, `snapshotManifestSchema`, `SCHEMA_VERSION`, … |
| `@johto-ai/tcg-client/query` | `query.js` | Query schemas and pure helpers (`normalizeSearchText`, `collectorNumberKey`, …) |
| `@johto-ai/tcg-client/sqlite-schema` | `sqlite-schema.js` | SQLite DDL, for tooling |

All entries are ESM with `.d.ts` types. `/schema`, `/query`, and `/sqlite-schema` never import native modules and are safe anywhere.

### Exports from the main entries

```ts
// values
PokemonTCGClient, TCGError, CARD_FORMATS, STANDARD_REGULATION_MARKS
// types
Card, CardSet, SnapshotManifest, CardQuery, SetQuery, Page, CardFormat,
CardResource, SetResource, ClientOptions, RequestOptions, FetchFunction, TCGErrorCode
```

The Bun, Node, and browser entries export the **same names**, so code is portable.

## `@johto-ai/tcg-data`

| Import | Contents | Runtime |
| --- | --- | --- |
| `@johto-ai/tcg-data` | `databasePath`, `manifestPath`, `loadSnapshot()` | Bun and Node only (uses `node:fs`) |
| `@johto-ai/tcg-data/manifest` | The release `manifest.json` | Anywhere, via JSON import |
| `@johto-ai/tcg-data/database` | The SQLite file | Path resolution only |

You rarely import `@johto-ai/tcg-data` directly on native runtimes, because the client finds it automatically.

## Runtime guarantee

Browser bundles built from these entries contain **no** `bun:sqlite`, `node:sqlite`, Node built-ins, or the 87 MB database. This is checked in the release smoke test.
