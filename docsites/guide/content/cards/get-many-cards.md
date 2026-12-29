---
title: Get Many Cards
description: Fetch a list of cards in one call with cards.getMany.
order: 2
---

:::sample cards-get-many

`cards.getMany(ids, options?)` returns an array **aligned with your input**: same order, duplicates kept, and `null` in each position whose ID isn't in this snapshot.

## Rules

- Each unique ID is fetched once.
- Every position is its own copy, so changing `cards[0]` doesn't change `cards[2]`.
- If **any** ID is malformed, the whole call throws `INVALID_QUERY` before any lookup, the same way [`cards.get`](/cards/get-a-card#invalid-ids) does.

## Find the Missing Cards in a List

Because positions line up with the input, finding what's missing is a filter:

```ts
const wanted = [
  { id: "sv10-34", count: 3 },
  { id: "sv10-999", count: 1 },
];
const cards = await tcg.cards.getMany(wanted.map((w) => w.id));
const missing = wanted.filter((_, i) => cards[i] === null);
```

For decklists typed by people (names, set codes, no IDs), use [`@johto-ai/decklist`](/decklists/resolve) instead.
