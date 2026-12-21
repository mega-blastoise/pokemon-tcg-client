---
title: Recipes
description: Copy-paste patterns for common tasks — servers, React, decklists, exports, and more.
order: 11
---

## Share one client in a server

```ts
// tcg.ts
import { PokemonTCGClient } from "@johto-ai/tcg-client";
export const tcg = await PokemonTCGClient.createClientAsync({ allowDraft: true });
process.once("SIGTERM", () => void tcg.close());
```

```ts
// server.ts (Bun)
import { tcg } from "./tcg.ts";
import { TCGError } from "@johto-ai/tcg-client";

Bun.serve({
  async fetch(req) {
    const url = new URL(req.url);
    try {
      if (url.pathname.startsWith("/cards/")) {
        const card = await tcg.cards.get(decodeURIComponent(url.pathname.slice(7)));
        return card ? Response.json(card) : new Response("Not found", { status: 404 });
      }
      if (url.pathname === "/search") {
        const page = await tcg.cards.search({
          ...(url.searchParams.get("q") ? { text: url.searchParams.get("q")! } : {}),
          limit: Number(url.searchParams.get("limit") ?? 20),
        }, { signal: req.signal });
        return Response.json(page);
      }
      return new Response("Not found", { status: 404 });
    } catch (e) {
      if (e instanceof TCGError && e.code === "INVALID_QUERY")
        return new Response(e.message, { status: 400 });
      throw e;
    }
  },
});
```

## React: one client, a search box

```tsx
import { PokemonTCGClient, type Card, type SnapshotManifest } from "@johto-ai/tcg-client/browser";
import snapshot from "@johto-ai/tcg-data/manifest" with { type: "json" };
import { use, useEffect, useState } from "react";

// module scope: created once per page
const clientPromise = PokemonTCGClient.createClientAsync({ allowDraft: true, snapshot: snapshot as SnapshotManifest });

export function CardSearch() {
  const tcg = use(clientPromise);
  const [q, setQ] = useState("");
  const [cards, setCards] = useState<readonly Card[]>([]);

  useEffect(() => {
    if (!q.trim()) return setCards([]);
    const controller = new AbortController();
    const t = setTimeout(() => {
      tcg.cards.search({ name: q, limit: 24 }, { signal: controller.signal })
        .then((p) => setCards(p.items))
        .catch(() => {}); // ABORTED on fast typing
    }, 150);
    return () => { clearTimeout(t); controller.abort(); };
  }, [q, tcg]);

  return (
    <>
      <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search cards…" />
      <ul>{cards.map((c) => <li key={c.id}><img src={c.images.small ?? ""} alt="" /> {c.name}</li>)}</ul>
    </>
  );
}
```

## Resolve a decklist and report missing cards

```ts
type Entry = { id: string; count: number };

async function resolveDeck(tcg: PokemonTCGClient, entries: Entry[]) {
  const cards = await tcg.cards.getMany(entries.map((e) => e.id));
  return {
    resolved: entries.flatMap((e, i) => (cards[i] ? [{ ...e, card: cards[i]! }] : [])),
    missing: entries.filter((_, i) => cards[i] === null).map((e) => e.id),
    total: entries.reduce((n, e) => n + e.count, 0),
  };
}
```

## Every Standard Pokémon ex of a type

```ts
const fireEx = [];
for await (const c of tcg.cards.iterate({
  type: "Fire", subtype: "ex", supertype: "Pokémon", format: "standard", sort: "name", limit: 250,
})) fireEx.push(c);
```

## Filter by HP or attack damage (client-side)

```ts
const bigHitters = [];
for await (const c of tcg.cards.iterate({ supertype: "Pokémon", format: "standard", limit: 250 })) {
  const maxDamage = Math.max(0, ...c.attacks.map((a) => parseInt(a.damage ?? "0", 10) || 0));
  if ((c.hp ?? 0) >= 300 && maxDamage >= 200) bigHitters.push(c);
}
```

`damage` is a printed string, such as `"20×"` or `"10+"`, so parse it deliberately.

## Build a set checklist

```ts
const set = await tcg.sets.get("me1");
const checklist = [];
for await (const c of tcg.cards.iterate({ setId: "me1", sort: "number", limit: 250 }))
  checklist.push(`${c.number.padStart(3, " ")}/${set?.printedTotal ?? "?"}  ${c.name}  (${c.rarity ?? "—"})`);
```

## Discover exact filter values

There is no facets API yet. To find the exact rarity or subtype spellings in your snapshot:

```ts
const rarities = new Map<string, number>();
for await (const c of tcg.cards.iterate({ limit: 250 }))
  if (c.rarity) rarities.set(c.rarity, (rarities.get(c.rarity) ?? 0) + 1);
console.log([...rarities].sort((a, b) => b[1] - a[1]));
```

On Bun and Node, iterating the whole catalog takes about half a second.

## Record which data produced a result

```ts
await db.insert({ cardId: card.id, dataCommit: tcg.snapshot.source.commit, dataVersion: tcg.snapshot.dataVersion });
```

## Testing your code without the real catalog

Point the client at a small fixture snapshot built by `tcg-tools build-snapshot` from a tiny fork, and set `allowDraft: true`. In the browser, pass a `fetch` that serves fixture files. The client still hash-checks them.
