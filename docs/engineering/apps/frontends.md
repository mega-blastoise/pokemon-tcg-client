---
title: TUI & Web Apps
description: The two private verification frontends and how each exercises a different client runtime.
order: 2
---

Both apps are **verification harnesses** first and chat UIs second. Each runs the real client on a specific runtime and shows its behavior.

## `apps/cli`: Ink TUI (`@johto-ai/tcg-chat`)

| Bin | Runtime | Client |
| --- | --- | --- |
| `dist/bun.js` (`tcg-chat-bun`) | Bun ≥ 1.4.3 | `bun:sqlite` |
| `dist/node.js` (`tcg-chat-node`) | Node ≥ 24.6 | `node:sqlite` (the experimental warning is suppressed) |

Both entries call the shared `run.tsx` with a `create` function that is the runtime's `PokemonTCGClient.createClientAsync`. Everything else is shared: `App.tsx` (575 lines), `components.tsx` (526 lines), and `theme.ts`.

```sh
bun run chat                                   # interactive
bun run chat -- --doctor                       # runDiagnostics, exit 1 on any failure
node apps/cli/dist/node.js -p "Which Charizard ex cards exist?"   # one streamed answer
```

- Flags: `--snapshot <dir>` (or `TCG_SNAPSHOT_DIR`) and `--model <name>` (or `TCG_MODEL`).
- Snapshot: `findLocalSnapshot`, then the installed `@johto-ai/tcg-data`. Draft snapshots are allowed because this is a maintainer tool.
- Slash commands: `/doctor`, `/card <id>`, `/find <name>`, `/sets [name]`, `/clear`, `/help`, `/exit`. `/card`, `/find`, and `/sets` call the client **directly, without the model**. That isolates client bugs from agent bugs.
- Keys: Esc stops a turn, ↑/↓ recalls history, and Tab accepts Claude's suggested follow-up.

## `apps/web`: browser client in the tab (`@johto-ai/tcg-chat-web`)

```text
 Browser tab                                    Bun server (server.ts, :4173)
 ───────────                                    ───────────────────────────
 PokemonTCGClient (/browser) ◀── tool_request ── CardAgentSession (one per WebSocket)
   executeTool(...) ──────────── tool_result ──▶   └─ ToolExecutor = relay over /ws
 fetch(raw.githubusercontent…)                   /api/snapshot  → manifest + mirrorAvailable
   └─ mirror mode → /snapshot/<path> ──────────▶ /snapshot/*     → local generated/v1, gzip-cached
```

- **Every result the user sees came from the browser client.** The server never queries data. It relays Claude's tool calls over the WebSocket (`ServerMessage.tool_request` ↔ `ClientMessage.tool_result`).
- **Mirror and GitHub modes.** The descriptor always names the commit-pinned GitHub URL. In mirror mode (the default), `tcg.ts` wraps `fetch` to rewrite `baseUrl/<path>` to `/snapshot/<path>`. The client still verifies every SHA-256 against the pin. GitHub mode fetches the real URL and **will fail until `generated/v1` is committed to the fork** at the pinned commit.
- The server gzips mirrored JSON once per file into an in-memory cache, and only when the request accepts gzip.
- One ACP adapter process serves all tabs, with one session per socket. The `status` message reports starting, ready, or error.
- The UI has card grids, a detail drawer, ⌘K direct name search (no model), a diagnostics panel, tool-call activity, a log of every snapshot fetch with size and timing, and a user-level "Standard only" toggle (`ToolOptions.format`).
- `useAgent.ts` (216 lines) owns the socket protocol, and `App.tsx` (543 lines) owns the UI.

```sh
bun run build && bun run web     # PORT / HOST env to change
```

> [!NOTE]
> The apps depend on `.local/catalog-check-*` directories produced by `bun run test:catalog`. That couples the demos to a test artifact and to a sibling `../pokemon-tcg-data` checkout. A fresh clone cannot run them until both exist. See [Status & Priorities](/more/assessment).
