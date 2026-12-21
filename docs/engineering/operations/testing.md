---
title: Testing
description: Test layers, what each proves, where they live, and their known gaps.
order: 1
---

There are four layers, and each proves something the others cannot.

| Layer | Command | Needs | Proves |
| --- | --- | --- | --- |
| Unit and integration | `bun run test` | nothing external | Contracts on synthetic fixtures: client, query, ingestion, Ollama (fake server), snapshot, agent, release guards |
| Full catalog | `bun run test:catalog` | `../pokemon-tcg-data` at the pin (or `TCG_SOURCE_DIR`), optional `NODE_BINARY` | Real-data fidelity, byte-identical rebuilds, Bun, Node, and browser-adapter parity over 20,635 cards |
| Packed smoke | `bun run smoke` | Playwright Chromium, network | Real tarballs install and import; browser bundle excludes native code; real Chromium; live GitHub CORS |
| Interactive | `bun run chat -- --doctor`, web diagnostics | snapshot | The 14 diagnostics against each runtime |

## Unit and integration suites

About 66 tests and 223 assertions as of the last handoff.

| File | Focus |
| --- | --- |
| `packages/client/test-runtime.test.ts` | Bun and browser parity; lazy, deduplicated loading; longest set prefix; set-file prefix checks; sibling DB paths; typed errors; draft, schema, hash, and transport rejection; shared-fetch cancellation; checksum before open; `ex10-!` / `ex10-?`; identity and `requiredFeatures`; built Node entry |
| `packages/client/test-query.test.ts` | Natural collector ordering; rejects unknown keys and unbounded limits |
| `packages/client/test-fixtures.ts` | Synthetic snapshot builder shared by client tests |
| `packages/tools/test/snapshot.test.ts` | Historical fields and dates; wrong pin or dirty source; byte-identical drafts; review cannot be faked; duplicate and missing identities; HP resolution; query-column corruption; baseline-set drop; generated content; asset resume; no fetch by default; path traversal |
| `packages/tools/test-ingestion.test.ts` | Literal parser safety; me01→me1; 30th R/G/B; Classic Collection; LEGEND halves; promo variants; accepted-value protection; resolution binding |
| `packages/tools/test-ollama.test.ts` | Local endpoint and model identity; evidence and caching; malformed output; qualification binding; failure retention |
| `packages/agent/test-agent.test.ts` | Tools agree across adapters; user format override; error outcomes; MCP routing per session |
| `tests/release.test.ts` | Dirty-builder refusal; tag grammar; stamping; notices without sourcemaps; no overwrite; independent verify; AVIF bytes; OIDC-only publish; out-of-root refs; tampered tarball |

## Full catalog (`scripts/audit-baseline.ts`)

Each run creates `.local/catalog-check-<uuid>/` with `first/` and `second/` builds plus `summary.json`. It:

- builds twice and asserts identical SQLite bytes and content-manifest hashes;
- runs `verifySnapshot` on both;
- iterates **every** card and set through built Bun, Node (spawned with `NODE_BINARY`), and browser adapters, the last with a filesystem-backed `fetch` restricted to expected paths, and compares complete-record digests;
- runs 15 shared query cases plus full `me55`, `me55c`, and `ex10` searches and a punctuation, duplicate, and missing batch;
- records timings, sizes, and browser request counts (179 requests for a full traversal, with no duplicates).

Reference digests from the last runs: SQLite `26ed4a72…`, browser manifest `e7da4782…`, all-card iteration `c1a0c2a0…`.

## Smoke (`scripts/smoke.ts`, `scripts/smoke-browser.ts`)

- Packs fresh staged tarballs, or uses `TCG_RELEASE_DIR` for exact release artifacts. Installs them offline into a temporary consumer project with a tiny **synthetic** data fixture.
- Checks automatic `bun` and `node` condition resolution and default installed-data resolution.
- Bundles the browser entry and **rejects** any native module or the data package in the graph.
- Runs the bundle in real Chromium against mocked, pinned GitHub responses.
- Runs a separate **unrouted** fetch of the real fork's set JSON to prove GitHub CORS and transport.

> [!WARNING]
> Chromium could not launch in the implementation sandbox (MachPort restrictions), so the real-browser and live-CORS checks have **never passed locally**. CI is configured to run them. Treat the first green CI run as the real verification.

## CI (`ci.yml`)

On PRs and on pushes to `main`: an `ubuntu-24.04` matrix over Node `24.6.0` and `26.x`, with Bun 1.4.3. It runs install (frozen) → `check` → `test` → `build` → checkout of the pinned fork (full depth) → `test:catalog` → Playwright install → `smoke`.

## Gaps worth knowing

- No coverage reporting.
- Tests live in two layouts: `packages/*/test-*.test.ts` and `packages/tools/test/*.test.ts`.
- The apps (`apps/cli`, `apps/web`) have no automated tests beyond type-checking. `runDiagnostics` covers the client, not the UI.
- `test:catalog` depends on a sibling checkout and is slow-ish (builds about 3 s each, verification about 4.6 s), so it runs only in CI and on demand.
