---
title: Repository & Build
description: Layout, toolchain pins, build pipeline, and project conventions.
order: 2
---

## Layout

```text
packages/
  client/
    src/
      client.ts — PokemonTCGClient, CardResource, SetResource
      bun.ts / node.ts / browser.ts / index.ts — runtime entries
      native-store.ts / browser-store.ts — SnapshotStore impls
      query.ts — shared filter/sort/paginate + SQL plan
      schema.ts — Zod models (Card, CardSet, manifests)
      sqlite-schema.ts — DDL shared with the builder
      store.ts / lifecycle.ts / validation.ts / errors.ts
    test-runtime.test.ts, test-query.test.ts, test-fixtures.ts
  data/
    src/index.ts — databasePath, manifestPath, loadSnapshot()
    data/ — release-only .db + manifest.json (gitignored)
  tools/
    src/
      cli.ts — command dispatch
      baseline.ts / normalize.ts — load and normalize the fork
      inventory.ts — inventory and printed-field receipt gates
      snapshot.ts — buildSnapshot / verifySnapshot
      tcgdex.ts / review.ts — import, validate, prepare, submit
      assets.ts — content-hashed image acquisition
      ollama.ts — local extraction and qualification
      files.ts — hashing, atomic JSON, git helpers
    test-ingestion.test.ts, test-ollama.test.ts, test/snapshot.test.ts
  decklist/
    src/parse.ts — TCG Live and RK9 text, unparsed-line reporting
    src/resolve.ts — DecklistResolver against any client-shaped catalog
    src/validate.ts / names.ts — Standard construction, name and set-code aliases
    conformance/cases.json — resolution cases shared with deckvault
  agent/
    src/host.ts, mcp.ts, tools.ts, diagnostics.ts, protocol.ts, snapshot.ts
apps/
  cli/ — Ink TUI (bun.ts, node.ts, app/*.tsx)
  web/ — Bun server + React client (server.ts, client/*)
scripts/
  build.ts, build-package.ts — workspace build
  audit-baseline.ts — full-catalog parity (test:catalog)
  smoke.ts, smoke-browser.ts — packed tarball and Chromium smoke
  stamp-release.ts, release.ts — release staging and publishing
  asset-ledger.ts — which sets' images are already uploaded
tests/release.test.ts, asset-ledger.test.ts — release guard tests
assets-ledger.json — sets whose images are sealed in S3
release-pairing.json — code/data versions released together
infra/assets.cfn.json — S3 + CloudFront OAC + OIDC role
.github/workflows/ci.yml, release-code.yml, release-data.yml
dataset-source.json — pinned fork commit (+ asset bundle pin)
SPEC.md, RESEARCH.md, IMPLEMENTATION.md, docs/*.md
docsites/ — these dxdocs sites
```

## Toolchain

| Tool | Pin | Where |
| --- | --- | --- |
| Bun | `1.4.3` exactly (dev, CI, builds) | `.mise.toml`, `packageManager`, workflows |
| Node | `24.6.0` minimum; CI also runs `26.x` | `.mise.toml`, `engines`, CI matrix |
| TypeScript | `~5.9.3` | root devDependencies |
| Biome | `^2.3.0` (lint and format) | `biome.json` |
| npm | `11.5.1` (publish jobs only, for OIDC) | release workflows |

> [!WARNING]
> The Bun adapter rejects Bun versions below 1.4.3 at runtime with `UNSUPPORTED_RUNTIME`. A shell outside the repo may resolve an older global Bun. Use `mise exec -- bun …` when in doubt.

## Root scripts

| Script | Does |
| --- | --- |
| `bun run build` | `scripts/build.ts`: builds client → tools → data → agent → apps/cli → apps/web, in that order |
| `bun run check` | build, then `tsc -p tsconfig.check.json` (no emit, all TS), then `biome check .` |
| `bun run test` | `bun test` over client, tools, agent, and `tests/` |
| `bun run test:catalog` | `scripts/audit-baseline.ts`: two full builds plus three-adapter parity over the real catalog |
| `bun run smoke` | Packs tarballs, installs into a temp project, runs Bun/Node imports and Chromium checks |
| `bun run audit:baseline` | Runs the built CLI's `audit` against `../pokemon-tcg-data` |
| `bun run chat` / `chat:node` / `web` | Verification apps |

## How a package builds

Each package has a `build.ts` that calls the shared `buildPackage(dir, entries)`:

```ts
// packages/client/build.ts
await buildPackage(import.meta.dir, [
  { name: "index", target: "browser" },
  { name: "bun", target: "bun" },
  { name: "node", target: "node" },
  { name: "browser", target: "browser" },
  { name: "schema", target: "browser" },
  { name: "query", target: "browser" },
  { name: "sqlite-schema", target: "browser" },
]);
```

`buildPackage` runs one `Bun.build` per entry (`format: "esm"`, `packages: "external"`, no sourcemaps, no minify, `naming: "[name].js"`). It then runs `tsc -p <pkg>/tsconfig.json` for declarations. Package `exports` point only at `dist/`.

Build order matters because downstream packages type-check against upstream `dist/*.d.ts`. Tools, data, and agent depend on the client's build, and the apps depend on the agent's.

## TypeScript settings that bite

`tsconfig.json` enables `strict`, `noUncheckedIndexedAccess`, `exactOptionalPropertyTypes`, and `verbatimModuleSyntax`. Practical consequences:

- Optional properties cannot be assigned `undefined` explicitly. The codebase spreads conditionally instead: `...(x ? { key: x } : {})`.
- Array index access is `T | undefined`, which explains the `as Card` and `if (!entry) throw` guards in loops.
- Type-only imports must use `import type`.

## Code conventions

- Every handwritten file starts with `/** @module module_name purpose */`.
- Function comments state the **contract**, such as "Return null only when the canonical card is absent". Variable comments explain non-obvious state.
- Imports between source files use `.js` extensions (`./errors.js`), since the output is ESM.
- Errors that cross the public boundary are `TCGError`. Tools throw plain `Error` or `SnapshotValidationError`, and the CLI maps them to exit codes.
- Deterministic JSON uses `stableJSON` (recursively sorted keys) for anything that is hashed.

## Local state directories (gitignored)

| Path | Contents |
| --- | --- |
| `.local/catalog-check-<uuid>/` | One `test:catalog` run: `first/` and `second/` snapshots plus `summary.json`. The chat apps auto-discover the newest one. |
| `.local/baseline-audit/` | Output of `audit`: `audit.json` plus **unapproved** candidate inventories and provenance |
| `.local/asset-plan/` | Asset inventory without acquisition: 41,622 required URLs |
| `.release/` | Release staging directories from `scripts/release.ts` |
| `source-fork/`, `accepted-assets/` | CI checkout locations |
