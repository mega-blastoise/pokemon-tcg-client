# @johto-ai/decklist

Parse, resolve and validate Pokémon TCG decklists, from TCG Live exports or RK9 PDFs.

[![npm (preview)](https://img.shields.io/npm/v/@johto-ai/decklist/preview?label=npm%40preview)](https://www.npmjs.com/package/@johto-ai/decklist?activeTab=versions)

**[Read the docs →](https://mega-blastoise.github.io/pokemon-tcg-client/reference/decklist/)**  ·  [Guide](https://mega-blastoise.github.io/pokemon-tcg-client/guides/decklists/)

```ts
import { PokemonTCGClient } from "@johto-ai/tcg-client";
import { DecklistResolver, parseDecklist, validateDeck } from "@johto-ai/decklist";

const text = `Pokémon: 2
2 Mega Lopunny ex PFL 84
Trainer: 1
4 Ultra Ball ASC 264`;

const tcg = await PokemonTCGClient.createClientAsync({ allowDraft: true });
try {
  const { lines, unparsed } = parseDecklist(text);           // TCG Live or RK9, detected
  const resolved = await new DecklistResolver(tcg).resolve(lines);
  const { valid, total, errors, warnings } = validateDeck(resolved);
  console.log(valid, total, errors); // false 6 [ "Deck has 6 cards (must be 60)" ]
} finally {
  await tcg.close();
}
```

## Install

```sh
npm install @johto-ai/decklist@preview @johto-ai/tcg-client@preview @johto-ai/tcg-data@preview
```

The package has no dependencies of its own. `DecklistResolver` accepts anything shaped like a `PokemonTCGClient`, so it works on every runtime the client supports and with test stubs.

## What it does

- **Parses** TCG Live exports and RK9 decklist PDFs. Run the PDF through `pdftotext -layout` first. Player details on the left-hand side are cut off before parsing. Lines it doesn't understand are reported, never dropped.
- **Resolves** each line to its exact printing, lists every same-name printing, and reports problems on the line instead of throwing.
- **Validates** Standard construction: exactly 60 cards, at most 4 copies of a name, 1 ACE SPEC and 1 Radiant, and every card needs a printing with a Standard regulation mark (H, I or J by default).

It isn't a full legality engine: it doesn't know about bans.

## License

MIT.
