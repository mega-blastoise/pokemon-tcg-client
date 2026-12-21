---
title: Legality, Images & Data Caveats
description: What the data does and doesn't promise about legality, Standard, images, nulls, dates and variants.
order: 7
---

The catalog favors **honesty over convenience**. When something is unknown, the data says so.

## Legality

Each card and set has `legalities.standard`, `.expanded`, and `.unlimited`:

```ts
card.legalities.standard;
// {
//   status: "unknown",          // "legal" | "banned" | "not-legal" | "unknown"
//   reportedStatus: "Legal",    // what the source data said, verbatim (or null)
//   verifiedAt: null,           // set only when someone verified it
//   source: { kind: "baseline", id: "cards/en/me1.json", sha256: "…" }
// }
```

- `status: "unknown"` is normal and **does not mean banned**.
- Legacy source flags are kept in `reportedStatus` but are not trusted as rulings.
- This package does **not** calculate tournament legality. For deck validation, use an official source.

### `format: "standard"`

The Standard search filter uses printed regulation marks, currently **H, I, and J** (exported as `STANDARD_REGULATION_MARKS`). It is a fast approximation:

- It does not apply ban lists.
- It does not include reprints that are legal under a different card's mark.
- It changes only with a client release after each rotation.

## Images

```ts
card.images; // { small: string | null, large: string | null }
set.images;  // { symbol: string | null, logo: string | null }
```

Most image URLs point at project-owned, immutable, content-addressed hosting (`https://…cloudfront.net/assets/sha256/<hash>.<ext>`). Each URL's bytes never change, so caching them forever is safe. In data `0.1.0-preview.3`, Delta Reign's images and 105 images that are gone upstream still use their original upstream URLs; 1.0 requires every image to be owned.

Images are **not** included in the npm packages. Always handle `null`.

## Nulls Mean "Absent"

Nullable fields are `null` when the value is absent. They are never filled with a guess.

| Field | Why it might be `null` |
| --- | --- |
| `hp` | Trainers and Energy; occasionally unknown on old Pokémon cards |
| `artist`, `rarity` | Not present in the source for some cards (about 1,600 and about 300 in the baseline) |
| `regulationMark` | Cards printed before marks existed |
| `attacks[].damage` | Attacks with no damage. Damage stays a **string**, such as `"20×"` or `"10+"` |
| `evolvesFrom`, `level`, `ancientTrait`, `flavorText` | Not applicable to that card |

Lists (`types`, `subtypes`, `attacks`, `rules`, …) are `[]` rather than `null`.

## Collector Numbers Are Strings

`card.number` is always a string: `"3"`, `"182a"`, `"R"`, `"!"`, `"SV001"`. Sort with `sort: "number"` rather than parsing it yourself.

## Dates

- `set.releaseDate` is `"YYYY-MM-DD"` or `null`.
- `set.updatedAt` is ISO date-time **without** a timezone when the source did not specify one, and `set.updatedAtTimezone` is `null` in that case. Do not assume UTC.

## Prices and Marketplaces

There are no prices. `card.marketplace` keeps TCGplayer and Cardmarket IDs and URLs when known, which you can use to link out or join with your own price data.

## Variants

`card.variants` lists known finish or stamp variants (reverse holo, stamped promo) as metadata on a single canonical card. It is empty for all cards in the current baseline. Variants never appear as separate cards in search.

## Provenance

Every record carries `sources[]` describing where its data came from (kind, file, content hash). Most consumers can ignore it. It exists for auditing.
