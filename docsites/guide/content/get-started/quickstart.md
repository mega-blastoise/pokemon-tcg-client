---
title: Quickstart
description: Create a client, look up a card, search, iterate, and close — on every runtime.
order: 2
---

1. **Install.** `bun add @johto-ai/tcg-client@preview @johto-ai/tcg-data@preview` (Bun or Node). Browsers need only the client.
2. **Create a client.** `await PokemonTCGClient.createClientAsync(options)` validates the snapshot before returning. Until 1.0, pass `{ allowDraft: true }`: preview data is a draft.
3. **Query.** Use `tcg.cards` and `tcg.sets`: `get`, `getMany`, `search` / `list`, and `iterate`.
4. **Close.** `await tcg.close()` releases the database or cancels downloads.

## Bun or Node.js

The same file runs on both. The package resolves `bun:sqlite` or `node:sqlite` automatically.

```ts
// cards.ts
import { PokemonTCGClient } from "@johto-ai/tcg-client";

const tcg = await PokemonTCGClient.createClientAsync({ allowDraft: true });
try {
  // 1. Lookup by canonical ID → Card | null
  const card = await tcg.cards.get("me1-3");
  console.log(card?.name, card?.hp, card?.attacks.map((a) => a.name));
  // → "Mega Venusaur ex" 380 [ "Jungle Dump" ]

  // 2. Search → Page<Card>
  const page = await tcg.cards.search({ name: "charizard", supertype: "Pokémon", limit: 5 });
  console.log(page.total, page.items.map((c) => c.id), page.hasMore);

  // 3. Full-text over names, attacks, abilities, rules (all terms required)
  const draw = await tcg.cards.search({ text: "draw 2 cards", format: "standard" });
  console.log(`${draw.total} Standard cards mention drawing 2 cards`);

  // 4. Iterate every match without managing offsets
  let count = 0;
  for await (const c of tcg.cards.iterate({ setId: "me1" })) count++;
  console.log(`me1 has ${count} cards`);

  // 5. Sets
  const sets = await tcg.sets.list({ series: "Scarlet & Violet", limit: 3 });
  console.log(sets.items.map((s) => `${s.id}: ${s.name} (${s.releaseDate})`));

  // Which dataset am I on?
  console.log(tcg.snapshot.dataVersion, tcg.snapshot.source.commit);
} finally {
  await tcg.close();
}
```

```sh
bun cards.ts
node cards.ts        # Node 24.6+ (or compile first if your setup needs it)
```

## Browser

Browsers must be given the snapshot descriptor explicitly, either fetched or imported at build time:

```ts
import { PokemonTCGClient, type SnapshotManifest } from "@johto-ai/tcg-client/browser";
import snapshot from "@johto-ai/tcg-data/manifest" with { type: "json" };

const tcg = await PokemonTCGClient.createClientAsync({ allowDraft: true, snapshot: snapshot as SnapshotManifest });
const card = await tcg.cards.get("me1-3");   // downloads sets.json + cards/me1.json only
```

The first `search` downloads the search index (about 1.3 MB gzipped). Single lookups never need it. See [Using in the Browser](/guides/browser).

## Typing your code

```ts
import type { Card, CardSet, CardQuery, Page } from "@johto-ai/tcg-client";

function summarize(card: Card): string {
  return `${card.name} · ${card.setId} #${card.number} · ${card.hp ?? "—"} HP`;
}
```

## What to read next

- [Choosing a Snapshot](/guides/snapshots): explicit paths, pinning, and drafts.
- [Searching Cards](/guides/searching): exact rules for every filter.
- [Errors, Cancellation & Lifecycle](/guides/errors): `TCGError` codes and `AbortSignal`.
