---
title: Get a Card
description: Fetch one card by its canonical ID with cards.get.
order: 1
---

:::sample cards-get

`cards.get(id, options?)` returns a [`Card`](/objects/card), or `null` when the ID isn't in this snapshot.

## Missing Cards

A well-formed ID that doesn't exist returns `null`. That's a valid answer, not an error:

:::sample cards-get-missing

## Invalid IDs

An ID must match `^[A-Za-z0-9][A-Za-z0-9._!?-]*$` and be at most 200 characters. Anything else, such as an empty string or an ID with spaces, throws before any lookup:

:::sample cards-get-invalid

## How IDs Work

Every card has a stable canonical `id`, usually `<setId>-<number>`:

| ID | Card | Note |
| --- | --- | --- |
| `me1-3` | Mega Venusaur ex | |
| `base1-4` | Charizard (Base Set) | |
| `ex10-!` / `ex10-?` | Unown `!` and `?` | Punctuation is valid in IDs |
| `cel25c-15_A1` | Celebrations Classic Collection | Printed number is `15` |
| `me55c-106p` | 30th Celebration Classic | Printed number is `106` |

> [!WARNING]
> **Don't build IDs from a set ID plus a printed number.** They often match, but not always. Take IDs from search results, or store the `id` you received.

## Notes

- Every record is a fresh copy. Change it freely; the client's cache isn't affected.
- **Bun and Node.js:** a lookup is one indexed SQLite query, usually well under 0.1 ms once warm.
- **Browser:** the first lookup in a set downloads that set's JSON file (up to about 870 KB uncompressed) plus the set list. Later lookups in the same set come from memory. A single lookup never downloads the search index.
- Pass `{ signal }` as the last argument to cancel. See [Errors and Lifecycle](/reference/errors#cancellation).
