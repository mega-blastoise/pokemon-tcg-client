---
title: "@johto-ai/decklist"
navTitle: Decklist Package
description: Parse TCG Live exports and RK9 lists, resolve each line against the catalog, and check Standard deck construction.
order: 5
---

```sh
npm install @johto-ai/decklist
```

The package has no dependencies and never imports the client. `DecklistResolver` takes anything shaped like a `PokemonTCGClient` (see [`Catalog`](#catalog)), so the same code runs on Bun, Node.js and in the browser. For a walkthrough, see [Decklists](/decklists/parse).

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

### `parseDecklist(text)`

```ts
parseDecklist(text: string): ParsedDecklist
```

Detects the format and parses it. It accepts a Pokémon TCG Live export, raw `pdftotext -layout` output from an RK9 decklist PDF, or an RK9 card column you've already extracted. Lines it doesn't understand go into `unparsed`. Nothing is dropped silently.

| Field | Type | Meaning |
| --- | --- | --- |
| `format` | `"ptcgl" \| "rk9"` | The detected source format |
| `lines` | `readonly DeckLine[]` | Every quantity line, in order |
| `unparsed` | `readonly { line: number; raw: string }[]` | Lines that weren't understood (1-based line numbers) |

### `parsePtcgl(text)` and `parsePtcglLine(text, section?)`

These parse TCG Live text directly. `parsePtcglLine("4 Ultra Ball ASC 264")` returns one `DeckLine`, or `null` for headers, totals and anything else. `parsePtcgl` leaves unrecognised lines out; use `parseDecklist` if you need to see them.

### `extractRk9Column(layoutText)` and `parseRk9(columnText)`

An RK9 decklist PDF has two columns: player details on the left and the list on the right. `extractRk9Column` cuts every line at the column where the `Pokemon (n)` header starts, so names, Player IDs and birthdates never reach the parser.

```sh
pdftotext -layout decklist.pdf - | node parse-rk9.ts
```

### `DeckLine`

| Field | Type | Meaning |
| --- | --- | --- |
| `quantity` | `number` | Copies |
| `name` | `string` | Card name as written |
| `section` | `"pokemon" \| "trainer" \| "energy" \| null` | The section, when the format gives one |
| `setCode` | `string \| null` | TCG Live set abbreviation, e.g. `"PFL"`; `null` for name-only lines |
| `number` | `string \| null` | Collector number |
| `regulationMark` | `string \| null` | RK9 prints it on Pokémon lines |
| `tags` | `readonly string[]` | RK9 suffix tags such as `ACESPEC`, `Basic` or `Special` |
| `raw` | `string` | The trimmed source line |

## Resolving

### `new DecklistResolver(catalog, standardMarks?)`

```ts
new DecklistResolver(catalog: Catalog, standardMarks?: readonly string[])
resolver.resolve(lines: readonly DeckLine[]): Promise<ResolvedLine[]>
DecklistResolver.gallery(lines: readonly ResolvedLine[]): string[]
```

Reuse one resolver for many decks; it caches the set-code map and name lookups. Problems are reported on each line, never thrown. `standardMarks` defaults to [`STANDARD_REGULATION_MARKS`](#standardregulationmarks).

`DecklistResolver.gallery(resolved)` returns every card ID a camera might see on the table: the listed printing, or every printing for a name-only line.

### `ResolvedLine`

Everything in `DeckLine`, plus:

| Field | Type | Meaning |
| --- | --- | --- |
| `cardId` | `string \| null` | The exact printing the list names; `null` for name-only lines |
| `resolvedName` | `string \| null` | Catalog name |
| `supertype` | `string \| null` | `"Pokémon"`, `"Trainer"` or `"Energy"` |
| `subtypes` | `readonly string[]` | E.g. `["Stage 1", "ex", "Mega"]` |
| `printings` | `readonly string[]` | Every printing with this name |
| `legalPrintings` | `readonly string[]` | The printings with a Standard regulation mark |
| `problem` | `string \| null` | What went wrong, if anything |
| `problemIsWarning` | `boolean` | `true` when the problem is advisory, e.g. the line resolved by name after an unknown set code |

### `Catalog`

The resolver needs only this part of the client's API, declared structurally. You can pass a `PokemonTCGClient`, or a stub in tests.

```ts
interface Catalog {
  cards: {
    getMany(ids: readonly string[]): Promise<(CatalogCard | null)[]>;
    iterate(query: { name: string; limit?: number }): AsyncIterable<CatalogCard>;
  };
  sets: { iterate(query?: { limit?: number }): AsyncIterable<CatalogSet> };
}
```

## Validating

### `validateDeck(lines)`

```ts
validateDeck(lines: readonly ResolvedLine[]): DeckValidation
// { valid: boolean; total: number; errors: readonly string[]; warnings: readonly string[] }
```

It checks Play! Pokémon Standard construction:

- exactly 60 cards;
- at most 4 copies of any name, except basic Energy;
- at most 1 ACE SPEC;
- at most 1 Radiant Pokémon;
- every card has a printing with a Standard regulation mark (a same-name reprint is enough).

`valid` means there are no errors; warnings are allowed.

> [!WARNING]
> This is a construction check, not a full legality engine. It doesn't know about bans, and it uses the regulation marks you configure. See [Standard Format](/cards/standard-format#what-it-doesnt-do).

## Names and Constants

### `STANDARD_REGULATION_MARKS`

`["H", "I", "J"]`: the marks legal in Standard from the 2026-04-10 rotation. Pass your own list to `DecklistResolver` when the format rotates before this package updates.

### `foldName(name)`, `basicEnergyName(name, tags?)` and `SET_CODE_ALIASES`

These are the name helpers that resolution and validation share:

- `foldName` drops accents and normalises apostrophes, so `"Poke Pad"` matches `"Poké Pad"`.
- `basicEnergyName` maps every way a decklist spells a basic Energy to one name. That covers `"Basic {P} Energy"`, `"Basic Psychic Energy"`, and RK9's `"Psychic Energy"` with a `Basic` tag. Anything else returns `null`.
- `SET_CODE_ALIASES` maps promo abbreviations that decklist tools write to the catalog's own codes (`SVP` → `PR-SV`).
