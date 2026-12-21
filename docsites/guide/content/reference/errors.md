---
title: Errors and Lifecycle
navTitle: Errors and Lifecycle
description: TCGError and its codes, canceling with AbortSignal, and closing clients.
order: 2
---

:::sample cards-search-invalid

Every call has three possible outcomes, and the client never confuses them:

| Outcome | Example | You get |
| --- | --- | --- |
| Found | `cards.get("sv10-34")` | The record |
| Not found | `cards.get("sv10-999")`, or a search with no matches | `null`, or an empty page |
| Failure | A bad query, corrupt data, a network error, a closed client | A thrown `TCGError` |

## `TCGError`

```ts
import { TCGError, type TCGErrorCode } from "@johto-ai/tcg-client";

class TCGError extends Error {
  readonly name: "TCGError";
  readonly code: TCGErrorCode;
  readonly status: number | undefined;   // HTTP status for FETCH_FAILED responses
  // .cause: the underlying error, when there is one
}
```

## Codes

| Code | Typical cause | What to do |
| --- | --- | --- |
| `CONFIGURATION` | Browser client without `snapshot`; browser given file paths; `databasePath` without a manifest; draft snapshot without `allowDraft`; unreadable manifest file | Fix the options |
| `DATA_PACKAGE_MISSING` | Bun or Node with no paths and `@johto-ai/tcg-data` not installed | Install it, or pass `manifestPath` |
| `UNSUPPORTED_RUNTIME` | Bun below 1.4.3, Node below 24.6, or no `fetch` / `crypto.subtle` (non-HTTPS page) | Upgrade the runtime, or serve over HTTPS |
| `UNSUPPORTED_SCHEMA` | Data built for a different `schemaVersion`; SQLite lacks a required feature | Use matching client and data versions |
| `SNAPSHOT_MISMATCH` | Hash, identity, or count does not match the descriptor; `baseUrl` not commit-pinned | The data is corrupt or mismatched. Reinstall or re-fetch |
| `INVALID_DATA` | A record failed validation, or bad JSON or UTF-8 | Corrupt data. Report it |
| `INVALID_QUERY` | Malformed ID; unknown query key; out-of-range `limit` or `offset`; bad enum value | Fix the call. Safe to surface as a 400 |
| `FETCH_FAILED` | Browser download failed: non-2xx (`status` set), network, or CORS | Retry. Check `status` (429 means rate limited) |
| `ABORTED` | Your `AbortSignal` fired (per call, or the client's creation signal) | Usually ignore |
| `DATABASE_FAILED` | Native SQLite or file error | Check file permissions and disk |
| `CLIENT_CLOSED` | Call after `close()` | Do not reuse closed clients |

## Handling Errors

Branch on `code`, never on `message`. `error.cause` holds the underlying error (Zod issues, the fetch error, the SQLite error) for logging:

```ts
import { TCGError } from "@johto-ai/tcg-client";

try {
  return await tcg.cards.search(query);
} catch (error) {
  if (error instanceof TCGError) {
    switch (error.code) {
      case "INVALID_QUERY":  return badRequest(error.message);  // the caller's mistake
      case "FETCH_FAILED":   return retryLater(error.status);   // browser download
      case "ABORTED":        return;                            // you canceled it
      case "CLIENT_CLOSED":  throw new Error("client used after close");
      default:               throw error;                       // a data or setup problem
    }
  }
  throw error;
}
```

## Cancellation

Every method takes `{ signal }` as its last argument:

```ts
const controller = new AbortController();
setTimeout(() => controller.abort(), 2_000);

const page = await tcg.cards.search({ text: "heal" }, { signal: controller.signal });
```

- An aborted call rejects with `ABORTED`, with the reason in `cause`.
- **Browser:** aborting stops *your* wait. If another caller is waiting on the same download, it keeps going for them, and it's canceled only when nobody needs it.
- **Bun and Node.js:** the signal is checked *before* the query runs. A SQLite query that has started runs to the end.

A signal passed to `createClientAsync` cancels creation **and every later call** on that client. Use it to tie a client to one request or component; for long-lived clients, pass signals per call instead.

## Closing

```ts
const tcg = await PokemonTCGClient.createClientAsync({ allowDraft: true });
try {
  // …
} finally {
  await tcg.close();
}
```

- Bun and Node.js: closes the SQLite connection.
- Browser: cancels downloads in progress and drops every cache.
- `close()` can be called more than once. Any other call afterward throws `CLIENT_CLOSED`, and so does an iterator that's still running.

## Long-Lived Servers

Create one client at startup and share it; it's safe for concurrent use. On Bun and Node.js, queries are synchronous under the hood, so a broad text search can block the event loop for tens of milliseconds (about 20 to 30 ms typical, about 100 ms at worst on the full catalog). For latency-sensitive servers, run the client in a worker thread.

```ts
// tcg.ts
import { PokemonTCGClient } from "@johto-ai/tcg-client";
export const tcg = await PokemonTCGClient.createClientAsync({ allowDraft: true });
process.once("SIGTERM", () => void tcg.close());
```

```ts
// server.ts (Bun)
import { TCGError } from "@johto-ai/tcg-client";
import { tcg } from "./tcg.ts";

Bun.serve({
  async fetch(req) {
    const url = new URL(req.url);
    try {
      if (url.pathname.startsWith("/cards/")) {
        const card = await tcg.cards.get(decodeURIComponent(url.pathname.slice(7)));
        return card ? Response.json(card) : new Response("Not found", { status: 404 });
      }
      if (url.pathname === "/search") {
        const text = url.searchParams.get("q") ?? undefined;
        const page = await tcg.cards.search({ text, limit: 20 }, { signal: req.signal });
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
