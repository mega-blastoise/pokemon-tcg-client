---
title: "@johto-ai/tcg-tools"
navTitle: Tools Package
description: The Bun-only maintainer CLI and library that build, verify and extend snapshots. Most consumers never need it.
order: 10
---

> [!NOTE]
> You don't need this package to *use* card data. It's for building your own snapshot, auditing a data fork, or importing new sets. If you only query cards, install `@johto-ai/tcg-client` and `@johto-ai/tcg-data`.

```sh
bun add -d @johto-ai/tcg-tools
bunx tcg-tools --help
```

The tools need **Bun ≥ 1.4.3**; they don't run on Node.js. Every source build pins the dataset commit in `dataset-source.json`. Imports and image extraction only create local drafts. Network image downloads and pull-request submission need explicit flags, and `submit` is a dry run unless you pass `--execute`.

## Commands

| Command | What it does |
| --- | --- |
| `audit` | Load a `pokemon-tcg-data` checkout, normalize it and write inventories and receipts |
| `build-snapshot` | Build the SQLite database, generated JSON and manifest from reviewed data |
| `verify-snapshot` | Re-hash a built snapshot and check it against its manifest |
| `assets` | Prepare content-hashed image assets |
| `import` | Import a new set from TCGdex as a draft batch |
| `validate` | Validate a draft batch |
| `prepare` | Produce review packets for a batch |
| `submit` | Open a draft pull request against the data fork (dry run unless `--execute`) |
| `ollama-inspect`, `extract`, `extract-batch`, `score` | Experimental printed-field extraction with a local Ollama model |

Every option and the full review workflow are in the repository's maintainer docs: the [CLI reference](https://github.com/mega-blastoise/pokemon-tcg-client/blob/main/docs/engineering/pipeline/cli.md) and the [pipeline overview](https://github.com/mega-blastoise/pokemon-tcg-client/blob/main/docs/engineering/pipeline/overview.md).

## Library

The same steps are exported as functions, for example `loadBaseline`, `buildSnapshot` and `verifySnapshot`:

```ts
import { buildSnapshot, loadBaseline, verifySnapshot } from "@johto-ai/tcg-tools";
```

The [snapshot builder notes](https://github.com/mega-blastoise/pokemon-tcg-client/blob/main/docs/engineering/pipeline/snapshot.md) explain how they fit together.
