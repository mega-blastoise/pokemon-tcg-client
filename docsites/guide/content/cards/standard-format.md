---
title: Standard Format
description: Limit a search to cards with a Standard regulation mark, and what that does and doesn't promise.
order: 4
---

:::sample cards-standard-ex

`format: "standard"` keeps cards whose printed regulation mark is in `STANDARD_REGULATION_MARKS`, currently `["H", "I", "J"]`. In data {{dataVersion}} that's {{standardCards}} cards.

```ts
import { STANDARD_REGULATION_MARKS } from "@johto-ai/tcg-client";
```

## What It Doesn't Do

The filter is a fast approximation based on the printed mark, not a legality ruling:

- It doesn't apply ban lists.
- It doesn't include reprints that are legal under another printing's mark.
- It changes only with a client release after each rotation.

To check a whole deck, including same-name reprints, use [`validateDeck`](/decklists/validate).

## Legality Fields

Each card and set also has `legalities.standard`, `.expanded` and `.unlimited`. In the preview data every `status` is `"unknown"`:

```ts
card.legalities.standard;
// {
//   status: "unknown",        // "legal" | "banned" | "not-legal" | "unknown"
//   reportedStatus: "Legal",  // what the source data said, word for word (or null)
//   verifiedAt: null,         // set only once someone verifies it
//   source: { kind: "baseline", id: "cards/en/sv10.json", sha256: "…" }
// }
```

- `"unknown"` is normal and **doesn't mean banned**.
- The source's own flag is kept in `reportedStatus`, but it isn't trusted as a ruling.
- For tournament legality, check an official source.
