---
title: Looking Up Cards
description: Fetching cards by canonical ID, batch lookups, and how IDs work.
order: 2
---

## Canonical IDs

Every card has a stable canonical `id`, usually `<setId>-<number>`:

| ID | Card | Note |
| --- | --- | --- |
| `me1-3` | Mega Venusaur ex | |
| `base1-4` | Charizard (Base Set) | |
| `ex10-!` / `ex10-?` | Unown `!` and `?` | Punctuation is valid in IDs |
| `cel25c-15_A1` | Celebrations Classic Collection | Printed number is `15` |
| `me55c-106p` | 30th Celebration Classic | Printed number is `106` |

> [!WARNING]
> **Do not build IDs from a set ID plus a printed number.** They often match, but not always. Get IDs from search results, or store the `id` you received.

IDs must match `^[A-Za-z0-9][A-Za-z0-9._!?-]*$` (up to 200 characters). A malformed ID, such as an empty string or one containing spaces, throws `INVALID_QUERY`. A well-formed ID that does not exist returns `null`.

## `cards.get`

```ts
const card = await tcg.cards.get("me1-3");
if (card === null) {
  // Not in this snapshot. A valid answer, not an error.
}
```

## `cards.getMany`

Batch lookups return an array **aligned with your input**. Order is kept, duplicates are kept, and missing IDs become `null`:

```ts
const result = await tcg.cards.getMany(["me1-3", "nope-1", "me1-3"]);
result.map((c) => c?.id ?? null);
// → [ "me1-3", null, "me1-3" ]
```

- Each unique ID is fetched once.
- Every position is its own copy, so changing `result[0]` does not affect `result[2]`.
- If **any** ID is malformed, the whole call throws `INVALID_QUERY` before any lookup.

This makes resolving a decklist straightforward:

```ts
const deck = [{ id: "me1-3", count: 2 }, { id: "sv1-198", count: 4 }];
const cards = await tcg.cards.getMany(deck.map((d) => d.id));
const missing = deck.filter((_, i) => cards[i] === null);
```

## Records are yours

Every returned record is a fresh copy, so you can mutate it freely. The client's internal cache is not affected.

## Performance notes

- **Bun and Node:** a lookup is one indexed SQLite query, typically well under 0.1 ms warm.
- **Browser:** the first lookup in a set downloads that set's JSON file, up to about 870 KB uncompressed, plus the set list. Later lookups in the same set are served from memory. Single lookups never download the search index.
