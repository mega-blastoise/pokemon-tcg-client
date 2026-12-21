---
title: Searching Cards
description: Filters, literal text search, Standard format, sorting, pagination, and iteration.
order: 3
---

```ts
const page = await tcg.cards.search({
  type: "Fire",
  supertype: "Pokémon",
  format: "standard",
  text: "discard energy",
  sort: "name",
  limit: 25,
  offset: 0,
});
// page: { items: Card[], total, limit, offset, hasMore }
```

All filters are optional and combine with **AND**. An empty query returns every card in default order.

## Filters

| Filter | Matches | Case | Example |
| --- | --- | --- | --- |
| `name` | Substring of the card name | Ignores case and accents | `"charizard"`, `"flabebe"` → Flabébé |
| `setId` | Exact set ID | exact | `"sv3pt5"` |
| `type` | One of the card's energy `types` | **exact** | `"Fire"` (not `"fire"`) |
| `supertype` | `"Pokémon"`, `"Trainer"`, or `"Energy"` | exact (note the **é**) | `"Pokémon"` |
| `subtype` | One of the card's `subtypes` | **exact** | `"Stage 2"`, `"ex"`, `"Supporter"`, `"ACE SPEC"` |
| `rarity` | Exact rarity | **exact** | `"Rare Holo"`, `"Illustration Rare"` |
| `regulationMark` | Exact regulation mark | exact | `"H"` |
| `format` | `"standard"`: regulation mark H, I, or J | n/a | `"standard"` |
| `text` | Every word appears in name, attacks, abilities, or rules | Ignores case and accents | `"draw 2 cards"` |

> [!WARNING]
> **`type`, `subtype`, `rarity`, and `regulationMark` are case-sensitive.** `type: "fire"` is a valid query that returns **zero** results. It does not throw.

**Energy types:** Colorless, Darkness, Dragon, Fairy, Fighting, Fire, Grass, Lightning, Metal, Psychic, Water.

**Common rarities:** Common, Uncommon, Rare, Rare Holo, Promo, Rare Ultra, Illustration Rare, Ultra Rare, Double Rare, Rare Secret, Rare Rainbow, Rare Holo EX, and more.

**Common subtypes:** Basic, Stage 1, Stage 2, ex, EX, GX, V, VMAX, VSTAR, MEGA, Tera, Item, Supporter, Stadium, Pokémon Tool, ACE SPEC, Special, Radiant, TAG TEAM, BREAK, LEGEND, and more.

## Text Search

Text search is **literal**:

- The query is normalized (lowercased, accents removed, curly apostrophes made straight, whitespace collapsed) and split on spaces.
- **Every** term must appear somewhere in the card's searchable text: its name, attack names and text, ability names and text, rules, and ancient trait.
- Terms match as **substrings**, so `"draw"` also matches "withdraw".
- There are no operators. `OR`, `-`, quotes, `*`, and `field:value` are all treated as ordinary characters.
- Flavor text, artist, and set name are not searchable.

```ts
await tcg.cards.search({ text: "draw cards" });      // 1,181 cards in the baseline
await tcg.cards.search({ text: "Draw 2 cards" });     // 550 — "2" is also required
```

## Standard Format

`format: "standard"` keeps cards whose printed regulation mark is in `STANDARD_REGULATION_MARKS`, currently `["H", "I", "J"]`:

```ts
import { STANDARD_REGULATION_MARKS } from "@johto-ai/tcg-client";

await tcg.cards.search({ format: "standard", subtype: "Supporter" });
```

This is derived from printed marks, not from an official legality ruling. Ban lists and reprint exceptions are not applied. See [Data Caveats](/guides/data-caveats).

## Sorting

| `sort` | Orders by | Default `direction` |
| --- | --- | --- |
| `"releaseDate"` (default) | Set release date | `"desc"`, newest first |
| `"name"` | Card name, ignoring case and accents | `"asc"` |
| `"number"` | Natural collector number (2 before 10, `182a` after `182`) | `"asc"` |

Ties always break by natural collector number and then by `id`, both ascending, so results are fully deterministic.

```ts
await tcg.cards.search({ setId: "me1", sort: "number" });           // checklist order
await tcg.cards.search({ name: "pikachu", sort: "name", direction: "desc" });
```

Ordering never depends on the machine's locale.

## Pagination

| Field | Rule |
| --- | --- |
| `limit` | 1–250, default 50 |
| `offset` | 0 or more, default 0 |

```ts
let offset = 0;
for (;;) {
  const page = await tcg.cards.search({ type: "Water", limit: 100, offset });
  render(page.items);
  if (!page.hasMore) break;
  offset += page.limit;
}
```

`total` counts **all** matches, not just the page. Because the snapshot never changes, offset pagination is stable.

## Iterating All Matches

`cards.iterate(query)` is an async iterator that pages for you. `limit` becomes the internal page size:

```ts
for await (const card of tcg.cards.iterate({ subtype: "VSTAR", limit: 250 })) {
  index(card);
}
```

You can `break` at any time. Iteration stops if the client is closed or the signal is aborted.

## Invalid Queries

These throw `TCGError` with code `INVALID_QUERY`:

- an unknown key, such as `{ query: "…" }` or `{ hp: 100 }`;
- `limit` outside 1–250, a negative or non-integer `offset`;
- a filter string longer than 500 characters, or `text` longer than 2,000;
- an invalid `supertype`, `sort`, `direction`, or `format` value.

A valid query with no matches **does not throw**. It returns `{ items: [], total: 0, hasMore: false }`.

## What You Cannot Filter on (yet)

HP, retreat cost, attack damage or cost, artist, weakness or resistance, and OR or multi-value filters such as "Fire or Water". Fetch a broader page and filter in your own code:

```ts
const big = [];
for await (const c of tcg.cards.iterate({ type: "Fire", supertype: "Pokémon", format: "standard" }))
  if ((c.hp ?? 0) >= 200) big.push(c);
```
