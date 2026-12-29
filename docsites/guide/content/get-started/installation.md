---
title: Installation
description: Supported runtimes, the client and data packages, and running before the first release.
order: 1
---

## Requirements

| Runtime | Minimum | Notes |
| --- | --- | --- |
| Bun | **1.4.3** | Older versions throw `UNSUPPORTED_RUNTIME` |
| Node.js | **24.6** | `node:sqlite` is experimental in Node 24 and prints an `ExperimentalWarning` once. Tested on 24.6.0 and 26.x |
| Browsers | Modern ESM browsers | Needs `fetch` and Web Crypto (`crypto.subtle`), so the page must be **HTTPS or localhost** |

The packages are ESM-only.

## Packages

| Package | You need it when |
| --- | --- |
| `@johto-ai/tcg-client` | Always. The API, types, and runtime adapters |
| `@johto-ai/tcg-data` | On Bun and Node, for zero-config use. It contains the SQLite database (about 88 MB) and its manifest. It is versioned **separately** from the client |
| `@johto-ai/decklist` | Optional. Parse, resolve and validate decklists; see [Decklists](/decklists/parse) |

:::tabs
@tab Bun

```sh
bun add @johto-ai/tcg-client @johto-ai/tcg-data
```

@tab Node.js (npm)

```sh
npm install @johto-ai/tcg-client @johto-ai/tcg-data
```

@tab Browser app

```sh
npm install @johto-ai/tcg-client
# Optional: also install tcg-data to import its manifest JSON at build time
npm install --save-dev @johto-ai/tcg-data
```

Browsers do not use the SQLite file. They need only the snapshot **descriptor**. See [Using in the Browser](/get-started/browser).

:::

`@johto-ai/tcg-data` is an *optional peer* of the client. If you would rather ship the database yourself, skip it and pass `manifestPath` / `databasePath`. See [Choosing a Snapshot](/get-started/snapshots).

## Code and Data Versions Are Independent

- `@johto-ai/tcg-client` versions follow API changes.
- `@johto-ai/tcg-data` versions follow catalog changes, such as new sets or corrections.

Upgrading one never silently upgrades the other. Pin `@johto-ai/tcg-data` exactly if you need fully reproducible results across deploys:

```json
{ "dependencies": { "@johto-ai/tcg-data": "{{dataVersion}}" } }
```

At runtime the client checks that the data's `schemaVersion` is one it understands. Otherwise it throws `UNSUPPORTED_SCHEMA`.

## Previews

Until 1.0, every release is a preview. npm's `latest` and `preview` dist-tags both point at the newest one, so a plain `npm install @johto-ai/tcg-client @johto-ai/tcg-data` gets current code and data; `@preview` is equivalent. Check what you got with `npm ls @johto-ai/tcg-data`.

Preview data is a draft snapshot (`releaseReady: false`): it is built from the real catalog, but the per-set review isn't finished, and its manifest lists the open `issues`. The client refuses drafts unless you opt in:

```ts
const tcg = await PokemonTCGClient.createClientAsync({ allowDraft: true });
```

| Data version | Sets | Cards | Images |
| --- | --- | --- | --- |
| `0.1.0-preview.4` | 177, through Delta Reign | 20,776 | Same as preview.3; the browser files are published, so the browser client works |
| `0.1.0-preview.3` | 177, through Delta Reign | 20,776 | Owned hosting, except Delta Reign and 105 images that are gone upstream |
| `0.1.0-preview.2` | 176, through 30th Celebration | 20,635 | Owned hosting, except 105 gone upstream |
| `0.1.0-preview.1` | 176 | 20,635 | Upstream URLs |

## Building a Snapshot Yourself

To work against unreleased catalog changes, build a development snapshot from the workspace. You need the [client repository](https://github.com/mega-blastoise/pokemon-tcg-client) and a checkout of [`pokemon-tcg-data`](https://github.com/mega-blastoise/pokemon-tcg-data) at the pinned commit in `dataset-source.json`.

```sh
git clone https://github.com/mega-blastoise/pokemon-tcg-client
git clone https://github.com/mega-blastoise/pokemon-tcg-data
cd pokemon-tcg-data && git checkout 90f27d0e14cefe48ccb2b8922a7a356b2fcf0072 && cd ..

cd pokemon-tcg-client
mise install                       # Bun 1.4.3 + Node 24.6.0
bun install --frozen-lockfile
bun run build
bun packages/tools/dist/cli.js build-snapshot \
  --source ../pokemon-tcg-data --output .local/dev-snapshot --release-version 0.0.0
```

Then point the client at the local snapshot. It is a **draft** (unreviewed), so you must opt in with `allowDraft`:

```ts
import { PokemonTCGClient } from "./packages/client/dist/bun.js";

const tcg = await PokemonTCGClient.createClientAsync({
  allowDraft: true,
  manifestPath: ".local/dev-snapshot/manifest.json",
  allowDraft: true, // development only — never ship this
});
```

> [!NOTE]
> A development snapshot built without `--asset-manifest` and `--asset-origin` points card images at their original upstream URLs.
