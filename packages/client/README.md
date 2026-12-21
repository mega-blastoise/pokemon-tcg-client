# @johto-ai/tcg-client

Typed, snapshot-pinned Pokémon TCG card data for Bun, Node.js and browsers.

[![npm (preview)](https://img.shields.io/npm/v/@johto-ai/tcg-client/preview?label=npm%40preview)](https://www.npmjs.com/package/@johto-ai/tcg-client?activeTab=versions)
[![license](https://img.shields.io/npm/l/@johto-ai/tcg-client)](https://github.com/mega-blastoise/pokemon-tcg-client/blob/main/LICENSE)

**[Read the docs →](https://mega-blastoise.github.io/pokemon-tcg-client/)**  ·  [Quickstart](https://mega-blastoise.github.io/pokemon-tcg-client/get-started/quickstart/)  ·  [API reference](https://mega-blastoise.github.io/pokemon-tcg-client/reference/client/)

```ts
import { PokemonTCGClient } from "@johto-ai/tcg-client";

const tcg = await PokemonTCGClient.createClientAsync({ allowDraft: true });
try {
  const card = await tcg.cards.get("me1-3");
  console.log(card?.name, card?.hp); // Mega Venusaur ex 380

  const page = await tcg.cards.search({ name: "charizard", format: "standard", limit: 5 });
  console.log(page.total, page.items.map((c) => c.id));
} finally {
  await tcg.close();
}
```

## Install

```sh
npm install @johto-ai/tcg-client @johto-ai/tcg-data
# or: bun add @johto-ai/tcg-client @johto-ai/tcg-data
```

> **Preview.** Until 1.0, releases are previews (`latest` and `preview` point at the same version). Preview data is a draft snapshot, so pass `allowDraft: true` (without it the client throws `CONFIGURATION`). The packages are ESM-only: set `"type": "module"`.

## How It Works

| | |
| --- | --- |
| Data | One Git commit of the card dataset, with a SHA-256 hash for every file. Results change only when you upgrade `@johto-ai/tcg-data`. |
| Bun and Node.js | Query a local, read-only SQLite file. There's no API key and no server to call. |
| Browsers | Fetch static JSON on demand and check each file's hash. |
| Queries | Filtering, ordering and pagination are one shared implementation, so every runtime returns the same results. |
| Types | Records are validated with Zod; `Card`, `CardSet` and the query types are exported. |

## Runtimes

| Runtime | Minimum | Data source |
| --- | --- | --- |
| Node.js | 24.6 | `node:sqlite` (experimental; silence the warning with `--disable-warning=ExperimentalWarning`) |
| Bun | 1.4.3 | `bun:sqlite` |
| Browsers | modern ESM, HTTPS | Commit-pinned JSON; import from `@johto-ai/tcg-client/browser` and pass a snapshot |

`@johto-ai/tcg-client/schema` exports the Zod schemas and types without any native imports.

## Related Packages

- [`@johto-ai/tcg-data`](https://www.npmjs.com/package/@johto-ai/tcg-data): the SQLite snapshot, versioned separately
- [`@johto-ai/decklist`](https://www.npmjs.com/package/@johto-ai/decklist): parse, resolve and validate decklists

This is not a price API or a full legality engine. See [Standard Format](https://mega-blastoise.github.io/pokemon-tcg-client/cards/standard-format/).

## License

MIT. Pokémon card text and images belong to their respective owners.
