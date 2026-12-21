---
title: "@johto-ai/tcg-data"
navTitle: Data package
description: The SQLite database and snapshot manifest, versioned separately from the client.
order: 9
---

```sh
npm install @johto-ai/tcg-data@preview
```

The data package holds one read-only SQLite file (about 88 MB unpacked) and the `manifest.json` that describes it. It has no runtime dependencies. With it installed, `PokemonTCGClient.createClientAsync()` finds the data on Bun and Node.js without any configuration.

> [!IMPORTANT]
> The data package is versioned **separately** from the client. Its `-preview.N` numbers don't line up with the client's. Upgrading data is something you do on purpose: the catalog changes only when you install a different `@johto-ai/tcg-data`. See [Choosing a Snapshot](/guides/snapshots).

## Exports

| Import | What it is | Runtime |
| --- | --- | --- |
| `@johto-ai/tcg-data` | `databasePath`, `manifestPath`, `loadSnapshot()` | Bun, Node.js |
| `@johto-ai/tcg-data/manifest` | The snapshot manifest as JSON | Any, including browser bundles |
| `@johto-ai/tcg-data/database` | The SQLite file itself | File access only |

### `databasePath` and `manifestPath`

These are absolute paths to the installed files. They're useful when you open the database with another tool, or copy it somewhere else:

```ts
import { databasePath, manifestPath } from "@johto-ai/tcg-data";

console.log(databasePath); // …/node_modules/@johto-ai/tcg-data/data/pokemon-data.sqlite3.db
```

### `loadSnapshot()`

```ts
loadSnapshot(): Promise<SnapshotManifest>
```

Reads the installed manifest at runtime. The client calls this for you; call it yourself to log which dataset you're on, or to pass the manifest explicitly:

```ts
import { PokemonTCGClient } from "@johto-ai/tcg-client";
import { databasePath, loadSnapshot } from "@johto-ai/tcg-data";

const snapshot = await loadSnapshot();
console.log(snapshot.dataVersion, snapshot.source.commit, snapshot.releaseReady);

const tcg = await PokemonTCGClient.createClientAsync({ allowDraft: true, snapshot, databasePath });
```

See [`SnapshotManifest`](/reference/snapshot) for every field.

## In the browser

Don't import the package root into a browser bundle: it uses `node:fs`. Import only the manifest, and the browser client fetches hash-checked JSON for the same commit:

```ts
import { PokemonTCGClient, type SnapshotManifest } from "@johto-ai/tcg-client/browser";
import snapshot from "@johto-ai/tcg-data/manifest" with { type: "json" };

const tcg = await PokemonTCGClient.createClientAsync({ allowDraft: true, snapshot: snapshot as SnapshotManifest });
```

See [Using in the Browser](/guides/browser).

## What's inside

- **Complete sets only.** The data is built from a pinned commit of `mega-blastoise/pokemon-tcg-data` and keeps canonical card IDs, such as `me1-3`.
- **No artwork.** Images are served from separate immutable hosting, and the `images` fields on each card point there. See [Data Caveats](/guides/data-caveats).
- **Draft until 1.0.** Preview snapshots have `releaseReady: false`, so the client refuses to open them unless you pass `allowDraft: true`.
