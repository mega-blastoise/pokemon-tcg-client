---
title: List Sets
description: Filter and page the set catalog with sets.list, or walk it with sets.iterate.
order: 2
---

:::sample sets-list

`sets.list(query?, options?)` returns a [`Page`](/objects/queries#paget) of [`CardSet`](/objects/set) records, newest first.

## Filters

| Option | Matches |
| --- | --- |
| `name` | Part of the set name, ignoring case and accents |
| `series` | Exact series name, such as `"Scarlet & Violet"` |
| `sort` | `"releaseDate"` (default, newest first), `"name"`, or `"number"`, which sorts by set ID |
| `direction`, `limit`, `offset` | Same rules as [card search](/cards/sort-and-paginate) |

:::sample sets-list-name

## Iterate Every Set

`sets.iterate(query?, options?)` pages for you, the same way [`cards.iterate`](/cards/sort-and-paginate#iterate-every-match) does. This counts the {{sets}} sets by series:

:::sample sets-iterate
