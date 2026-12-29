/**
 * @module samples Every call the docsite shows with its result.
 *
 * `code` is exactly what the page displays. generate.mjs runs it with `tcg` (an open
 * PokemonTCGClient) and the @johto-ai/decklist exports in scope, then evaluates
 * `result` and stores the value, or the TCGError it threw. `view` only trims what the
 * page shows (long pages, unused fields); it never changes a value.
 *
 * A page embeds one with a line of its own:  :::sample cards-get
 */

/** Keep the first `n` items of an array, then a "// … N more" line. */
export const more = (items, n, map = (x) => x) =>
  items.length > n
    ? [...items.slice(0, n).map(map), { $more: items.length - n }]
    : items.map(map);

/** Pick fields from a record, in the order given. */
export const pick =
  (...fields) =>
  (rec) =>
    rec === null ? null : Object.fromEntries(fields.map((f) => [f, rec[f]]));

/** A Page<T> with its items trimmed. */
const page =
  (n, ...fields) =>
  (p) => ({
    ...p,
    items: more(p.items, n, fields.length ? pick(...fields) : undefined),
  });

const DECK = `Pokémon: 4
3 Ethan's Cyndaquil DRI 32
2 Ethan's Quilava DRI 33
3 Ethan's Typhlosion DRI 34

Trainer: 3
4 Ethan's Adventure DRI 165
4 Ultra Ball MEG 131
4 Rare Candy MEG 125

Energy: 1
8 Basic Fire Energy

Total Cards: 28`;

export const SAMPLES = [
  // Cards
  {
    id: "home",
    code: `const card = await tcg.cards.get("sv10-34");`,
    result: "card",
    view: pick(
      "id",
      "name",
      "supertype",
      "subtypes",
      "hp",
      "types",
      "evolvesFrom",
      "attacks",
      "regulationMark",
    ),
  },
  {
    id: "cards-get",
    code: `const card = await tcg.cards.get("sv10-34");`,
    result: "card",
  },
  {
    id: "cards-get-missing",
    code: `const card = await tcg.cards.get("sv10-999");`,
    result: "card",
  },
  {
    id: "cards-get-invalid",
    code: `const card = await tcg.cards.get("");`,
    result: "card",
  },
  {
    id: "cards-get-many",
    code: `const cards = await tcg.cards.getMany(["me1-3", "sv10-999", "me1-3"]);`,
    result: "cards",
    view: (cards) => cards.map(pick("id", "name")),
  },
  {
    id: "cards-search",
    code: `const page = await tcg.cards.search({ name: "typhlosion" });`,
    result: "page",
    view: page(3, "id", "name", "setId", "hp"),
  },
  {
    id: "cards-search-filters",
    code: `const page = await tcg.cards.search({
  supertype: "Pokémon",
  type: "Fire",
  subtype: "Stage 2",
  format: "standard",
});`,
    result: "page",
    view: page(3, "id", "name", "subtypes", "regulationMark"),
  },
  {
    id: "cards-search-text",
    code: `const page = await tcg.cards.search({ text: "Ethan's Adventure" });`,
    result: "page",
    view: page(4, "id", "name", "supertype"),
  },
  {
    id: "cards-search-empty",
    code: `const page = await tcg.cards.search({ name: "agumon" });`,
    result: "page",
  },
  {
    id: "cards-search-invalid",
    code: `const page = await tcg.cards.search({ limit: 500 });`,
    result: "page",
  },
  {
    id: "cards-standard-ex",
    code: `const page = await tcg.cards.search({
  format: "standard",
  subtype: "ex",
  type: "Water",
  sort: "name",
});`,
    result: "page",
    view: page(4, "id", "name", "hp", "regulationMark"),
  },
  {
    id: "cards-sort-page",
    code: `const page = await tcg.cards.search({
  setId: "sv10",
  sort: "number",
  limit: 3,
  offset: 3,
});`,
    result: "page",
    view: page(3, "id", "number", "name"),
  },
  {
    id: "cards-iterate",
    code: `const names = [];
for await (const card of tcg.cards.iterate({ setId: "sv10", subtype: "Supporter" })) {
  names.push(\`\${card.id} \${card.name}\`);
}`,
    result: "names",
    view: (names) => more(names, 6),
  },
  {
    id: "cards-hp",
    code: `const big = new Set();
for await (const card of tcg.cards.iterate({ format: "standard", supertype: "Pokémon" })) {
  if ((card.hp ?? 0) >= 350) big.add(\`\${card.name} (\${card.hp})\`);
}`,
    result: "[...big]",
    view: (names) => more(names, 6),
  },
  {
    id: "cards-filter-values",
    code: `const subtypes = new Set();
for await (const card of tcg.cards.iterate({ format: "standard" })) {
  for (const subtype of card.subtypes) subtypes.add(subtype);
}`,
    result: "[...subtypes].sort()",
  },

  // Sets
  {
    id: "sets-get",
    code: `const set = await tcg.sets.get("sv10");`,
    result: "set",
  },
  {
    id: "sets-list",
    code: `const page = await tcg.sets.list({ series: "Mega Evolution" });`,
    result: "page",
    view: page(4, "id", "name", "ptcgoCode", "releaseDate", "cardCount"),
  },
  {
    id: "sets-list-name",
    code: `const page = await tcg.sets.list({ name: "destined" });`,
    result: "page",
    view: page(3, "id", "name", "series"),
  },
  {
    id: "sets-iterate",
    code: `const series = {};
for await (const set of tcg.sets.iterate()) {
  series[set.series] = (series[set.series] ?? 0) + 1;
}`,
    result: "series",
  },
  {
    id: "sets-checklist",
    code: `const checklist = [];
for await (const card of tcg.cards.iterate({ setId: "me2pt5", sort: "number" })) {
  checklist.push(\`\${card.number.padStart(3, "0")} \${card.name}\`);
}`,
    result: "checklist",
    view: (lines) => more(lines, 6),
  },

  // Snapshot
  {
    id: "snapshot",
    code: `const snapshot = tcg.snapshot;`,
    result: "snapshot",
    view: (s) => ({
      ...pick(
        "schemaVersion",
        "dataVersion",
        "source",
        "counts",
        "inventoryHash",
        "releaseReady",
      )(s),
      issues: more(s.issues, 1),
    }),
  },

  // Decklists
  {
    id: "deck-parse",
    code: `const deck = parseDecklist(text);`,
    input: DECK,
    result: "deck",
    view: (d) => ({ ...d, lines: more(d.lines, 2) }),
  },
  {
    id: "deck-resolve",
    code: `const resolver = new DecklistResolver(tcg);
const resolved = await resolver.resolve(parseDecklist(text).lines);`,
    input: DECK,
    result: "resolved",
    view: (lines) =>
      lines.map((l) => ({
        quantity: l.quantity,
        name: l.name,
        cardId: l.cardId,
        legalPrintings: more(l.legalPrintings, 2),
        problem: l.problem,
      })),
  },
  {
    id: "deck-validate",
    code: `const resolver = new DecklistResolver(tcg);
const resolved = await resolver.resolve(parseDecklist(text).lines);
const result = validateDeck(resolved);`,
    input: DECK,
    result: "result",
  },
];
