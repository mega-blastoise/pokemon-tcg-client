---
title: Build a React App with a Bun Backend
description: A card search page in React, served by the same Bun process that runs the queries against the local catalog.
order: 2
---

Bun can serve an HTML file as a route and bundle the React it imports, so one `server.ts` serves both the page and a small JSON API. The catalog stays on the server; the browser only calls your own endpoint.

```sh
bun add @johto-ai/tcg-client @johto-ai/tcg-data react react-dom
bun add -d @types/react @types/react-dom
```

## The Server

:::file examples/guides/react-app/server.ts

## The Page

:::file examples/guides/react-app/index.html

:::file examples/guides/react-app/app.tsx

The app imports only the `Card` and `Page` **types** from the client, so no client code reaches the browser bundle. Each keystroke cancels the previous request with an `AbortController`.

:::file examples/guides/react-app/app.css

## Run It

```sh
bun --hot server.ts                       # development, with hot reload
NODE_ENV=production bun server.ts         # production
```

Open `http://localhost:3000/?q=typhlosion`. Searching "typhlosion" returns 27 cards in data {{dataVersion}}.

> [!NOTE]
> The client can also run in the browser by itself, reading hash-checked JSON straight from the data repository. That path doesn't work with the preview data yet; see [Using in the Browser](/get-started/browser).
