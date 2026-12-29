---
title: Check Deck Construction
description: Check a resolved deck against Play! Pokémon Standard construction rules with validateDeck.
order: 3
---

:::sample deck-validate

`validateDeck(resolved)` returns `{ valid, total, errors, warnings }`. The sample deck has 28 cards, so it fails the first rule.

## Rules It Checks

- Exactly 60 cards.
- At most 4 copies of a name, except basic Energy.
- At most 1 ACE SPEC and at most 1 Radiant Pokémon.
- Every card has a printing with a Standard regulation mark. A same-name reprint counts.

`valid` means there are no errors. Warnings are allowed.

> [!WARNING]
> This is a construction check, not a legality engine. It doesn't know about bans, and it uses the regulation marks you give the resolver. See [Standard Format](/cards/standard-format#what-it-doesnt-do).
