---
title: Build a Deck Manager CLI
description: Import TCG Live decklists, resolve every line to a printing, check Standard construction, and keep the decks in a SQLite file.
order: 4
---

A single Bun script with five commands: `import`, `list`, `show`, `export` and `rm`. Decks are stored with the data commit that resolved them, so you can tell later which catalog a deck was checked against.

```sh
bun add @johto-ai/tcg-client @johto-ai/tcg-data @johto-ai/decklist
```

:::file examples/guides/deck-manager/deck.ts

## Try It

Save a TCG Live export to a file:

:::file examples/guides/deck-manager/typhlosion.txt

Import it, then list, show and export it:

```sh
bun deck.ts import "Typhlosion" typhlosion.txt
bun deck.ts list
bun deck.ts show "Typhlosion"
```

```text
Imported "Typhlosion": 7 lines
  28 cards, not valid for Standard
  error: Deck has 28 cards (must be 60)

Typhlosion               28 cards  invalid  2026-12-21

 3 Ethan's Cyndaquil        sv10-32
 2 Ethan's Quilava          sv10-33
 3 Ethan's Typhlosion       sv10-34
 4 Ethan's Adventure        sv10-165
 4 Ultra Ball               me1-131
 4 Rare Candy               me1-125
 8 Basic Fire Energy        sv3-230
  28 cards, not valid for Standard
  error: Deck has 28 cards (must be 60)
```

The sample list is only 28 cards, so the construction check fails; a 60-card list passes the count rule. Lines that don't resolve are reported, not dropped. Pipe a list in with `-`:

```sh
printf '4 Ethan'"'"'s Adventure\n2 Mystery Card XYZ 9\n' | bun deck.ts import "Scratch" -
```

```text
Imported "Scratch": 2 lines
  error: 2 Mystery Card: Unknown set code "XYZ"
  6 cards, not valid for Standard
  error: Deck has 6 cards (must be 60)
  error: 2 Mystery Card XYZ 9: Unknown set code "XYZ"
```

`export` writes the deck back out in TCG Live format, ready to paste into the game.

## Where to Take It

- **Re-check after a data upgrade.** Re-run `import` from the stored `source` text, and compare `data_commit` to see which decks were resolved against an older catalog.
- **Card images.** `DecklistResolver.gallery(resolved)` lists every printing a deck could use; look each one up with [`cards.getMany`](/cards/get-many-cards) for its `images`.
- **A web UI.** The same functions work behind the server in [Build a React App with a Bun Backend](/guides/react-app).
