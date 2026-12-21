---
title: TCGError
description: The error class and every error code, with causes and remedies.
order: 6
---

```ts
import { TCGError, type TCGErrorCode } from "@johto-ai/tcg-client";

class TCGError extends Error {
  readonly name: "TCGError";
  readonly code: TCGErrorCode;
  readonly status: number | undefined;   // HTTP status for FETCH_FAILED responses
  // .cause — the underlying error, when there is one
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

## Not Errors

- A missing card or set returns `null`.
- A search with no matches returns an empty page (`total: 0`).
