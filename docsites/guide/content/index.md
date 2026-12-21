---
title: Pokémon card data for TypeScript
eyebrow: Pokémon TCG Client
navTitle: Introduction
label: Guide
description: Look up and search 20,776 English Pokémon TCG cards from Bun, Node.js or the browser. On a server the data is an npm package you install, so it works offline and only changes when you upgrade it.
layout: home
fan: johto
fanCaption: `tcg.cards.get("sv10-34")`, Ethan's Typhlosion from Destined Rivals
install: npm install @johto-ai/tcg-client @johto-ai/tcg-data
primary: Quickstart|/get-started/quickstart/
secondary: API reference|/reference/client/
---

The client reads a snapshot of the English card catalog: 177 sets, through Delta Reign. On Bun and Node.js it queries a SQLite file from `@johto-ai/tcg-data`. In the browser it downloads static JSON as it needs it and checks each file's hash.

```ts
import { PokemonTCGClient } from "@johto-ai/tcg-client";

const tcg = await PokemonTCGClient.createClientAsync({ allowDraft: true });
try {
  const venusaur = await tcg.cards.get("me1-3");
  const page = await tcg.cards.search({ type: "Grass", format: "standard", limit: 20 });
  console.log(venusaur?.name, page.total);
} finally {
  await tcg.close();
}
```

> [!WARNING]
> These are preview releases. The preview data is marked as a draft because the set-by-set review isn't finished, and the client refuses a draft unless you pass `allowDraft: true`. Every example on this site passes it. [Installation](/get-started/installation#previews) has the details.

Built by [Nick Galante](/about/), a Play! Pokémon judge and organizer.

## How it works

Each data release is built from one commit of the card dataset, and its manifest records a SHA-256 hash for every file. The client checks the snapshot when it opens and validates records against Zod schemas as it reads them. Bun, Node.js and the browser share one implementation of filtering, sorting and paging, so the same query on the same data version returns the same cards in the same order everywhere.

| Runtime | Reads from | Install |
| --- | --- | --- |
| **Bun** ≥ 1.4.3 | `bun:sqlite`, read-only | `@johto-ai/tcg-client` and `@johto-ai/tcg-data` |
| **Node.js** ≥ 24.6 | `node:sqlite`, read-only | `@johto-ai/tcg-client` and `@johto-ai/tcg-data` |
| **Browsers** | JSON pinned to a Git commit, fetched lazily and hash-checked | `@johto-ai/tcg-client` and a snapshot descriptor |

Package export conditions pick the right build for each runtime, so browser bundles never include SQLite code.

## What it doesn't do

There are no prices: cards carry marketplace IDs and links, and you look prices up yourself. Format legality comes from the source data and stays `unknown` unless it was verified, though `format: "standard"` filters by regulation mark (see [data caveats](/guides/data-caveats)). The data never updates on its own; you get new sets by installing a newer `@johto-ai/tcg-data`. And this isn't the deprecated pokemontcg.io SDK. The API is different, and text search matches literal words rather than Lucene queries.

## Next steps

:::cards
- [Installation](/get-started/installation) — Which packages each runtime needs. #172
- [Quickstart](/get-started/quickstart) — A first lookup and search. #175
- [Searching](/guides/searching) — Filters, text search, sorting and pages. #164
- [API reference](/reference/client) — Every method and type. #196
:::
