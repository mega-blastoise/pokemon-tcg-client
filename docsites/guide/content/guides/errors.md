---
title: Errors, Cancellation & Lifecycle
description: Handling TCGError, cancelling with AbortSignal, and closing clients correctly.
order: 6
---

## Three outcomes, never confused

| Outcome | Example | You get |
| --- | --- | --- |
| Found | `cards.get("me1-3")` | the record |
| Not found | `cards.get("zzz-1")`, or a search with no matches | `null`, or an empty page |
| Failure | bad query, corrupt data, network error, closed client | a thrown `TCGError` |

The client never turns a failure into an empty result.

## Handling `TCGError`

Branch on `code`, never on `message`:

```ts
import { TCGError } from "@johto-ai/tcg-client";

try {
  return await tcg.cards.search(query);
} catch (error) {
  if (error instanceof TCGError) {
    switch (error.code) {
      case "INVALID_QUERY":  return badRequest(error.message);          // caller's fault
      case "FETCH_FAILED":   return retryLater(error.status);           // browser transport
      case "ABORTED":        return;                                    // you cancelled it
      case "CLIENT_CLOSED":  throw new Error("client used after close");
      default:               throw error;                               // data/config problem
    }
  }
  throw error;
}
```

`error.cause` holds the underlying error (Zod issues, the fetch error, the SQLite error) for logging. The full list is in [TCGError](/reference/errors).

## Cancellation

Every method accepts `{ signal }` as its last argument:

```ts
const controller = new AbortController();
setTimeout(() => controller.abort(), 2_000);

const page = await tcg.cards.search({ text: "heal" }, { signal: controller.signal });
```

- An aborted call rejects with `TCGError` code `ABORTED`. The reason is in `cause`.
- **Browser:** aborting stops *your* wait. If another caller is waiting on the same download, the download continues for them. It is cancelled only when nobody needs it.
- **Bun and Node:** the signal is checked *before* the query runs. A SQLite query that has started runs to completion.

### The creation signal applies for the client's lifetime

A signal passed to `createClientAsync` cancels creation **and every later call** on that client:

```ts
const tcg = await PokemonTCGClient.createClientAsync({ allowDraft: true, snapshot, signal: request.signal });
// After request.signal aborts, every tcg.* call throws ABORTED.
```

Use this to tie a client to a request or component scope. For long-lived clients, pass signals per call instead.

## Closing

```ts
const tcg = await PokemonTCGClient.createClientAsync({ allowDraft: true });
try {
  // …
} finally {
  await tcg.close();
}
```

- Native: closes the SQLite connection.
- Browser: cancels in-flight downloads and drops all caches.
- `close()` is idempotent. Any call afterwards throws `CLIENT_CLOSED`.
- Iterators stop with `CLIENT_CLOSED` if the client closes mid-iteration.

## Long-lived servers

Create one client at startup and share it. It is safe for concurrent use. On Bun and Node, queries are **synchronous under the hood**, so a broad text search can block the event loop for tens of milliseconds (about 20–30 ms typical, about 100 ms worst case observed on the full catalog). For latency-sensitive servers, run the client in a worker thread.
