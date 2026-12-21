---
title: Call the Catalog from Rust
description: Compile a small Bun worker into a single bytecode binary with the database inside it, then drive it from an axum server over stdin and stdout.
order: 3
---

The client is TypeScript, but the catalog doesn't need a TypeScript server in front of it. This guide builds one self-contained executable that answers JSON requests, and a Rust HTTP server that keeps one copy of it running.

```text
HTTP ─▶ axum (Rust) ──stdin──▶ tcg-worker (compiled Bun) ─▶ SQLite
                    ◀─stdout──
```

## The Worker

The worker reads one JSON request per line and writes one JSON response per line. It embeds the manifest and the SQLite file at compile time, so the binary has no `node_modules` next to it:

```sh
mkdir worker && cd worker
bun add @johto-ai/tcg-client @johto-ai/tcg-data
```

:::file examples/guides/rust-server/worker/worker.ts

Two details make the embedding work:

- **The data is passed explicitly.** By default the client finds `@johto-ai/tcg-data` with a dynamic import, which a compiled binary can't follow. Importing the manifest as JSON and the database `with { type: "file" }` puts both inside the binary.
- **The database is copied out once.** SQLite can't open a file inside the binary's embedded filesystem, so the worker writes it to a cache directory, named by its SHA-256. The client checks that hash again when it opens the file.

Compile it to bytecode, which skips parsing at startup:

```sh
bun build --compile --bytecode --format=esm worker.ts --outfile tcg-worker
```

The result is one file of about 180 MB (the Bun runtime plus the 88 MB catalog). Try it directly:

```sh
printf '%s\n' '{"id":1,"method":"cards.get","params":["sv10-34"]}' \
              '{"id":2,"method":"cards.search","params":[{"limit":900}]}' | ./tcg-worker
```

```text
{"id":1,"result":{"id":"sv10-34","setId":"sv10","language":"en","name":"Ethan's Typhlosion",…}}
{"id":2,"error":{"code":"INVALID_QUERY","message":"Invalid card query"}}
```

The first run extracts the database, which takes about a second and a half. Later runs open the cached copy.

## The Rust Server

:::file examples/guides/rust-server/Cargo.toml

:::file examples/guides/rust-server/src/main.rs

The worker answers requests in order, so the server holds it behind a `Mutex` and does one request-response round trip at a time. Lookups take well under a millisecond, so this is rarely the bottleneck. If it is, start several workers and hand requests out between them.

## Run It

```sh
cargo run
curl localhost:3000/cards/sv10-34
curl "localhost:3000/cards?name=typhlosion&limit=2"
curl "localhost:3000/cards?limit=900"   # 400 with {"code":"INVALID_QUERY",...}
```

`kill_on_drop` stops the worker when the server exits. Set `TCG_WORKER` to point at the binary elsewhere, and `TCG_CACHE_DIR` to choose where the database is extracted.

Shipping a new catalog means rebuilding one binary with a newer `@johto-ai/tcg-data`. The Rust side doesn't change.
