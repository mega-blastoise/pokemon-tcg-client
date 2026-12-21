---
title: CLI Reference
description: Every tcg-tools command, its flags, outputs, and side effects.
order: 8
---

Run the built CLI with the pinned Bun: `bun packages/tools/dist/cli.js <command> [options]`. Output is JSON on stdout. `--source-config` defaults to `dataset-source.json`.

| Command | Required flags | Optional flags | Network | Writes |
| --- | --- | --- | --- | --- |
| `audit` | `--source`, `--output` (must not exist) | `--source-config` | — | `audit.json`, candidate `inventories/en/*`, `provenance/en/*` |
| `build-snapshot` | `--source`, `--output`, `--release-version` | `--release-ready`, `--builder-version`, `--builder-commit`, `--inventories-dir`, `--asset-manifest`, `--asset-origin` | — | Snapshot directory (staged, then atomic) |
| `verify-snapshot` | `--snapshot` | `--source` (required with `--release-ready`), `--release-ready` | — | — |
| `assets` | `--source`, `--output` | `--asset-origin`, `--acquire` | Only with `--acquire` | `assets/manifest.json`, `uploads.json`, `sha256/*` |
| `assets --verify-published` | `--asset-manifest` | — | CloudFront GETs | — |
| `import` | `--tcgdex-source`, `--mapping`, `--source`, `--output` | — | — | Batch directory |
| `validate` | `--batch`, `--inventory` | — | — | — (exit 2 while draft) |
| `prepare` | `--batch`, `--inventory`, `--output` | — | — | Review packet (exit 2 while draft) |
| `submit` | `--branch`, `--title`, `--body` | `--execute` | `gh` only with `--execute` | Draft PR |
| `ollama-inspect` | `--config` | — | Local Ollama | — |
| `extract` | `--config`, `--image`, `--card-id`, `--set-id`, `--source-commit`, `--cache` | `--repeat` | Local Ollama | Cache evidence |
| `extract-batch` | `--config`, `--qualification`, `--inputs`, `--cache` | — | Local Ollama | Cache evidence |
| `score` | `--runs` | `--output` | — | Optional report |

## Common invocations

```sh
# Audit the pinned fork (unapproved candidates)
bun packages/tools/dist/cli.js audit --source ../pokemon-tcg-data --output .local/baseline-audit

# Draft dev snapshot to try the client locally
bun packages/tools/dist/cli.js build-snapshot --source ../pokemon-tcg-data \
  --output .local/dev-snapshot --release-version 0.0.0

# Release candidate build + independent verification
bun packages/tools/dist/cli.js build-snapshot --source SOURCE --output SNAPSHOT \
  --release-version 1.0.0 --builder-version 0.0.0 --builder-commit "$(git rev-parse HEAD)" \
  --asset-manifest ACCEPTED/assets/manifest.json --asset-origin https://ORIGIN --release-ready
bun packages/tools/dist/cli.js verify-snapshot --source SOURCE --snapshot SNAPSHOT --release-ready
```

## Using the library directly

Everything the CLI does is exported from `@johto-ai/tcg-tools`. Importing the package never runs a command, because `main` executes only under `import.meta.main`.

```ts
import { loadBaseline, buildSnapshot, verifySnapshot } from "@johto-ai/tcg-tools";

const baseline = await loadBaseline({
  sourceDir: "../pokemon-tcg-data",
  source: { repository: "mega-blastoise/pokemon-tcg-data", commit: "<40-hex>" },
});
const manifest = await buildSnapshot({ baseline, outputDir: ".local/snap", dataVersion: "0.0.0" });
```

> [!NOTE]
> The CLI uses `node:util` `parseArgs` with `strict: true` and one shared flag namespace for every command. Unknown flags fail, but irrelevant known flags are silently accepted. For example, passing `--acquire` to `build-snapshot` does nothing.
