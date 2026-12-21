---
title: Client Design
description: The PokemonTCGClient class, resources, the SnapshotStore contract, and lifecycle.
order: 1
---

`packages/client` is about 1.9k lines and splits into three concerns:

```text
client.ts          public facade: factory, resources, lifecycle, iteration
  └─ SnapshotStore (store.ts)   private boundary every adapter implements
       ├─ NativeStore  (native-store.ts)   ← bun.ts / node.ts supply a NativeDriver
       └─ BrowserStore (browser-store.ts)  ← default
query.ts           pure, runtime-agnostic semantics shared by both stores
schema.ts          Zod models; validation.ts / lifecycle.ts / errors.ts helpers
```

## The factory and the protected constructor

```ts
export class PokemonTCGClient {
  protected static readonly createStore: StoreFactory = createBrowserStore;
  protected constructor(store: SnapshotStore, options: ClientOptions) { … }

  static async createClientAsync(options: ClientOptions = {}) {
    throwIfAborted(options.signal);
    return new this(await this.createStore(options), options);
  }
}
```

- The constructor is `protected`, so storage validation **always completes** before a caller holds an instance. No half-initialized client exists.
- `new this(...)` plus `this.createStore` in a static method is what lets the `bun.ts` and `node.ts` subclasses swap storage without duplicating the class. Biome's `noThisInStatic` is suppressed deliberately.
- Each runtime entry re-exports the **same named symbol** `PokemonTCGClient`, so consumer code is identical and only the resolved file differs.

## Resources

`cards` and `sets` are frozen plain objects of arrow functions, so they can be destructured safely. Every method:

1. Calls `check(request)`: throws `CLIENT_CLOSED` if closed, or `ABORTED` if either the **creation signal** or the request signal is aborted.
2. Validates input. IDs go through `identifierSchema`, and queries go through `normalizeCardQuery` / `normalizeSetQuery`. Both throw `INVALID_QUERY`.
3. Delegates to the store.

Behavior that lives in the facade rather than the stores:

- **`getMany`** dedupes IDs, fetches each once in parallel through `store.getCard`, then maps back to input positions with a `structuredClone` per position. Duplicates therefore never share an object.
- **`iterate`** is an async generator over `search` and `list` pages. `limit` is the internal page size. It advances `offset += page.limit` until `hasMore` is false, and re-checks lifecycle before each yielded item.

> [!NOTE]
> The creation `signal` keeps working for the client's whole lifetime: aborting it fails every later call. This is intentional (it ties a client to a request scope), but it surprises people. The consumer guide documents it.

## The `SnapshotStore` contract

```ts
interface SnapshotStore {
  readonly snapshot: SnapshotManifest;
  getCard(id, options?): Promise<Card | null>;
  searchCards(query: NormalizedCardQuery, options?): Promise<Page<Card>>;
  getSet(id, options?): Promise<CardSet | null>;
  listSets(query: NormalizedSetQuery, options?): Promise<Page<CardSet>>;
  close(): Promise<void>;
}
```

Stores receive **already normalized** queries and must:

- return `null` only for genuinely absent rows;
- validate every record they return against `cardSchema` / `setSchema`;
- wrap foreign failures in `TCGError` (`DATABASE_FAILED`, `FETCH_FAILED`, `INVALID_DATA`, …);
- be idempotent on `close()`.

`StoreFactory = (options) => Promise<SnapshotStore>` must return only a store whose snapshot identity has already been checked.

## `ClientOptions` resolution

| Option | Native | Browser |
| --- | --- | --- |
| `snapshot` | Optional descriptor. Otherwise read from `manifestPath` or the data package | **Required** |
| `manifestPath` | Reads the manifest. The DB resolves as a sibling via `manifest.database.path` | Rejected (`CONFIGURATION`) |
| `databasePath` | Explicit DB. Requires `snapshot` or `manifestPath` | Rejected |
| `fetch` | Ignored | Custom transport (tests, mirrors, auth proxies) |
| `signal` | Cancels creation and all later calls | Same |
| `allowDraft` | Accept `releaseReady: false` | Same |

With **no** paths on native, `loadDataDescriptor()` does a dynamic `import("@johto-ai/tcg-data")`. The package name sits in a variable, so bundlers do not try to resolve it. It uses the descriptor's `databasePath`, `manifestPath`, and `loadSnapshot()`. A missing package throws `DATA_PACKAGE_MISSING`. An installed package without a manifest, as in this workspace before a release, throws `CONFIGURATION`.

## Version guards

- `bun.ts` parses `Bun.version` and requires ≥ 1.4.3.
- `node.ts` parses `process.versions.node` and requires ≥ 24.6.
- The browser store requires `fetch` and `crypto.subtle`. `crypto.subtle` exists only in **secure contexts** (HTTPS or localhost).

## Public exports per entry

All three entries export the same set:

```ts
PokemonTCGClient, TCGError, CARD_FORMATS, STANDARD_REGULATION_MARKS
type CardResource, SetResource, TCGErrorCode, CardFormat, CardQuery, Page, SetQuery,
     Card, CardSet, SnapshotManifest, ClientOptions, FetchFunction, RequestOptions
```

Subpaths `./schema`, `./query`, and `./sqlite-schema` are browser-safe and used by `tcg-tools` and `tcg-data`. They are part of the public surface, so changing them is a semver concern.
