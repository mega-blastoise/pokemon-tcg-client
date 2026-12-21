---
title: Agent Package
description: The private Claude-over-ACP host, the loopback MCP bridge, card tools, and the diagnostics suite.
order: 1
---

A **private** package (about 1.3k lines) shared by the TUI and the web app. It runs Claude through the Agent Client Protocol and exposes the card client to Claude as MCP tools. The design keeps *where tools execute* pluggable, so the same agent can drive the Bun client, the Node client, or a browser tab's client.

```text
frontend ──prompt──▶ CardAgentSession ──ACP over stdio (ndjson)──▶ claude-agent-acp ──▶ Claude
    ▲                      │                                               │
    │                onEvent(AgentEvent)                                   │ tools/call
    │                                                                      ▼
    └──── ToolExecutor(call, signal) ◀──── McpBridge  http://127.0.0.1:<port>/mcp/<uuid-token>
```

## Exports

| Subpath | Target | Contents |
| --- | --- | --- |
| `.` | node | `CardAgentHost`, `CardAgentSession`, `SYSTEM_PROMPT`, `findLocalSnapshot`, plus everything below |
| `./protocol` | browser | Types: `TCGClient`, `CardView`, `SetView`, `ToolCall`, `ToolOutcome`, `ToolExecutor`, `AgentEvent`, `AgentStatus`, `ClientMessage`, `ServerMessage` |
| `./tools` | browser | `toolDefinitions`, `executeTool`, `toCardView`, `toSetView`, `TOOL_SERVER_NAME = "tcg"` |
| `./diagnostics` | browser | `runDiagnostics(client)`: async generator of 14 contract checks |

Pinned dependencies: `@agentclientprotocol/claude-agent-acp@0.97.0` and `@agentclientprotocol/sdk@2.0.2`. Authentication is the user's existing Claude Code login.

## `CardAgentHost`

`CardAgentHost.start({ model?, command?, onLog? })`:

1. Spawns the adapter with the **current runtime** (`process.execPath`, or `TCG_ACP_RUNTIME`) running `claude-agent-acp/dist/index.js`.
2. Opens an ACP client connection over the child's stdio. It answers `requestPermission` by **allowing only** tool titles containing `mcp__tcg__` and rejecting everything else.
3. `initialize` advertises no filesystem and no terminal capabilities.
4. Creates an empty scratch `cwd` (`$TMPDIR/tcg-chat`) and binds the `McpBridge`.

`host.createSession(executor, onEvent)`:

- Registers a per-session random token on the bridge.
- `buildSession` with one HTTP MCP server, plus `_meta.claudeCode.options`: `tools: []` (no built-ins), `allowedTools: ["mcp__tcg__…"]`, `settingSources: []`, `strictMcpConfig: true`, `persistSession: false`, optional `model`, and `_meta.systemPrompt = SYSTEM_PROMPT`.
- `CardAgentSession` pumps ACP updates into `AgentEvent`s: `text`, `thought`, `tool_call` / `tool_result` (emitted by the bridge handler), `usage`, `suggestion` (from `session_info_update._meta.promptSuggestions`), `done`, and `error`.

## `McpBridge`

A minimal, stateless Streamable-HTTP MCP server in about 150 lines:

- `POST /mcp/<token>` handles JSON-RPC, including batches. It implements only `initialize`, `ping`, `tools/list`, and `tools/call`. Notifications get `202`.
- `GET` returns `405` (no server-initiated stream), `DELETE` returns `200`, and an unknown token returns `404`.
- Request bodies are capped at 1 MB.
- `tools/call` returns `{ content: [{ type: "text", text: outcome.content }], isError: !outcome.ok }`.

## Tools (`tools.ts`)

| Tool | Maps to | Notes |
| --- | --- | --- |
| `search_cards` | `cards.search` | `name`, `setId`, `type` (enum of 11), `supertype`, `subtype`, `rarity`, `regulationMark`, `format`, `text`, plus `limit` (1–25, default 10) and `offset` |
| `get_cards` | `cards.getMany` | Full detail by IDs |
| `list_sets` | `sets.list` | Resolves set names to IDs |
| `get_set` | `sets.get` | |

`executeTool(client, call, options)` returns a `ToolOutcome`: model-facing compact JSON in `content`, structured `cards` / `sets` (`CardView` / `SetView`) for UIs, a `summary`, and `durationMs`. A `TCGError` becomes `{ ok: false, error: { code, message } }` rather than a thrown error. `ToolOptions.format` lets the **user** force Standard on every search, overriding the model. Results then report `formatSetBy: "user"`.

The `SYSTEM_PROMPT` constrains Claude to tool-backed answers, literal filters, backticked card IDs for UI linking, and an explicit caveat that legality is source-reported.

## Diagnostics (`runDiagnostics`)

There are 14 contract checks, each yielded as `{ label, ok, detail, ms }`, and they run against **any** client:

Snapshot descriptor · set catalog count · card index count · `cards.get` returns the searched record · absent card and set return `null` · `getMany` keeps order, nulls, and duplicates · name search folds case and accents (FLABEBE) · pagination stable across pages · name sort ascends · exact filters narrow · rules text requires every term · invalid queries throw `INVALID_QUERY` · `sets.iterate` walks the whole catalog · closed clients throw `CLIENT_CLOSED`.

## `findLocalSnapshot`

Resolution order: explicit `directory`, then `TCG_SNAPSHOT_DIR`, then the newest `.local/catalog-check-*/first` found **walking up** from `from` or `cwd`. Returns `null` if none is found, and callers then fall back to the installed data package.

## Environment

| Variable | Effect |
| --- | --- |
| `TCG_MODEL` | Claude model alias or ID |
| `TCG_ACP_RUNTIME` | Runtime used to spawn the adapter |
| `TCG_DEBUG=1` | Print adapter stderr |
| `TCG_SNAPSHOT_DIR` | Snapshot directory override |
