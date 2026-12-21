---
title: FAQ & Troubleshooting
description: Common questions and fixes.
order: 1
---

## My Search Returns Zero Results, but the Card Exists

Check case-sensitive filters. `type`, `subtype`, `rarity`, and `regulationMark` must match exactly: `"Fire"`, not `"fire"`; `"Rare Holo"`, not `"rare holo"`. `supertype` is `"Pokémon"` with an **é**. Only `name` and `text` ignore case and accents.

## "This Snapshot Is a Draft; Pass allowDraft Explicitly"

You are opening a draft: a locally built snapshot, or a `@johto-ai/tcg-data` preview, whose catalog review isn't finished. Pass `allowDraft: true`. Until 1.0, every published data version is a preview.

## `DATA_PACKAGE_MISSING` on Bun or Node

Install `@johto-ai/tcg-data`, or pass `manifestPath` to a snapshot you ship yourself.

## "The Bun Adapter Requires Bun 1.4.3 or Newer"

Run `bun --version`. A version manager may be selecting an older global Bun outside your project.

## Node Prints `ExperimentalWarning: SQLite is an experimental feature`

That is expected on Node 24. It is harmless. Silence it with `node --disable-warning=ExperimentalWarning`, or with `--no-warnings` in tightly controlled environments.

## Browser: `UNSUPPORTED_RUNTIME`

The page is not a secure context, so `crypto.subtle` is missing. Serve over HTTPS, or use `localhost` in development.

## Browser: `FETCH_FAILED` with Status 429 Or 403

GitHub raw content rate-limited the request. Reuse one client per page so files download once. For high traffic, mirror the files on your own origin with a custom `fetch` (see [Using in the Browser](/get-started/browser#custom-fetch)). Hashes still guarantee the bytes.

## Why Are Legalities All `"unknown"`?

Source flags are not verified rulings, so they are kept in `reportedStatus` and `status` stays `unknown`. Use `format: "standard"` for a regulation-mark approximation. See [Standard Format](/cards/standard-format).

## Can I Filter by HP or Damage?

Not yet. Iterate a narrowed query and filter in code; see [Filtering on Anything Else](/cards/search-cards#filtering-on-anything-else).

## Can I Use pokemontcg.io-style Queries Like `name:char* types:fire`?

No. Use structured filters. `text` treats every character literally.

## How Do I Get the Latest Cards?

Upgrade `@johto-ai/tcg-data` when a new release ships, then create a new client. Data never changes under a running client.

## Is It Safe to Cache Image URLs Forever?

Yes, for URLs on the project's own image host (`…cloudfront.net/assets/sha256/…`): they are content-addressed and immutable. A few images still point at upstream hosts (see [Images](/objects/card#images)); don't assume those never change.

## Does Search Block My Server?

On Bun and Node, each query runs synchronously, typically a few ms, while broad text searches take about 20–30 ms. For latency-critical servers, run the client in a worker.

## Is There a REST API?

No hosted API. [Long-Lived Servers](/reference/errors#long-lived-servers) shows a small server you can run yourself.

## How Do I Test My Code Without the Real Catalog?

Point the client at a small fixture snapshot built with `tcg-tools build-snapshot` from a tiny fork of the data, and pass `allowDraft: true`. In the browser, pass a `fetch` that serves fixture files; the client still checks their hashes. For `@johto-ai/decklist`, pass a stub [`Catalog`](/reference/decklist#catalog) to the resolver.
