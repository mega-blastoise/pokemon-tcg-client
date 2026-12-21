---
title: Decklists
description: Parse TCG Live and RK9 decklists, resolve them to card printings, and check Standard construction with @johto-ai/decklist.
order: 8
---

`@johto-ai/decklist` turns decklist text into card printings and checks Standard deck construction. It is a separate package from the client, released with it in the code stream.

```sh
npm install @johto-ai/decklist@preview
```

```ts
import { PokemonTCGClient } from "@johto-ai/tcg-client";
import { DecklistResolver, parseDecklist, validateDeck } from "@johto-ai/decklist";

const tcg = await PokemonTCGClient.createClientAsync({ allowDraft: true });
try {
  const { lines, unparsed } = parseDecklist(text);
  const resolved = await new DecklistResolver(tcg).resolve(lines);
  const { valid, total, errors, warnings } = validateDeck(resolved);
} finally {
  await tcg.close();
}
```

## Parsing

`parseDecklist(text)` detects the format and returns `{ format, lines, unparsed }`:

| Format | Input | Lines look like |
| --- | --- | --- |
| `"ptcgl"` | A Pokémon TCG Live export, or a hand-typed list | `4 Ultra Ball MEG 131`, or `4 Ultra Ball` with no printing |
| `"rk9"` | The text of an RK9 decklist PDF from `pdftotext -layout` | `2 Dragapult ex TWM-130 : H`; Trainers and Energy by name |

For RK9 lists, the left column (player name, Player ID, birthdate) is cut away before parsing, so personal details never reach the result.

Each `DeckLine` has `quantity`, `name`, `section` (`"pokemon"`, `"trainer"`, `"energy"` or `null`), `setCode` and `number` (both `null` for name-only lines), RK9's `regulationMark` and `tags`, and the source `raw` text.

**Lines the parser doesn't understand are never dropped silently.** They are listed in `unparsed` with their 1-based line number, so you can show them to the user:

```ts
const { lines, unparsed } = parseDecklist(text);
for (const { line, raw } of unparsed) console.warn(`Line ${line} not understood: ${raw}`);
```

`parsePtcglLine(text, section?)` parses a single line and returns `null` if it isn't a card line. `parsePtcgl` and `parseRk9` parse a known format directly.

## Resolving

`new DecklistResolver(catalog).resolve(lines)` looks each line up and returns `ResolvedLine`s in the same order. The catalog can be a `PokemonTCGClient` or anything with the same `cards` and `sets` methods; the client is not a dependency of this package.

| Field | Meaning |
| --- | --- |
| `cardId` | The exact printing the list names, such as `"me1-131"`; `null` for name-only lines |
| `resolvedName`, `supertype`, `subtypes` | From the catalog |
| `printings` | Every printing with this name |
| `legalPrintings` | The printings with a Standard regulation mark (H, I or J by default) |
| `problem`, `problemIsWarning` | Why a line didn't resolve cleanly. A warning means it still resolved, for example by name after an unknown set code |

Resolution handles names typed without accents, promo set-code aliases (`SVP` → `PR-SV`), set codes shared by several sets (`30C`), and basic Energy by type. Reuse one resolver across decks: it caches set codes and name lookups.

`DecklistResolver.gallery(resolved)` lists every card id that could appear on the table for a deck: the named printing, or every printing of a name-only line.

## Validating

`validateDeck(resolved)` checks Play! Pokémon Standard construction and returns `{ valid, total, errors, warnings }`:

- exactly 60 cards;
- at most 4 copies of a name, except basic Energy;
- at most 1 ACE SPEC and at most 1 Radiant Pokémon;
- every card has a printing with a Standard regulation mark. A same-name reprint counts.

`valid` means no errors; warnings are allowed.
