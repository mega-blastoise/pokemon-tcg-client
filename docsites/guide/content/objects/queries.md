---
title: Queries and Pages
description: CardQuery, SetQuery, Page, and exported query constants.
order: 3
---

## `CardQuery`

```ts
interface CardQuery {
  name?: string;            // 1–500 chars; substring, case/accent-insensitive
  setId?: string;           // exact set id
  type?: string;            // 1–500; exact membership in card.types (case-sensitive)
  supertype?: "Pokémon" | "Trainer" | "Energy";
  subtype?: string;         // 1–500; exact membership in card.subtypes (case-sensitive)
  rarity?: string;          // 1–500; exact (case-sensitive)
  regulationMark?: string;  // 1–500; exact
  format?: "standard";      // regulationMark ∈ STANDARD_REGULATION_MARKS
  text?: string;            // ≤ 2000; every normalized term must appear
  sort?: "releaseDate" | "name" | "number";   // default "releaseDate"
  direction?: "asc" | "desc";                 // default: desc for releaseDate, else asc
  limit?: number;           // integer 1–250, default 50
  offset?: number;          // integer ≥ 0, default 0
}
```

Unknown keys are rejected with `INVALID_QUERY`. Matching rules are explained in [Searching Cards](/cards/search-cards).

## `SetQuery`

```ts
interface SetQuery {
  name?: string;            // substring, case/accent-insensitive
  series?: string;          // exact
  sort?: "releaseDate" | "name" | "number";   // "number" sorts by set id
  direction?: "asc" | "desc";
  limit?: number;           // 1–250, default 50
  offset?: number;          // ≥ 0, default 0
}
```

## `Page<T>`

```ts
interface Page<T> {
  readonly items: readonly T[];  // this page
  readonly total: number;        // all matches
  readonly limit: number;
  readonly offset: number;
  readonly hasMore: boolean;     // offset + limit < total
}
```

## Ordering

```text
1. the chosen sort key in the chosen direction
2. natural collector number, ascending
3. canonical id, ascending
```

Comparison is plain code-point order, independent of locale. Names compare after case and accent folding.

## Constants

```ts
import { CARD_FORMATS, STANDARD_REGULATION_MARKS } from "@johto-ai/tcg-client";

CARD_FORMATS;               // readonly ["standard"]
STANDARD_REGULATION_MARKS;  // readonly ["H", "I", "J"]
```

```ts
type CardFormat = "standard";
```

## Text Normalization

The rule used for `name`, `text`, and name sorting:

```text
NFKD → strip combining accents → ’ ‘ → ' → lowercase → collapse whitespace → trim
```

`"Flabébé"` becomes `"flabebe"`, and `"Professor’s Research"` becomes `"professor's research"`.

## Example

:::sample cards-sort-page
