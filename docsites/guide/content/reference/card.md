---
title: Card
description: Every field of the Card record, with types and meaning.
order: 3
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

## Example

```json
{
  "id": "me1-3", "setId": "me1", "language": "en",
  "name": "Mega Venusaur ex", "number": "3",
  "supertype": "Pokémon", "subtypes": ["Stage 2", "MEGA", "ex"], "types": ["Grass"], "hp": 380,
  "evolvesFrom": "Ivysaur", "evolvesTo": [], "level": null, "ancientTrait": null,
  "abilities": [{ "name": "Solar Transfer", "type": "Ability",
    "text": "As often as you like during your turn, you may use this Ability. Move a Basic Grass Energy from 1 of your Pokémon to another of your Pokémon." }],
  "attacks": [{ "name": "Jungle Dump", "cost": ["Grass","Grass","Grass","Grass"],
    "convertedEnergyCost": 4, "damage": "240", "text": "Heal 30 damage from this Pokémon." }],
  "retreatCost": ["Colorless","Colorless","Colorless","Colorless"], "convertedRetreatCost": 4,
  "rarity": "Double Rare", "regulationMark": "I", "artist": null, "flavorText": null,
  "nationalPokedexNumbers": [3],
  "legalities": { "standard": { "status": "unknown", "reportedStatus": "Legal", "verifiedAt": null, "source": { "kind": "baseline", "id": "cards/en/me1.json", "sha256": "cc8b…" } }, "…": "…" },
  "images": { "small": "https://…/me1/3.png", "large": "https://…/me1/3_hires.png" },
  "marketplace": { "tcgplayerId": null, "tcgplayerUrl": null, "cardmarketId": null, "cardmarketUrl": null },
  "variants": [], "sources": [{ "kind": "baseline", "id": "cards/en/me1.json", "sha256": "cc8b…" }]
}
```
