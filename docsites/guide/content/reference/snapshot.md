---
title: SnapshotManifest
description: The descriptor that identifies one immutable dataset.
order: 5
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

```json
{
  "schemaVersion": 1,
  "dataVersion": "1.0.0",
  "source": { "repository": "mega-blastoise/pokemon-tcg-data", "commit": "39a26a144c8b6ef6c2fb17b2c29d0bb7121e3a11" },
  "builder": { "version": "1.0.0", "commit": "<40-hex>", "bunVersion": "1.4.3", "sqliteVersion": "3.51.0" },
  "counts": { "sets": 176, "cards": 20635 },
  "inventoryHash": "<64-hex>",
  "database": { "path": "pokemon-data.sqlite3.db", "sha256": "<64-hex>", "requiredFeatures": ["json", "strict"] },
  "browser": {
    "baseUrl": "https://raw.githubusercontent.com/mega-blastoise/pokemon-tcg-data/39a26a144c8b6ef6c2fb17b2c29d0bb7121e3a11/",
    "manifestPath": "generated/v1/manifest.json",
    "manifestSha256": "<64-hex>"
  },
  "assets": { "origin": "https://assets.example.com", "manifestPath": "assets/manifest.json", "manifestSha256": "<64-hex>" },
  "releaseReady": true,
  "issues": []
}
```

The Zod schema is `snapshotManifestSchema` in `@johto-ai/tcg-client/schema`.
