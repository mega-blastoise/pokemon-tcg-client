---
title: CardSet
description: Every field of the CardSet record.
order: 2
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
| `legalities` | `{ standard; expanded; unlimited }` of `LegalityFact` | See [Standard Format](/cards/standard-format#legality-fields) |
| `images` | `{ symbol: string \| null; logo: string \| null }` | |
| `completeness` | `{ kind: "fixed" \| "rolling"; cutoff: string \| null; inventoryHash: string \| null; reviewed: boolean }` | Whether the card list was checked against a reviewed checklist |
| `sources` | `SourceReference[]` | Provenance |

## Example

:::sample sets-get
