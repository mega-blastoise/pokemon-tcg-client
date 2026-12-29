---
title: Card
description: Every field of the Card record, with types and meaning.
order: 1
---

```ts
import type { Card } from "@johto-ai/tcg-client";
```

The Zod schema is available as `cardSchema` from `@johto-ai/tcg-client/schema`. Records are validated before you receive them.

## Identity

| Field | Type | Notes |
| --- | --- | --- |
| `id` | `string` | Canonical, stable ID, such as `"me1-3"` or `"ex10-!"` |
| `setId` | `string` | Owning set |
| `language` | `"en"` | |
| `name` | `string` | As printed |
| `number` | `string` | Printed collector number, such as `"3"`, `"182a"`, or `"R"`. Not always derivable from `id` |

## Classification

| Field | Type | Notes |
| --- | --- | --- |
| `supertype` | `"Pokémon" \| "Trainer" \| "Energy"` | |
| `subtypes` | `string[]` | `"Basic"`, `"Stage 2"`, `"ex"`, `"Supporter"`, … |
| `types` | `string[]` | Energy types, such as `"Grass"` |
| `hp` | `number \| null` | |
| `level` | `string \| null` | Legacy LV. cards |
| `evolvesFrom` | `string \| null` | |
| `evolvesTo` | `string[]` | |
| `regulationMark` | `string \| null` | `"D"` … `"J"` |
| `rarity` | `string \| null` | |

## Game Text

| Field | Type |
| --- | --- |
| `rules` | `string[]` |
| `abilities` | `{ name: string; text: string \| null; type: string }[]` |
| `attacks` | `{ name: string; cost: string[]; convertedEnergyCost: number \| null; damage: string \| null; text: string \| null }[]` |
| `ancientTrait` | `{ name: string; text: string } \| null` |
| `weaknesses` | `{ type: string; value: string }[]`, for example `{ type: "Fire", value: "×2" }` |
| `resistances` | `{ type: string; value: string }[]` |
| `retreatCost` | `string[]`, such as `["Colorless", "Colorless"]` |
| `convertedRetreatCost` | `number \| null` |

## Print Details

| Field | Type |
| --- | --- |
| `artist` | `string \| null` |
| `flavorText` | `string \| null` |
| `nationalPokedexNumbers` | `number[]` |
| `images` | `{ small: string \| null; large: string \| null }` |

## Metadata

| Field | Type | Notes |
| --- | --- | --- |
| `legalities` | `{ standard: LegalityFact; expanded: LegalityFact; unlimited: LegalityFact }` | See below |
| `marketplace` | `{ tcgplayerId; tcgplayerUrl; cardmarketId; cardmarketUrl }`, each `string \| null` | No prices |
| `variants` | `{ id; finish: string \| null; stamp: string \| null; images: {small,large} \| null; sources: SourceReference[] }[]` | Currently empty |
| `sources` | `SourceReference[]` | Provenance |

```ts
interface LegalityFact {
  status: "legal" | "banned" | "not-legal" | "unknown";
  reportedStatus: string | null;   // source's original flag
  verifiedAt: string | null;
  source: SourceReference | null;
}
interface SourceReference {
  kind: "baseline" | "tcgdex" | "manual" | "ollama" | "official";
  id?: string; url?: string; version?: string; sha256?: string;
  observedAt?: string; verifiedAt?: string | null;
}
```

## Images

```ts
card.images; // { small: string | null, large: string | null }
set.images;  // { symbol: string | null, logo: string | null }
```

Most image URLs point at the project's own content-addressed hosting (`https://…cloudfront.net/assets/sha256/<hash>.<ext>`). The bytes behind each URL never change, so caching them forever is safe. In data `{{dataVersion}}`, Delta Reign's images and 105 images that are gone upstream still use their original upstream URLs; 1.0 requires every image to be on the owned host.

Images aren't included in the npm packages. Always handle `null`.

## Field Notes

**`null` means absent.** Nullable fields are never filled with a guess:

| Field | Why it might be `null` |
| --- | --- |
| `hp` | Trainers and Energy; sometimes unknown on old Pokémon cards |
| `artist`, `rarity` | Missing from the source for some cards (about 1,600 and about 300) |
| `regulationMark` | Cards printed before marks existed |
| `attacks[].damage` | Attacks with no damage. Damage is a **string**, such as `"20×"` or `"40+"` |
| `evolvesFrom`, `level`, `ancientTrait`, `flavorText` | Doesn't apply to that card |

Lists such as `types`, `subtypes`, `attacks` and `rules` are `[]`, never `null`.

- **Collector numbers are strings:** `"3"`, `"182a"`, `"R"`, `"!"`, `"SV001"`. Sort with `sort: "number"` instead of parsing them.
- **No prices.** `marketplace` keeps TCGplayer and Cardmarket IDs and URLs when known, so you can link out or join your own price data.
- **Variants** (reverse holo, stamped promos) are metadata on one canonical card, never separate cards in search. The list is empty for every card in the current data.
- **`sources`** records where each record came from (kind, file, content hash). It's there for auditing; most code can ignore it.

## Example

:::sample cards-get
