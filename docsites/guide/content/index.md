---
title: Pokémon Card Data for TypeScript
eyebrow: Pokémon TCG Client
navTitle: Introduction
label: Guide
description: Every English Pokémon TCG card, typed, from Bun, Node.js or the browser. The data is a versioned npm package that you install and query locally, so there's no API to call and it changes only when you upgrade.
layout: home
heroCard: sv10-34
heroSample: home
install: npm install @johto-ai/tcg-client @johto-ai/tcg-data
primary: Quickstart|/get-started/quickstart/
secondary: Search cards|/cards/search-cards/
---

> [!WARNING]
> These are preview releases. The preview data is marked as a draft because the set-by-set review isn't finished, so the client refuses it unless you pass `allowDraft: true`. Every example on this site passes it. [Installation](/get-started/installation#previews) has the details.

## No API to Call

Hosted card APIs, and the SDKs built on them, send every lookup over the network to someone else's server. This client ships the data instead: `@johto-ai/tcg-data` is a versioned SQLite file you install with npm, and the client queries it in your own process.

| | A hosted card API | This client |
| --- | --- | --- |
| A card lookup | An HTTPS request | A local SQLite query, well under a millisecond |
| Which data you get | Whatever the server has today | The exact release in your lockfile |
| When the data changes | When the provider updates it | When you install a new version |
| Offline and in CI | Needs the network | Works the same |
| Rate limits and outages | Theirs become yours | None |

Every release is built from one commit of the card dataset, with a SHA-256 hash for every file, so the same query returns the same cards on every machine until you choose to upgrade. To see what an upgrade changes, [compare two releases](/guides/compare-releases) side by side.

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

## Guides

:::cards
- [Build a Card API with Bun](/guides/bun-server) — `Bun.serve` over the local catalog. #155
- [Build a React App with a Bun Backend](/guides/react-app) — One server for the page and the API. #158
- [Call the Catalog from Rust](/guides/rust-server) — A compiled Bun binary behind axum. #152
- [Build a Deck Manager CLI](/guides/deck-manager) — Import, check and store decklists. #157
:::

## How It Works

Bun, Node.js and the browser share one implementation of filtering, sorting and paging, so the same query on the same data version returns the same cards in the same order everywhere.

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
