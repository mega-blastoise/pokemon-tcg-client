---
title: Compare Two Data Releases
description: Install two versions of the data side by side with an npm alias, open a client on each, and diff them.
order: 6
---

Each `@johto-ai/tcg-data` release is a fixed file. You can install two at once and compare them before you upgrade. An npm alias gives the older one its own name:

```sh
npm install @johto-ai/tcg-client @johto-ai/tcg-data \
  tcg-data-previous@npm:@johto-ai/tcg-data@0.1.0-preview.2
```

:::file examples/guides/scripts/diff-releases.ts

```sh
node --disable-warning=ExperimentalWarning diff-releases.ts
```

```text
0.1.0-preview.2 → 0.1.0-preview.3
cards: 20635 → 20776
+ me6 Delta Reign (141 cards)
sv10-34 changed fields: none
```

Each client is pinned to the files it was given, so both can stay open in the same process. Use the same approach to check that an upgrade doesn't change cards your app has stored, before you switch.
