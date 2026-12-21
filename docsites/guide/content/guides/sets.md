---
title: Working with Sets
description: Fetching, listing, filtering, and iterating expansion sets.
order: 4
---

## `sets.get`

```ts
const set = await tcg.sets.get("me1");
// { id: "me1", name: "Mega Evolution", series: "Mega Evolution",
//   releaseDate: "2025-09-26", printedTotal: 132, reportedTotal: 188, cardCount: 188, … }
```

Returns `null` for an unknown ID. Set records are metadata only. To get a set's cards, search by `setId`:

```ts
const cards = await tcg.cards.search({ setId: "me1", sort: "number", limit: 250 });
```

## `sets.list`

| Option | Matches |
| --- | --- |
| `name` | Substring of the set name, ignoring case and accents |
| `series` | Exact series name, such as `"Scarlet & Violet"` or `"Sword & Shield"` |
| `sort` | `"releaseDate"` (default, newest first), `"name"`, or `"number"` (by set **ID**) |
| `direction`, `limit`, `offset` | Same rules as card search |

```ts
const sv = await tcg.sets.list({ series: "Scarlet & Violet", limit: 3 });
sv.items.map((s) => s.name);
// → [ "White Flare", "Black Bolt", "Destined Rivals" ]

const found = await tcg.sets.list({ name: "151" }); // → sv3pt5 "151"
```

Series in the baseline: Base, Black & White, Diamond & Pearl, E-Card, EX, Gym, HeartGold & SoulSilver, Mega Evolution, NP, Neo, Other, POP, Platinum, Scarlet & Violet, Sun & Moon, Sword & Shield, XY.

## `sets.iterate`

```ts
for await (const set of tcg.sets.iterate({ sort: "releaseDate", direction: "asc" })) {
  console.log(set.releaseDate, set.id, set.name);
}
```

## Counts: Which Total to Use

| Field | Meaning |
| --- | --- |
| `cardCount` | Actual number of cards in this snapshot. **Use this.** |
| `printedTotal` | The number printed on cards ("/132"). Excludes secret rares |
| `reportedTotal` | The source's reported total. Can disagree with reality |

`completeness` tells you whether the set's card list has been reviewed against an official checklist:

```ts
set.completeness; // { kind: "fixed" | "rolling", cutoff: "2026-06-30" | null, reviewed: boolean, inventoryHash }
```

Promo series are `"rolling"`, meaning complete as of `cutoff`.

## Images

`set.images.symbol` and `set.images.logo` are URLs or `null`. See [Data Caveats](/guides/data-caveats#images).
