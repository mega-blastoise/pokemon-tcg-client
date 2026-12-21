---
title: SnapshotManifest
description: The descriptor that identifies one immutable dataset.
order: 4
---

```ts
import type { SnapshotManifest } from "@johto-ai/tcg-client";
```

Available as `tcg.snapshot`, shipped as `@johto-ai/tcg-data/manifest`, and required by browser clients.

| Field | Type | Notes |
| --- | --- | --- |
| `schemaVersion` | `1` | Data format version. The client rejects others with `UNSUPPORTED_SCHEMA` |
| `dataVersion` | `string` | The data release version, such as `"1.0.0"` |
| `source.repository` | `string` | `"mega-blastoise/pokemon-tcg-data"` |
| `source.commit` | `string` | Full 40-character Git SHA. **The identity of your data** |
| `builder` | `{ version; commit: string \| null; bunVersion; sqliteVersion }` | Tooling that built it |
| `counts` | `{ sets: number; cards: number }` | |
| `inventoryHash` | `string` | Hash of the reviewed checklists |
| `database` | `{ path; sha256; requiredFeatures: string[] }` | SQLite file (native) |
| `browser` | `{ baseUrl; manifestPath; manifestSha256 }` | `baseUrl` is `https://raw.githubusercontent.com/<repo>/<commit>/` |
| `assets` | `{ origin: string \| null; manifestPath; manifestSha256 }` | Owned image host |
| `releaseReady` | `boolean` | `false` means draft, which requires `allowDraft` |
| `issues` | `string[]` | Unmet release gates (empty for releases) |

## Example

:::sample snapshot

The Zod schema is `snapshotManifestSchema` in `@johto-ai/tcg-client/schema`.
