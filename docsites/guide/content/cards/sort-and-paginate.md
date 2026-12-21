---
title: Sort, Page and Iterate
description: Order results, read them a page at a time, or walk every match with cards.iterate.
order: 5
---

:::sample cards-sort-page

## Sorting

| `sort` | Orders by | Default `direction` |
| --- | --- | --- |
| `"releaseDate"` (default) | Set release date | `"desc"`, newest first |
| `"name"` | Card name, ignoring case and accents | `"asc"` |
| `"number"` | Collector number in natural order (2 before 10, `182a` after `182`) | `"asc"` |

Ties break by collector number and then by `id`, both ascending, so the same query always returns the same order. Ordering never depends on the machine's locale.

## Pages

| Field | Rule |
| --- | --- |
| `limit` | 1 to 250, default 50 |
| `offset` | 0 or more, default 0 |

`total` counts every match, not just this page, and `hasMore` is `offset + limit < total`. The snapshot never changes underneath you, so offset paging is stable:

```ts
let offset = 0;
for (;;) {
  const page = await tcg.cards.search({ type: "Water", limit: 100, offset });
  render(page.items);
  if (!page.hasMore) break;
  offset += page.limit;
}
```

## Iterate Every Match

`cards.iterate(query?, options?)` is an async iterator that pages for you. `limit` becomes the page size it reads with:

:::sample cards-iterate

You can `break` at any point. Iteration stops with `CLIENT_CLOSED` if the client closes, or `ABORTED` if the signal fires.

On Bun and Node.js, iterating the whole catalog takes about half a second.
