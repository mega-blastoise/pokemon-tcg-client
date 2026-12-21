---
title: Pokémon Card Data for TypeScript
eyebrow: Pokémon TCG Client
navTitle: Introduction
label: Guide
description: Every English Pokémon TCG card, typed, from Bun, Node.js or the browser. On a server the data is an npm package you install, so there's no API key and it only changes when you upgrade.
layout: home
heroCard: sv10-34
heroSample: home
install: npm install @johto-ai/tcg-client @johto-ai/tcg-data
primary: Quickstart|/get-started/quickstart/
secondary: Search cards|/cards/search-cards/
---

> [!WARNING]
> These are preview releases. The preview data is marked as a draft because the set-by-set review isn't finished, so the client refuses it unless you pass `allowDraft: true`. Every example on this site passes it. [Installation](/get-started/installation#previews) has the details.

## What's in the Data

- **{{cards}} cards in {{sets}} sets**, from Base Set through {{newestSet}}, across {{series}} series.
- **Full game text:** attacks with cost and damage, abilities, rules, weakness, resistance, retreat cost, regulation mark.
- **{{standardCards}} cards in Standard**, by regulation mark.
- **Images** for cards and sets, on content-addressed hosting you can cache forever.
- **Decklists:** parse TCG Live and RK9 lists, resolve printings, and check deck construction.

Every result on this site comes from running the call against data {{dataVersion}} when the site was built.

## Start Here

:::cards
- [Get a Card](/cards/get-a-card) — `cards.get("sv10-34")` #155
- [Search Cards](/cards/search-cards) — Name, type, subtype, rarity, rules text. #152
- [Standard Format](/cards/standard-format) — `format: "standard"` #158
- [Sort, Page and Iterate](/cards/sort-and-paginate) — `limit`, `offset`, `cards.iterate()` #175
- [Get a Set](/sets/get-a-set) — `sets.get("sv10")` #164
- [List Sets](/sets/list-sets) — By name or series. #196
- [Parse a Decklist](/decklists/parse) — TCG Live and RK9 text. #157
- [Check Deck Construction](/decklists/validate) — 60 cards, 4 copies, 1 ACE SPEC. #154
:::

## How It Works

Each data release is built from one commit of the card dataset, and its manifest records a SHA-256 hash for every file. Bun, Node.js and the browser share one implementation of filtering, sorting and paging, so the same query on the same data version returns the same cards in the same order everywhere.

| Runtime | Reads from | Install |
| --- | --- | --- |
| **Bun** ≥ 1.4.3 | `bun:sqlite`, read-only | `@johto-ai/tcg-client` and `@johto-ai/tcg-data` |
| **Node.js** ≥ 24.6 | `node:sqlite`, read-only | `@johto-ai/tcg-client` and `@johto-ai/tcg-data` |
| **Browsers** | JSON pinned to a Git commit, fetched as needed and hash-checked | `@johto-ai/tcg-client` and a snapshot descriptor |

## What It Doesn't Do

- **No prices.** Cards carry marketplace IDs and links; use those to look prices up.
- **No legality engine.** `format: "standard"` filters by regulation mark (see [Standard Format](/cards/standard-format)).
- **No live updates.** The catalog changes only when you install a newer `@johto-ai/tcg-data`.
- **Not the pokemontcg.io SDK.** Text search matches literal words, not Lucene queries.

Built by [Nick Galante](/about/), a Play! Pokémon judge and organizer.
