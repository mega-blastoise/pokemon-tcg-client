---
title: Resolve Cards
description: Match each decklist line to its card printing with DecklistResolver.
order: 2
---

:::sample deck-resolve

`new DecklistResolver(catalog).resolve(lines)` looks each line up and returns [`ResolvedLine`](/reference/decklist#resolvedline)s in the same order. The catalog can be a `PokemonTCGClient`, or anything with the same `cards` and `sets` methods, such as a stub in tests.

## What Each Line Gets

| Field | Meaning |
| --- | --- |
| `cardId` | The exact printing the list names, such as `"sv10-34"`; `null` for name-only lines |
| `resolvedName`, `supertype`, `subtypes` | From the catalog |
| `printings` | Every printing with this name |
| `legalPrintings` | The printings with a Standard regulation mark (H, I or J by default) |
| `problem`, `problemIsWarning` | Why a line didn't resolve cleanly. A warning means it still resolved, for example by name after an unknown set code |

Problems are reported on the line, never thrown.

## What It Handles

- Names typed without accents.
- Promo set-code aliases (`SVP` becomes `PR-SV`).
- Set codes shared by several sets (`30C`).
- Basic Energy by type, with or without a printing.

Reuse one resolver across decks: it caches set codes and name lookups.

`DecklistResolver.gallery(resolved)` lists every card ID that could appear on the table for a deck: the named printing, or every printing of a name-only line.

Next, [check the deck's construction](/decklists/validate).
