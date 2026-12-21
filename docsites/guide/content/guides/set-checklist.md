---
title: Export a Set Checklist to CSV
description: Write every card in a set, in collector-number order, to a CSV file with one Node.js script.
order: 5
---

Node.js 24 runs TypeScript files directly, so this needs no build step:

```sh
npm install @johto-ai/tcg-client @johto-ai/tcg-data
```

:::file examples/guides/scripts/checklist.ts

```sh
node --disable-warning=ExperimentalWarning checklist.ts me2pt5 > checklist.csv
```

The first lines of `checklist.csv`, and the summary on stderr:

```text
number,name,supertype,rarity,id
"1","Erika's Oddish","Pokémon","Common","me2pt5-1"
"2","Erika's Gloom","Pokémon","Uncommon","me2pt5-2"
"3","Erika's Vileplume ex","Pokémon","Double Rare","me2pt5-3"
"4","Erika's Bellsprout","Pokémon","Common","me2pt5-4"
Ascended Heroes: 295 cards
```

- `sort: "number"` orders collector numbers naturally, so `2` comes before `10` and `182a` after `182`.
- `rarity` can be `null`; the `csv` helper writes it as an empty field.
- The `--disable-warning` flag hides Node's notice that `node:sqlite` is experimental.

For more on running scripts on a server, see [Scripts on a Server](/get-started/scripts).
