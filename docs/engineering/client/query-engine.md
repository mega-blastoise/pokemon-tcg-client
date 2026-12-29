---
title: Query Engine
description: Shared normalization, filtering, ordering, pagination, and the SQL plan that mirrors it.
order: 3
---

`query.ts` is browser-safe and pure. The **same functions** produce the build-time search columns, the browser's in-memory filtering, and the native SQL. Cross-runtime parity depends on that sharing.

```text
             toSearchEntry(card, set)  ← used by the builder (SQLite columns + search-index.json)
                      │                   and by the browser store (integrity re-derivation)
     ┌────────────────┴────────────────┐
 matchesCard + compareEntries     cardSqlPlan
 (browser, in JS)                 (native, WHERE / ORDER BY with bound params)
```

## Normalization

```ts
normalizeSearchText(s) =
  s.normalize("NFKD")
   .replace(/[̀-ͯ]/g, "")   // strip combining marks: é → e, Flabébé → flabebe
   .replace(/[’‘]/g, "'")             // curly → straight apostrophes
   .toLowerCase()
   .replace(/\s+/g, " ")
   .trim()
```

`collectorNumberKey(n)` normalizes, then replaces each digit run with `<len padded to 4>:<digits without leading zeros>`. `"2"` becomes `0001:2`, `"10"` becomes `0002:10`, and `"182a"` becomes `0003:182a`. Letters and punctuation stay, so `R` and `!` sort lexically among themselves. `"007"` and `"7"` share a key, and the `id` tie-breaker settles them.

`compareText` is a plain `<` / `>` comparison, **not** `localeCompare`. Sorting is therefore independent of the host locale and identical to SQLite's `BINARY` collation.

## The search document

`toSearchEntry` concatenates `name`, `rules[]`, each attack `name` and `text`, each ability `name` and `text`, and the ancient trait `name` and `text`, then normalizes. Flavor text, artist, and set name are **not** searchable.

## Filter semantics

| Field | Match | Notes |
| --- | --- | --- |
| `name` | normalized substring of `normalizedName` | `"charizard"` matches "Charizard ex" |
| `setId` | exact | |
| `type` | membership in `types[]`, exact case | `"Fire"` matches, `"fire"` returns 0 |
| `subtype` | membership in `subtypes[]`, exact case | |
| `supertype` | exact enum | `Pokémon` (with é), `Trainer`, `Energy` |
| `rarity` | exact, case-sensitive | `"Rare Holo"` |
| `regulationMark` | exact | |
| `format: "standard"` | `regulationMark ∈ STANDARD_REGULATION_MARKS` (`H`, `I`, `J`) | |
| `text` | every whitespace-separated normalized term is a substring of `text` | Literal, with no phrase or operator support |

All filters are AND-ed. Inconsistent case handling, where `name` and `text` fold case but the metadata filters do not, is a known sharp edge listed in [Status & Priorities](/more/assessment).

## Ordering

```text
primary   = sort === "name"   ? normalizedName
          : sort === "number" ? numberKey
          :                     releaseDate         (default)
direction = query.direction ?? (sort === "releaseDate" ? "desc" : "asc")
then      numberKey ASC, id ASC                     (always ascending tie-breakers)
```

Cards from sets with no `releaseDate` get `""`, so they sort last under the default descending order.

`searchSets` mirrors this for sets: `name` is a normalized substring, `series` is exact, `sort: "number"` means **set ID**, and `id` is the tie-breaker. Native and browser both call `searchSets` over the full set list (176 rows).

## The SQL plan

`cardSqlPlan(query)` emits:

```sql
WHERE instr(normalized_name, ?) > 0
  AND set_id = ?
  AND EXISTS (SELECT 1 FROM json_each(cards.types) WHERE value = ?)
  AND EXISTS (SELECT 1 FROM json_each(cards.subtypes) WHERE value = ?)
  AND supertype = ? AND rarity = ? AND regulation_mark = ?
  AND regulation_mark IN (?, ?, ?)            -- format: "standard"
  AND instr(search_text, ?) > 0 …             -- one per text term
ORDER BY <column> <DIR>, number_key ASC, id ASC
```

Only the clauses that apply are emitted. Column names are fixed strings and every value is bound. The `conditions` and `parameters` arrays are built together through `add()` and must stay aligned.

Indexes are `cards_set_id`, `cards_default_order(release_date DESC, number_key, id)`, and `cards_name_order(normalized_name, number_key, id)`. Text and name filters are full scans with `instr`. That is acceptable at about 20k rows (warm search median of about 19–31 ms) and deliberate, since there is no FTS5 dependency.

## Pagination

```ts
paginate(items, { limit, offset }) → { items: slice, total, limit, offset, hasMore: offset + limit < total }
```

Native computes `total` with `COUNT(*)` over the same `WHERE`, then `LIMIT ? OFFSET ?`. Browser filters and sorts everything, then slices. Offset pagination is stable because the snapshot is immutable and ordering is total (it ends in `id`).

## Changing semantics safely

Any change here must change **both** `matchesCard` / `compareEntries` and `cardSqlPlan`. If it touches `toSearchEntry`, it also changes the built artifacts: search columns and `search-index.json`. That requires a new data build, and older data with newer code fails the browser's index↔record re-derivation check. The parity tests (`test-runtime.test.ts` and `scripts/audit-baseline.ts`, with 15 shared query cases) are the safety net. See [Extension Recipes](/more/extending#add-a-card-filter).
