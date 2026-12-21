---
title: Native Store
description: How Bun and Node open, validate, and query the read-only SQLite snapshot.
order: 4
---

`native-store.ts` holds every native behavior. `bun.ts` and `node.ts` supply only a `NativeDriver`:

```ts
interface NativeDriver {
  read(path: string): Promise<Uint8Array>;                    // Bun.file / fs.readFile
  resolveManifestPath(manifestPath: string, dbPath: string): string;
  open(path: string): NativeDatabase;                         // read-only connection
}
interface NativeDatabase {
  get(sql, params?): unknown;  all(sql, params?): unknown[];  close(): void;
}
```

| | Bun | Node |
| --- | --- | --- |
| Driver | `new Database(path, { readonly: true, strict: true })` | `new DatabaseSync(path, { readOnly: true, enableForeignKeyConstraints: true })` |
| Statements | `database.query(sql)`, cached by Bun | `database.prepare(sql)` on every call |
| Caveat | none | `node:sqlite` is **experimental** in 24.x and prints an `ExperimentalWarning` on import. 26.x was quiet in testing. |

Native connection types never appear in public declarations.

## `createNativeStore(options, driver)` sequence

```text
1. throwIfAborted(signal)
2. databasePath without snapshot/manifestPath     → CONFIGURATION
3. no paths at all → import("@johto-ai/tcg-data") → databasePath, manifestPath, loadSnapshot()
                                                    (DATA_PACKAGE_MISSING / CONFIGURATION)
4. snapshot ??= JSON.parse(read(manifestPath))    (fatal UTF-8 decode)
5. parseSnapshot(snapshot, allowDraft)            version, schema, draft gate, exact baseUrl
6. databasePath ??= resolve(dirname(manifestPath), assertRelativePath(manifest.database.path))
7. bytes = read(databasePath); sha256(bytes) === manifest.database.sha256   → SNAPSHOT_MISMATCH
8. open read-only → NativeStore.initialize():
     identity row (snapshot_metadata.key = "identity") == {schemaVersion, dataVersion, source, counts}
     requiredFeatures: "json"   → SELECT json_valid('{}')
                       "strict" → PRAGMA table_list: cards, sets, snapshot_metadata all strict
                       other      → UNSUPPORTED_SCHEMA
     COUNT(*) cards / sets == manifest.counts
9. on any failure after open: store.close(), rethrow
```

> [!WARNING]
> **Step 7 reads the whole database into memory and hashes it** (about 87 MB for the full catalog). That accounts for most of the measured initialization time: about 68 ms on Bun and about 110 ms on Node. It also means peak memory briefly holds the entire file. See [Status & Priorities](/more/assessment) for options such as streaming hashes or caching verification.

## Query execution

- **`getCard`**: `SELECT data FROM cards WHERE id = ?`. Parses the JSON `data` column with `cardSchema` and asserts `card.id === id`.
- **`searchCards`**: two statements from one `cardSqlPlan`: `COUNT(*)`, then `SELECT data … ORDER BY … LIMIT ? OFFSET ?`. Each row is re-validated through Zod.
- **`getSet`**: same pattern as `getCard`.
- **`listSets`**: loads **all** set rows, then reuses the browser's `searchSets` for filtering and ordering, so only one set sorter exists. The result is cloned.

Indexed columns (`normalized_name`, `types`, `number_key`, …) exist only for filtering and ordering. The returned record always comes from the `data` JSON column. The builder writes both from the same normalized record, and `verifySnapshot` checks that they agree.

## Blocking and cancellation

The SQLite calls are **synchronous** behind `async` methods. Cancellation is checked *before* SQL runs, never during it. A long `text` search blocks the event loop for its full duration (measured Bun max of about 106 ms). Server consumers who care should move the client into a worker.

## Errors

`fail(cause)` rethrows `TCGError` unchanged and wraps anything else as `DATABASE_FAILED` with the native error as `cause`. `close()` is idempotent and also wraps driver errors.

## SQLite file format

See `sqlite-schema.ts`. The builder sets `journal_mode = DELETE`, `page_size = 4096`, and `user_version = 1`, so the published file is standalone with no WAL or SHM sidecars. All tables are `STRICT`, and JSON columns carry `CHECK (json_valid(...))`.

```sql
snapshot_metadata(key TEXT PRIMARY KEY, value TEXT NOT NULL) STRICT
sets (id PK, name, series, release_date, data JSON) STRICT
cards(id PK, set_id → sets(id), normalized_name, supertype, types JSON, subtypes JSON,
      rarity, regulation_mark, number_key, release_date, search_text, data JSON) STRICT
```
