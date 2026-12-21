---
title: Get a Set
description: Fetch one expansion by its set ID with sets.get.
order: 1
---

:::sample sets-get

`sets.get(id, options?)` returns a [`CardSet`](/objects/set), or `null` for an unknown ID. IDs follow the same rules as [card IDs](/cards/get-a-card#invalid-ids).

## Which Count to Use

| Field | Meaning |
| --- | --- |
| `cardCount` | How many cards this snapshot has for the set. **Use this one.** |
| `printedTotal` | The number printed on the cards ("/182"). Leaves out secret rares |
| `reportedTotal` | The source's reported total. It can disagree with the real count |

`completeness.kind` is `"fixed"` for normal expansions and `"rolling"` for promo series, which are complete as of `completeness.cutoff`. `completeness.reviewed` says whether the card list has been checked against an official checklist.

## A Set's Cards

A set record is metadata only. To get its cards, search or iterate by `setId`, sorted by collector number:

:::sample sets-checklist

## Images

`images.symbol` and `images.logo` are URLs or `null`. See [Card images](/objects/card#images) for how they're hosted and cached.
