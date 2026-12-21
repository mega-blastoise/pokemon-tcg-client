---
title: Choosing a Snapshot
description: How the client finds its data, how to point it elsewhere, and how versions are pinned.
order: 1
---

A **snapshot** is one immutable version of the catalog. Each client instance is bound to exactly one snapshot for its whole life. Paging through results can never switch versions under you.

## How the client resolves data

:::tabs
@tab Bun / Node

In order:

1. If you pass `manifestPath`, the client reads that manifest. The database is resolved **next to it**, using the manifest's `database.path`, unless you also pass `databasePath`.
2. If you pass `databasePath`, you must also pass `snapshot` or `manifestPath`. Otherwise it throws `CONFIGURATION`.
3. If you pass no paths, the client imports the installed `@johto-ai/tcg-data`. If the package is not installed, it throws `DATA_PACKAGE_MISSING`.

The client then hashes the whole database file and compares it to the manifest, checks the identity embedded in the database, and confirms the row counts before it opens any query.

@tab Browser

You **must** pass `snapshot`, the parsed `manifest.json` object. There is no default and no "latest". Passing `manifestPath` or `databasePath` throws `CONFIGURATION`.

The descriptor's `browser.baseUrl` must be exactly `https://raw.githubusercontent.com/<repo>/<commit>/` for the same repo and commit as `source`. Anything else throws `SNAPSHOT_MISMATCH`.

:::

## Examples

```ts
// Zero-config (installed @johto-ai/tcg-data)
await PokemonTCGClient.createClientAsync({ allowDraft: true });

// Ship your own copy: manifest + sibling database
await PokemonTCGClient.createClientAsync({ allowDraft: true, manifestPath: "/opt/tcg/manifest.json" });

// Database somewhere else
await PokemonTCGClient.createClientAsync({
  allowDraft: true,
  manifestPath: "/opt/tcg/manifest.json",
  databasePath: "/mnt/fast-disk/pokemon-data.sqlite3.db",
});

// Descriptor already in memory
import manifest from "./manifest.json" with { type: "json" };
await PokemonTCGClient.createClientAsync({ allowDraft: true, snapshot: manifest, databasePath: "./pokemon-data.sqlite3.db" });
```

## Release snapshots vs drafts

Every manifest has `releaseReady`. From 1.0, published `@johto-ai/tcg-data` releases are `true`. Previews and locally built snapshots are drafts (`false`), and the client refuses them unless you opt in:

```ts
await PokemonTCGClient.createClientAsync({ manifestPath, allowDraft: true });
```

`allowDraft` does not make a draft reviewed. Until 1.0 it is needed to use the published preview data; after 1.0 it is for development and maintenance only.

## Inspecting the active snapshot

```ts
const { dataVersion, source, counts, releaseReady } = tcg.snapshot;
// dataVersion: "0.1.0-preview.3"
// source: { repository: "mega-blastoise/pokemon-tcg-data", commit: "90f27d0e…" }
// counts: { sets: 177, cards: 20776 }
```

Log `source.commit` alongside results you store. It fully identifies the data you saw. The full shape is in [SnapshotManifest](/reference/snapshot).

## Upgrading the catalog

Upgrades are always explicit. Install a newer `@johto-ai/tcg-data`, or point at a newer manifest, then create a **new** client. Existing clients keep serving their original snapshot until closed.
