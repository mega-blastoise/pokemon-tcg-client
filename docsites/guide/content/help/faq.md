---
title: FAQ & Troubleshooting
description: Common questions and fixes.
order: 1
---

## My search returns zero results, but the card exists

Check case-sensitive filters. `type`, `subtype`, `rarity`, and `regulationMark` must match exactly: `"Fire"`, not `"fire"`; `"Rare Holo"`, not `"rare holo"`. `supertype` is `"Pokémon"` with an **é**. Only `name` and `text` ignore case and accents.

## "This snapshot is a draft; pass allowDraft explicitly"

You are opening a draft: a locally built snapshot, or a `@johto-ai/tcg-data` preview, whose catalog review isn't finished. Pass `allowDraft: true`. Until 1.0, every published data version is a preview.

## `DATA_PACKAGE_MISSING` on Bun or Node

Install `@johto-ai/tcg-data`, or pass `manifestPath` to a snapshot you ship yourself.

## "The Bun adapter requires Bun 1.4.3 or newer"

Run `bun --version`. A version manager may be selecting an older global Bun outside your project.

## Node prints `ExperimentalWarning: SQLite is an experimental feature`

That is expected on Node 24. It is harmless. Silence it with `node --disable-warning=ExperimentalWarning`, or with `--no-warnings` in tightly controlled environments.

## Browser: `UNSUPPORTED_RUNTIME`

The page is not a secure context, so `crypto.subtle` is missing. Serve over HTTPS, or use `localhost` in development.

## Browser: `FETCH_FAILED` with status 429 or 403

GitHub raw content rate-limited the request. Reuse one client per page so files download once. For high traffic, mirror the files on your own origin with a custom `fetch` (see [Using in the Browser](/guides/browser#custom-fetch)). Hashes still guarantee the bytes.

## Why are legalities all `"unknown"`?

Source flags are not verified rulings, so they are kept in `reportedStatus` and `status` stays `unknown`. Use `format: "standard"` for a regulation-mark approximation. See [Data Caveats](/guides/data-caveats).

## Can I filter by HP or damage?

Not yet. Iterate a narrowed query and filter in code; see [Recipes](/guides/recipes#filter-by-hp-or-attack-damage-client-side).

## Can I use pokemontcg.io-style queries like `name:char* types:fire`?

No. Use structured filters. `text` treats every character literally.

## How do I get the latest cards?

Upgrade `@johto-ai/tcg-data` when a new release ships, then create a new client. Data never changes under a running client.

## Is it safe to cache image URLs forever?

Yes, for URLs on the project's own image host (`…cloudfront.net/assets/sha256/…`): they are content-addressed and immutable. A few images still point at upstream hosts (see [Images](/guides/data-caveats#images)); don't assume those never change.

## Does search block my server?

On Bun and Node, each query runs synchronously, typically a few ms, while broad text searches take about 20–30 ms. For latency-critical servers, run the client in a worker.

## Is there a REST API?

No hosted API. The [Recipes](/guides/recipes#share-one-client-in-a-server) page shows a small server you can run yourself.
