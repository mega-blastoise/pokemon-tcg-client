---
title: Every Pokémon card, one typed API
eyebrow: Pokémon TCG Client
navTitle: Introduction
label: Guide
description: Query 20,000+ English Pokémon TCG cards from an immutable, hash-verified snapshot on Bun, Node.js and the browser. No API keys, no rate limits, no surprise data changes.
layout: home
install: npm install @johto-ai/tcg-client@preview @johto-ai/tcg-data@preview
primary: Quickstart|/get-started/quickstart/
secondary: API reference|/reference/client/
---

`@johto-ai/tcg-client` gives you typed access to the English Pokémon Trading Card Game catalog: **177 sets and 20,776 cards** in the current preview data. One API works on Bun, Node.js, and browsers.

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
> **Preview.** The packages are on npm as previews (`@preview`); 1.0 is not out yet. Preview data covers 177 sets and 20,776 cards, through Delta Reign, but its catalog review isn't finished, so it is a **draft** snapshot: pass `allowDraft: true` to `createClientAsync()`, as every example on this site does. Without it the client throws `CONFIGURATION`. Install with the `@preview` tag: the npm `latest` tag still points at the older `0.1.0-preview.1`. See [Installation](/get-started/installation#previews).

## Why use it

:::cards
- **Pinned, reproducible data** — Every dataset is identified by an exact Git commit and SHA-256 hashes. Your results only change when you choose to upgrade.
- **No service to depend on** — On Bun and Node, queries run against a local read-only SQLite file. Browsers fetch static, hash-checked JSON. No API keys and no rate-limited backend.
- **Same answers everywhere** — Filters, ordering, and pagination are shared code, so the same query returns the same IDs in the same order on every runtime.
- **Strictly typed** — Every record is validated with Zod at the boundary, and `Card` / `CardSet` types are exported. Nullable fields are explicit.
:::

## How it works

| Runtime | Data source | Install |
| --- | --- | --- |
| **Bun** ≥ 1.4.3 | `bun:sqlite`, read-only | `@johto-ai/tcg-client` + `@johto-ai/tcg-data` |
| **Node.js** ≥ 24.6 | `node:sqlite`, read-only | `@johto-ai/tcg-client` + `@johto-ai/tcg-data` |
| **Browsers** | Commit-pinned JSON from GitHub, loaded lazily and hash-verified | `@johto-ai/tcg-client` + a snapshot descriptor |

The right implementation is chosen through package export conditions, so browser bundles never include SQLite code.

## What it is not

- **Not a price API.** Marketplace IDs and links are included, but no prices.
- **Not a legality engine.** Legality fields are source-*reported* and marked `unknown` unless verified. A `format: "standard"` filter based on regulation marks is provided. See [Data Caveats](/guides/data-caveats).
- **Not live.** The catalog changes only when you install a new data version.
- **Not the deprecated pokemontcg.io SDK.** The API is new. Text search is literal terms, not Lucene syntax.

## Next steps

:::cards
- [Installation](/get-started/installation) — Runtimes, packages, and the data package.
- [Quickstart](/get-started/quickstart) — Your first lookup and search on each runtime.
- [Searching](/guides/searching) — Filters, text search, sorting, and pagination.
- [API Reference](/reference/client) — Every method, option, and type.
:::
