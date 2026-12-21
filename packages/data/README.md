# @johto-ai/tcg-data

The Pokémon TCG card database for [`@johto-ai/tcg-client`](https://www.npmjs.com/package/@johto-ai/tcg-client): one read-only SQLite file and its snapshot manifest. It's versioned separately from the client.

[![npm (preview)](https://img.shields.io/npm/v/@johto-ai/tcg-data/preview?label=npm%40preview)](https://www.npmjs.com/package/@johto-ai/tcg-data?activeTab=versions)

**[Read the docs →](https://mega-blastoise.github.io/pokemon-tcg-client/reference/data/)**

## Install

```sh
npm install @johto-ai/tcg-client@preview @johto-ai/tcg-data@preview
```

With both packages installed, the client finds the data on Bun and Node.js with no configuration:

```ts
import { PokemonTCGClient } from "@johto-ai/tcg-client";

const tcg = await PokemonTCGClient.createClientAsync({ allowDraft: true });
console.log(tcg.snapshot.dataVersion, tcg.snapshot.source.commit);
await tcg.close();
```

The package is about 88 MB unpacked. Until 1.0, install it with the `@preview` tag; preview snapshots are drafts (`releaseReady: false`).

## Exports

| Import | What it is |
| --- | --- |
| `@johto-ai/tcg-data` | `databasePath`, `manifestPath` and `loadSnapshot()`, for Bun and Node.js |
| `@johto-ai/tcg-data/manifest` | The snapshot manifest as JSON. Safe to import into a browser bundle. |
| `@johto-ai/tcg-data/database` | The SQLite file |

Don't import the package root into a browser bundle; it reads files with `node:fs`. In the browser, import `@johto-ai/tcg-data/manifest` and pass it to `@johto-ai/tcg-client/browser`.

## Versioning

The data is built from a pinned commit of `mega-blastoise/pokemon-tcg-data` and contains only complete sets. Images aren't included; the cards' `images` fields point at immutable hosting. The catalog changes only when you install a different version of this package.

## License

MIT. Pokémon card text belongs to its respective owners.
