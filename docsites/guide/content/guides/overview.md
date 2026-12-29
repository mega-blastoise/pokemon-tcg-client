---
title: All Guides
navTitle: All Guides
description: Small, complete projects that use the client. Each one was run against data {{dataVersion}} before it was written up.
order: 0
---

Every guide has a project in [`examples/guides`](https://github.com/mega-blastoise/pokemon-tcg-client/tree/main/examples/guides) that installs the published packages from npm. The code on each page is read from those files.

## Apps

:::cards
- [Build a Card API with Bun](/guides/bun-server) — `Bun.serve` routes over the local catalog, no database to run. #155
- [Build a React App with a Bun Backend](/guides/react-app) — One server for the page and the API. #158
- [Call the Catalog from Rust](/guides/rust-server) — Compile a Bun bytecode binary and drive it from an axum server. #152
- [Build a Deck Manager CLI](/guides/deck-manager) — Import TCG Live lists, resolve and check them, store them in SQLite. #157
:::

## Scripts

:::cards
- [Export a Set Checklist to CSV](/guides/set-checklist) — One Node.js file, no build step. #172
- [Compare Two Data Releases](/guides/compare-releases) — Install two versions side by side and diff them. #175
:::
