---
title: CardSet
description: Every field of the CardSet record.
order: 4
---

```ts
import type { CardSet } from "@johto-ai/tcg-client";
```

| Field | Type | Notes |
| --- | --- | --- |
| `id` | `string` | Such as `"me1"` or `"sv3pt5"`. Never contains `!` or `?` |
| `language` | `"en"` | |
| `name` | `string` | `"Mega Evolution"` |
| `series` | `string` | `"Mega Evolution"`, `"Scarlet & Violet"`, … |
| `printedTotal` | `number \| null` | Number printed on cards. Excludes secret rares |
| `reportedTotal` | `number \| null` | Source-reported total. Descriptive only |
| `cardCount` | `number` | **Actual** cards in this snapshot |
| `ptcgoCode` | `string \| null` | Online code, such as `"MEG"` |
| `releaseDate` | `string \| null` | `"YYYY-MM-DD"` |
| `updatedAt` | `string \| null` | ISO date-time, possibly without a zone |
| `updatedAtTimezone` | `string \| null` | `null` when the source gave no zone. Do not assume UTC |
| `legalities` | `{ standard; expanded; unlimited }` of `LegalityFact` | See [Card](/reference/card#metadata) |
| `images` | `{ symbol: string \| null; logo: string \| null }` | |
| `completeness` | `{ kind: "fixed" \| "rolling"; cutoff: string \| null; inventoryHash: string \| null; reviewed: boolean }` | Whether the card list was checked against a reviewed checklist |
| `sources` | `SourceReference[]` | Provenance |

## Example

```json
{
  "id": "me1", "language": "en", "name": "Mega Evolution", "series": "Mega Evolution",
  "printedTotal": 132, "reportedTotal": 188, "cardCount": 188, "ptcgoCode": "MEG",
  "releaseDate": "2025-09-26", "updatedAt": "2025-09-25T15:00:00", "updatedAtTimezone": null,
  "images": { "symbol": "https://…/me1/symbol.png", "logo": "https://…/me1/logo.png" },
  "completeness": { "kind": "fixed", "cutoff": null, "inventoryHash": "c86b…", "reviewed": false },
  "legalities": { "…": "…" }, "sources": [{ "kind": "baseline", "id": "sets/en.json", "sha256": "9df2…" }]
}
```
