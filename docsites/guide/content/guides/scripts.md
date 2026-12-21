---
title: Scripts on a Server
description: Run small Node.js or Bun scripts against the catalog on a Linux box or over SSH, with no build step.
order: 9
---

This page is the shortest route from an empty directory on a remote machine to a working script. It was written against a fresh install on Node.js 24 with the packages from npm.

## Set up a project

```sh
mkdir tcg-scripts && cd tcg-scripts
npm init -y
npm pkg set type=module
npm install @johto-ai/tcg-client@preview @johto-ai/tcg-data@preview
```

- **Use the `@preview` tag.** Until 1.0, npm's `latest` tag still points at `0.1.0-preview.1`, which has older data. Check what you got with `npm ls @johto-ai/tcg-data`.
- **`type=module` is required.** The packages are ESM-only.
- **The data package is about 88 MB unpacked.** Install it once per project, or share one copy by passing `databasePath` (see [Choosing a Snapshot](/guides/snapshots)).

## Write a script in TypeScript

Node.js 24 runs TypeScript files directly, as long as they use only erasable syntax (types, not enums). Bun runs them too.

```ts
// lopunny.ts
import { type Card, PokemonTCGClient } from "@johto-ai/tcg-client";

const tcg = await PokemonTCGClient.createClientAsync({ allowDraft: true });
try {
  const cards: Card[] = [];
  for await (const card of tcg.cards.iterate({ name: "Lopunny" })) cards.push(card);
  for (const c of cards) console.log(c.id.padEnd(12), c.name, c.regulationMark ?? "");
} finally {
  await tcg.close();
}
```

:::tabs
@tab Node.js
```sh
node --disable-warning=ExperimentalWarning lopunny.ts
```

`node:sqlite` is still experimental in Node.js 24, and the flag silences its one-line warning. You can also put it in `NODE_OPTIONS`.
@tab Bun
```sh
bun lopunny.ts
```

Bun needs version 1.4.3 or later; older versions throw `UNSUPPORTED_RUNTIME`.
:::

## Things that trip people up

| Symptom | Cause and fix |
| --- | --- |
| `CONFIGURATION: This snapshot is a draft` | Preview data isn't release-ready. Pass `{ allowDraft: true }` to `createClientAsync`. |
| `SyntaxError: Cannot use import statement outside a module` | Add `"type": "module"` to `package.json`, or name the file `.mjs` / `.mts`. |
| Newer sets are missing | You installed `latest`. Reinstall with `@preview`. |
| The script never exits | Call `await tcg.close()`, ideally in `finally` as above. |
| `ExperimentalWarning: SQLite is an experimental feature` | Expected on Node.js 24; see the flag above. |

## Print which data you're on

Log this at the start of long-running jobs so the output says which catalog produced it:

```ts
console.log(tcg.snapshot.dataVersion, tcg.snapshot.source.commit);
```

## Working with decklists

Add `@johto-ai/decklist@preview` to parse TCG Live exports and check them against Standard construction rules. See [Decklists](/guides/decklists) and the [decklist reference](/reference/decklist).
