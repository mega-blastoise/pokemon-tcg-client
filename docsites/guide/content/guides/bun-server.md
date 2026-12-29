---
title: Build a Card API with Bun
description: Serve card lookups and search over HTTP with Bun.serve. The catalog is a local file, so there's no database to run and no upstream API to call.
order: 1
---

Install the client and the data, then write one file:

```sh
bun add @johto-ai/tcg-client @johto-ai/tcg-data
```

:::file examples/guides/bun-server/server.ts

Run it and query it:

```sh
bun server.ts
curl localhost:3000/cards/sv10-34
curl "localhost:3000/cards?name=typhlosion&limit=2"
curl "localhost:3000/cards?limit=900"   # 400: {"error":"Invalid card query"}
curl localhost:3000/cards/nope-999      # 404: {"error":"not found"}
```

## How It Works

- **One client for the whole server.** It's safe for concurrent use. Create it before `Bun.serve` and close it on shutdown.
- **`req.signal` is passed through**, so a search stops if the caller disconnects.
- **Bad input becomes a 400.** The client throws `TCGError` with `INVALID_QUERY` for anything out of range, and the `error` handler turns it into a response. A missing card is `null`, which becomes a 404.
- **Search parameters map straight onto [`CardQuery`](/objects/queries#cardquery).** `undefined` filters are ignored.

Every instance of this server returns the same results for the same data version, with no shared state and nothing to migrate. To change the catalog, install a different `@johto-ai/tcg-data` and redeploy.

For heavy text search on a busy server, see [Long-Lived Servers](/reference/errors#long-lived-servers).
