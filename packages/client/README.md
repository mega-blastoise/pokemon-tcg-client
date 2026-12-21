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
npm install @johto-ai/tcg-client@preview @johto-ai/tcg-data@preview
# or: bun add @johto-ai/tcg-client@preview @johto-ai/tcg-data@preview
```

> **Preview.** Until 1.0, install with the `@preview` tag; `latest` still points at the older `0.1.0-preview.1`. Preview data is a draft snapshot, so pass `allowDraft: true` (without it the client throws `CONFIGURATION`). The packages are ESM-only: set `"type": "module"`.

## Features

- **Pinned, reproducible data.** Each dataset is identified by a Git commit and SHA-256 hashes, so results change only when you upgrade `@johto-ai/tcg-data`.
- **No service to depend on.** Bun and Node.js query a local read-only SQLite file. Browsers fetch static, hash-checked JSON. There are no API keys and no rate limits.
- **The same answers on every runtime.** Filters, ordering and pagination are shared code.
- **Strictly typed.** Records are validated with Zod, and `Card`, `CardSet` and query types are exported.

## Runtimes

| Runtime | Minimum | Data source |
| --- | --- | --- |
| Node.js | 24.6 | `node:sqlite` (experimental; silence the warning with `--disable-warning=ExperimentalWarning`) |
| Bun | 1.4.3 | `bun:sqlite` |
| Browsers | modern ESM, HTTPS | Commit-pinned JSON; import from `@johto-ai/tcg-client/browser` and pass a snapshot |

`@johto-ai/tcg-client/schema` exports the Zod schemas and types without any native imports.

## Related packages

- [`@johto-ai/tcg-data`](https://www.npmjs.com/package/@johto-ai/tcg-data): the SQLite snapshot, versioned separately
- [`@johto-ai/decklist`](https://www.npmjs.com/package/@johto-ai/decklist): parse, resolve and validate decklists

This is not a price API or a full legality engine. See [Data Caveats](https://mega-blastoise.github.io/pokemon-tcg-client/guides/data-caveats/).

## License

MIT. Pokémon card text and images belong to their respective owners.
