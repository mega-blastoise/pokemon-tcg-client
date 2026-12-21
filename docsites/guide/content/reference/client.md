---
title: PokemonTCGClient
description: Factory, options, properties, and every resource method.
order: 1
---

```ts
import { PokemonTCGClient } from "@johto-ai/tcg-client";
```

## `PokemonTCGClient.createClientAsync(options?)`

```ts
static createClientAsync(options?: ClientOptions): Promise<PokemonTCGClient>
```

This is the only way to construct a client; the constructor is not public. The promise resolves only after the snapshot has been located and fully validated.

### `ClientOptions`

| Option | Type | Runtimes | Description |
| --- | --- | --- | --- |
| `snapshot` | `SnapshotManifest` | all; **required in browsers** | Explicit snapshot descriptor |
| `manifestPath` | `string` | Bun, Node | Path to `manifest.json`. The database resolves beside it |
| `databasePath` | `string` | Bun, Node | Explicit SQLite path. Needs `snapshot` or `manifestPath` |
| `fetch` | `FetchFunction` | browser | Replacement `fetch` for snapshot files |
| `signal` | `AbortSignal` | all | Cancels creation **and all later calls** on this client |
| `allowDraft` | `boolean` | all | Accept unreleased (`releaseReady: false`) snapshots. Development only |

```ts
type FetchFunction = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;
```

**Throws:** `CONFIGURATION`, `DATA_PACKAGE_MISSING`, `UNSUPPORTED_RUNTIME`, `UNSUPPORTED_SCHEMA`, `SNAPSHOT_MISMATCH`, `INVALID_DATA`, `FETCH_FAILED`, `DATABASE_FAILED`, `ABORTED`.

## Properties

| Property | Type | Description |
| --- | --- | --- |
| `snapshot` | `SnapshotManifest` (frozen) | Identity of the data this client serves |
| `cards` | `CardResource` | Card operations |
| `sets` | `SetResource` | Set operations |

## `close()`

```ts
close(): Promise<void>
```

Releases the database connection or cancels downloads and drops caches. It is idempotent. Every later call throws `CLIENT_CLOSED`.

## `RequestOptions`

Every method takes an optional final argument:

```ts
interface RequestOptions { readonly signal?: AbortSignal }
```

## `cards: CardResource`

### `cards.get(id, options?)`

```ts
get(id: string, options?: RequestOptions): Promise<Card | null>
```

Returns the card, or `null` if this snapshot has no card with that ID. Throws `INVALID_QUERY` for a malformed ID.

### `cards.getMany(ids, options?)`

```ts
getMany(ids: readonly string[], options?: RequestOptions): Promise<(Card | null)[]>
```

Returns an array the same length as `ids`, in the same order. Duplicates are repeated as independent copies, and missing IDs are `null`. Throws `INVALID_QUERY` if `ids` is not an array or any ID is malformed.

### `cards.search(query?, options?)`

```ts
search(query?: CardQuery, options?: RequestOptions): Promise<Page<Card>>
```

Returns one page of matching cards. See [Queries & Pages](/reference/queries).

### `cards.iterate(query?, options?)`

```ts
iterate(query?: CardQuery, options?: RequestOptions): AsyncIterableIterator<Card>
```

Yields every match starting at `query.offset`, loading `query.limit` (default 50, max 250) per internal page.

## `sets: SetResource`

### `sets.get(id, options?)`

```ts
get(id: string, options?: RequestOptions): Promise<CardSet | null>
```

### `sets.list(query?, options?)`

```ts
list(query?: SetQuery, options?: RequestOptions): Promise<Page<CardSet>>
```

### `sets.iterate(query?, options?)`

```ts
iterate(query?: SetQuery, options?: RequestOptions): AsyncIterableIterator<CardSet>
```

## Guarantees

- One client is bound to one snapshot for its lifetime.
- Results are identical across Bun, Node, and browser for the same snapshot and query.
- Returned records are independent copies.
- Resource objects are frozen and safe to destructure: `const { cards } = tcg`.
- Safe for concurrent calls.
