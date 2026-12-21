---
title: Parse a Decklist
description: Turn a TCG Live export or an RK9 list into structured lines with parseDecklist.
order: 1
---

`@johto-ai/decklist` is a separate package that parses decklist text, resolves each line to card printings, and checks Standard deck construction. It works with the client but doesn't depend on it.

```sh
npm install @johto-ai/decklist
```

:::sample deck-parse

`parseDecklist(text)` detects the format and returns `{ format, lines, unparsed }`. Each line is a [`DeckLine`](/reference/decklist#deckline).

## Formats

| Format | Input | Lines look like |
| --- | --- | --- |
| `"ptcgl"` | A Pokémon TCG Live export, or a list typed by hand | `4 Ultra Ball MEG 131`, or `4 Ultra Ball` with no printing |
| `"rk9"` | The text of an RK9 decklist PDF from `pdftotext -layout` | `2 Dragapult ex TWM-130 : H`; Trainers and Energy by name |

For RK9 lists, the left column (player name, Player ID, birthdate) is cut away before parsing, so personal details never reach the result.

`parsePtcgl(text)` and `parseRk9(text)` parse a known format directly, and `parsePtcglLine(text, section?)` parses one line or returns `null`.

## Lines It Doesn't Understand

Nothing is dropped silently. Lines the parser can't read are listed in `unparsed` with their 1-based line number, so you can show them to the user:

```ts
const { lines, unparsed } = parseDecklist(text);
for (const { line, raw } of unparsed) console.warn(`Line ${line} not understood: ${raw}`);
```

Next, [resolve the lines](/decklists/resolve) against the catalog.
