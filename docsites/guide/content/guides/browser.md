---
title: Using in the Browser
description: Supplying a descriptor, bundling, lazy loading, caching, custom fetch, and payload sizes.
order: 5
---

The browser client reads the same catalog as static JSON, served from the data repository at an **exact Git commit**. Every file is SHA-256 checked before use. No SQLite or Node code enters your bundle.

## 1. Get a snapshot descriptor

The descriptor is the release's `manifest.json`. Two options:

:::tabs
@tab Import at build time

```ts
import snapshot from "@johto-ai/tcg-data/manifest" with { type: "json" };
```

Import only the `/manifest` JSON subpath. Never import the root of `@johto-ai/tcg-data` in browser code, because it contains Node file APIs.

@tab Fetch at runtime

```ts
const snapshot = await fetch("/tcg/manifest-1.0.0.json").then((r) => r.json());
```

Host the manifest yourself. It is small and safe to serve publicly. The client validates it fully.

:::

## 2. Create the client

```ts
import { PokemonTCGClient, type SnapshotManifest } from "@johto-ai/tcg-client/browser";

const tcg = await PokemonTCGClient.createClientAsync({ allowDraft: true, snapshot: snapshot as SnapshotManifest });
```

TypeScript infers JSON imports with widened types, such as `schemaVersion: number` instead of the literal `1`, so cast to `SnapshotManifest`. The client validates the object at runtime anyway.

Importing the package root `@johto-ai/tcg-client` also works in bundlers: the `browser` and `default` export conditions resolve to the same file. The explicit `/browser` subpath makes intent clear and works with plain ESM import maps.

## Bundlers and import maps

Bundlers such as Vite, esbuild, Bun, and webpack resolve everything automatically. `zod` is the only runtime dependency. The minified client is about 108 KB (about 31 KB gzipped), including Zod.

For no-build ESM, map the bare specifiers yourself. This example is illustrative; use whichever ESM CDN you trust:

```html
<script type="importmap">
{
  "imports": {
    "@johto-ai/tcg-client/browser": "https://cdn.jsdelivr.net/npm/@johto-ai/tcg-client@1/dist/browser.js",
    "zod": "https://cdn.jsdelivr.net/npm/zod@4/+esm"
  }
}
</script>
```

## What gets downloaded, and when

| Action | Downloads (first time) | Approximate size |
| --- | --- | --- |
| `createClientAsync` | content manifest | small |
| `cards.get` / `getMany` | `sets.json` plus one file per set touched | about 290 KB plus up to about 870 KB per set (uncompressed) |
| `sets.get` / `list` / `iterate` | `sets.json` | about 290 KB |
| first `cards.search` | `search-index.json` plus card files for sets on the page | about 11.8 MB raw, **about 1.3 MB gzipped** |

Everything is cached **in memory for the life of the client**. Concurrent identical requests share one download, and later calls are instant. Nothing persists across page reloads.

> [!TIP]
> Create **one** client per page or app and reuse it. A new client starts with an empty cache. In React, create it once at the app root, for example in a module-level promise or a context provider.

## Secure context required

The client uses `crypto.subtle` to verify hashes. Browsers expose it only on **HTTPS** pages and `localhost`. On plain HTTP the client throws `UNSUPPORTED_RUNTIME`.

## Custom `fetch`

Pass `fetch` to route requests through a proxy or mirror, add instrumentation, or test offline. URLs still name the pinned GitHub location, and hashes are still checked, so a mirror cannot alter the data:

```ts
const base = snapshot.browser.baseUrl;
const tcg = await PokemonTCGClient.createClientAsync({
  allowDraft: true,
  snapshot,
  fetch: (input, init) => {
    const url = typeof input === "string" ? input : input instanceof URL ? input.href : input.url;
    return fetch(url.replace(base, "/mirror/"), init);   // serve the same bytes from your origin
  },
});
```

## Network failures

| Situation | Error code |
| --- | --- |
| Non-2xx response (404, 429 rate limit, …) | `FETCH_FAILED`, with `error.status` set |
| Network or CORS failure | `FETCH_FAILED` |
| Bytes do not match the pinned hash | `SNAPSHOT_MISMATCH` |
| Request cancelled | `ABORTED` |

A failed download is not cached, so retrying the call retries the download.

## Web Workers, Deno, and other runtimes

Anything with `fetch` and `crypto.subtle` can use the browser client. Runtimes without a dedicated export condition, such as Deno and edge workers, resolve the `default` condition, which is the browser client.
