---
title: Search Cards
description: Find cards by name, set, type, rarity or rules text with cards.search.
order: 3
---

:::sample cards-search

`cards.search(query?, options?)` returns a [`Page`](/objects/queries#paget) of [`Card`](/objects/card) records. Every filter is optional, and filters combine with AND. An empty query returns every card, newest set first. Results come 50 at a time by default; see [Sort, Page and Iterate](/cards/sort-and-paginate).

## Filters

:::sample cards-search-filters

| Filter | Matches | Example |
| --- | --- | --- |
| `name` | Part of the card name, ignoring case and accents | `"charizard"`; `"flabebe"` finds Flabébé |
| `setId` | Exact set ID | `"sv10"` |
| `type` | One of the card's energy `types` (case-sensitive) | `"Fire"`, not `"fire"` |
| `supertype` | `"Pokémon"`, `"Trainer"` or `"Energy"` (note the é) | `"Pokémon"` |
| `subtype` | One of the card's `subtypes` (case-sensitive) | `"Stage 2"`, `"ex"`, `"Supporter"`, `"ACE SPEC"` |
| `rarity` | Exact rarity (case-sensitive) | `"Illustration Rare"` |
| `regulationMark` | Exact regulation mark | `"I"` |
| `format` | `"standard"`: regulation mark H, I or J | See [Standard Format](/cards/standard-format) |
| `text` | Every word appears in the name or game text | `"discard energy"` |

> [!WARNING]
> **`type`, `subtype`, `rarity` and `regulationMark` are case-sensitive.** `type: "fire"` is a valid query that returns zero cards. It doesn't throw.

**Energy types:** Colorless, Darkness, Dragon, Fairy, Fighting, Fire, Grass, Lightning, Metal, Psychic, Water.

## Text Search

:::sample cards-search-text

Text search is literal:

- The query is lowercased, accents and curly apostrophes are normalized, and it's split on spaces.
- **Every** word must appear somewhere in the card's name, attack names and text, ability names and text, rules or ancient trait.
- Words match as substrings, so `"draw"` also matches "withdraw".
- There are no operators. `OR`, `-`, quotes, `*` and `field:value` are ordinary characters.
- Flavor text, artist and set name aren't searched.

## No Matches

A valid query with no matches returns an empty page. It doesn't throw:

:::sample cards-search-empty

## Invalid Queries

:::sample cards-search-invalid

These throw `INVALID_QUERY`:

- an unknown key, such as `{ query: "…" }` or `{ hp: 100 }`;
- `limit` outside 1 to 250, or a negative or fractional `offset`;
- a filter longer than 500 characters, or `text` longer than 2,000;
- an unknown `supertype`, `sort`, `direction` or `format` value.

## Filtering on Anything Else

There are no filters yet for HP, retreat cost, attack damage or cost, artist, weakness or resistance, and no OR filters such as "Fire or Water". Narrow the search as far as the filters go, then [iterate](/cards/sort-and-paginate#iterate-every-match) and filter in your own code:

:::sample cards-hp

`attacks[].damage` is the printed string, such as `"20×"` or `"40+"`, so parse it on purpose if you filter on damage.

## Finding Exact Filter Values

There's no facets API yet. To see which subtypes, rarities or types your snapshot uses, collect them while iterating:

:::sample cards-filter-values
