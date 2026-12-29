---
title: Overview
label: Engineering
navTitle: Overview
description: What this system is, how it is composed, and where to start reading.
---


This repository is a **small data platform**, not just an SDK. It turns a curated Git repository of Pokémon TCG card JSON into **immutable, hash-pinned snapshots**. It serves those snapshots through one typed client that behaves the same on Bun, Node.js, and browsers.

> [!WARNING]
> **Status (Dec 2026):** all four public packages are on npm as **previews**; the `latest` and `preview` dist-tags both point at the newest. The latest are code `0.1.0-preview.2` and data `0.1.0-preview.4`: 177 sets and 20,776 cards, through Delta Reign. Data preview.4 is the first whose browser files are published, so the browser adapter loads it from GitHub. Preview data is a **draft** (`releaseReady: false`) because the catalog is not yet reviewed. Images for 176 sets are served from the owned CloudFront origin; Delta Reign's still point upstream. CI is green, including real-Chromium smoke and live GitHub CORS. No 1.0 exists. [Status & Priorities](/more/assessment) covers what still blocks it.

## The system in one picture

```text
 mega-blastoise/pokemon-tcg-data  (canonical card JSON, pinned by full commit SHA)
            │
            │  git show / clean checkout @ dataset-source.json commit
            ▼
 ┌─────────────────────── @johto-ai/tcg-tools (Bun-only CLI) ───────────────────────┐
 │ loadBaseline → normalize → inventories/receipts → buildSnapshot → verifySnapshot │
 │ importTCGdex → validateBatch → prepareReview → submitDraftPR   (new sets)         │
 │ prepareAssets (content-hashed images)   extractPrintedFields (local Ollama)       │
 └──────────────────────────────────────────────────────────────────────────────────┘
            │ one normalized record set, two storage formats
            ├──────────────► pokemon-data.sqlite3.db + manifest.json  → @johto-ai/tcg-data (npm)
            └──────────────► generated/v1/*.json (committed to the fork) → GitHub raw @ commit
                                         │
                       ┌─────────────────┴──────────────────┐
                       ▼                                    ▼
          @johto-ai/tcg-client (bun / node)       @johto-ai/tcg-client/browser
          bun:sqlite / node:sqlite read-only      fetch + SHA-256 verify, lazy per set
                       └──────────── same CardResource / SetResource API ────────────┘
                                         │
                           @johto-ai/tcg-agent (private) → apps/cli (Ink TUI), apps/web
```

## Workspace packages

| Package | Path | Published | Role |
| --- | --- | --- | --- |
| `@johto-ai/tcg-client` | `packages/client` | Yes, code stream | Public model, Zod schemas, query semantics, Bun/Node/browser adapters |
| `@johto-ai/tcg-data` | `packages/data` | Yes, data stream | SQLite file, `manifest.json`, and a tiny descriptor module |
| `@johto-ai/tcg-tools` | `packages/tools` | Yes, code stream | Maintainer CLI: audit, build, verify, import, review, assets, Ollama |
| `@johto-ai/decklist` | `packages/decklist` | Yes, code stream | Parse TCG Live and RK9 decklists, resolve them against a catalog, validate Standard construction |
| `@johto-ai/tcg-agent` | `packages/agent` | No (private) | Claude-over-ACP host, MCP bridge, card tools, diagnostics suite |
| `@johto-ai/tcg-chat` | `apps/cli` | No | Ink TUI on Bun and Node, for interactive verification |
| `@johto-ai/tcg-chat-web` | `apps/web` | No | Bun server and React page that runs the **browser** client in the tab |

The repository is about 16k lines of TypeScript. The client is about 1.9k lines, tools about 4.5k, agent about 1.3k, apps about 2.3k, and release/smoke scripts about 2k.

## Design themes

The same ideas recur in every package:

1. **Pinned, never "latest".** Every dataset is identified by a full 40-character fork commit and SHA-256 hashes of every artifact. Browser URLs must embed that commit, or the client refuses them.
2. **One normalization, two formats.** SQLite and browser JSON are produced from the *same* normalized records in one pass. Query semantics live in one shared module (`query.ts`), so the two runtimes cannot drift apart.
3. **Drafts are never approvals.** The tools write drafts, candidates, and reports. Only human review receipts with a reviewer and timestamp count toward release readiness. No command can approve its own output.
4. **Fail typed, never fail empty.** A missing record is `null`. A valid query with no matches is an empty page. Everything else is a `TCGError` with a stable `code`.
5. **Built JS only.** Every package ships `dist/*.js` plus `.d.ts`. TypeScript sources are never exported, even for Bun.

## Reading map

:::cards
- **Architecture** — Data flow, the two manifests, runtime isolation, and release streams.
- **Invariants** — The rules every change must preserve, and why.
- **Client internals** — Factory, resources, stores, query engine, and caching.
- **Data pipeline** — From fork JSON to a verified snapshot, and how new sets enter.
- **Extension recipes** — Step-by-step guides for adding filters, fields, tools, and commands.
- **Status & priorities** — Release blockers, technical debt, and a ranked refactor list.
:::

## First hour in the repo

```sh
mise install                      # Bun 1.4.3 + Node 24.6.0 from .mise.toml
bun install --frozen-lockfile
bun run check                     # build all packages → tsc → biome
bun run test                      # unit + integration tests
# Optional, needs ../pokemon-tcg-data checked out at the pinned commit:
bun run test:catalog              # full 176-set, 20,635-card cross-adapter parity run
bun run chat                      # talk to the catalog through the Bun client
```

> [!TIP]
> Always run `bun run build` after editing source. Workspace consumers import each other's **`dist/`** output, so a stale build makes tests exercise old code.
