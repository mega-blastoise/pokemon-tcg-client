---
title: Browser Store
description: Lazy, hash-verified loading of commit-pinned JSON with shared downloads and per-caller cancellation.
order: 5
---

`browser-store.ts` (about 430 lines) is the most intricate client module. It serves the same contract as SQLite using only `fetch`, Web Crypto, and JSON files committed to the fork.

## Published content layout

All files sit under `generated/v1/` in the fork at the pinned commit:

| File | Size, full catalog | Loaded when |
| --- | --- | --- |
| `manifest.json` | small | `initialize()`, always |
| `sets.json` | about 290 KB | First `getCard`, `getSet`, `listSets`, or `search` |
| `search-index.json` | about 11.8 MB raw, about 1.26 MB gzip | First `search` only |
| `cards/<setId>.json` | up to about 870 KB each (54.7 MB total) | On demand, per set |
| `assets.json` | varies | Listed but not read by the client |

The minified browser bundle is about 108 KB (about 31 KB gzip), including Zod.

## Caches

```ts
cache:        Map<"path:expectedHash", Pending>  // raw downloads, shared between callers
parsed:       Map<"sets" | "index" | "cards:<id>", validated & frozen records>
entriesById:  Map<id, SearchEntry>               // only after index() has loaded
lifetime:     AbortController                    // aborted by close()
```

Keying raw downloads by **path plus expected hash** means one path can never serve different content within an instance. Each client is pinned to one snapshot, so caches cannot mix snapshots. Caches are per instance and in memory only. Nothing persists across page loads.

## `fetchJson`: shared downloads, per-caller cancellation

```text
key = path:hash
if no pending entry:
  controller = new AbortController()
  requestSignal = any(controller.signal, lifetime.signal)   ← NOT the caller's signal
  promise = fetch(new URL(path, baseUrl), { signal: requestSignal })
            → !ok → FETCH_FAILED(status)
            → sha256(bytes) !== hash → SNAPSHOT_MISMATCH
            → fatal UTF-8 decode → INVALID_DATA
            → JSON.parse → freeze
  on rejection: evict from cache (so a later call can retry)
pending.waiters++
await withAbort(pending.promise, callerSignal)    ← caller cancels only its own wait
finally:
  pending.waiters--
  if waiters === 0 && !settled: controller.abort(); evict
```

The result:

- Two concurrent callers share one network request.
- If caller A aborts and caller B is still waiting, the download continues for B.
- If the last waiter aborts, the download is aborted and evicted.
- `close()` aborts `lifetime`, which cancels everything.
- Settled downloads stay cached, and cleanup never aborts them.

This is the part most likely to regress. `test-runtime.test.ts` has a dedicated test: "one cancelled browser consumer does not cancel a shared fetch for another".

## Lookups without the index

`getCard(id)` does **not** need the 11.8 MB index. It loads `sets.json`, picks the **longest** set ID such that `id` starts with `setId + "-"` (set IDs may contain `-`), loads that set's card file, and finds the card. A missing set or card returns `null`.

If the index happens to be loaded already, `getCard` also checks that `toSearchEntry(card, set)` equals the index entry, and that absent cards have no index entry.

## Search

1. `index()`: load, validate, and check that the count equals `snapshot.counts.cards` and that IDs are unique. Then populate `entriesById`.
2. `filter(matchesCard)` → `sort(compareEntries)` → `paginate`. This runs over all of about 20k entries on **every** search. Filtered results are not memoized.
3. Load each **distinct** set on the page in parallel.
4. For every page item, re-derive `toSearchEntry(card, set)` and compare it to the index entry with `JSON.stringify`. A mismatch throws `SNAPSHOT_MISMATCH`, which detects a corrupt record and index pair that agree only by ID.
5. Return clones.

## Per-file validation

| File | Checks beyond schema |
| --- | --- |
| content manifest | counts equal the outer manifest; every path is safe; `sets.json` and `search-index.json` are present |
| `sets.json` | length equals `counts.sets`; IDs unique |
| `search-index.json` | length equals `counts.cards`; IDs unique |
| `cards/<set>.json` | length equals `set.cardCount`; every `card.setId === set.id` and `card.id` starts with `set.id-`; IDs unique |

## Transport notes

- URLs are `new URL(contentRoot + path, snapshot.browser.baseUrl)`, always on `raw.githubusercontent.com/<repo>/<commit>/`.
- The `fetch` option lets the web app mirror those URLs to a local server while keeping the hash checks. See [TUI & Web](/apps/frontends).
- GitHub raw rate limits and CORS failures surface as `FETCH_FAILED`. Real cross-origin GitHub fetching is checked by `scripts/smoke-browser.ts` in CI, but has **not** been verified locally (sandboxed Chromium could not launch).
