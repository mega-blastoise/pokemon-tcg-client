/**
 * @module generate Run every sample in samples.mjs against the published packages and
 * write the real results to docsites/site/src/samples.json, which the docsite renders.
 *
 *   cd docsites/samples && npm ci && npm run generate
 *
 * Decks in decks/<id>.txt (Pokémon TCG Live format) are resolved the same way and
 * rendered by `:::deck <id>`. A line without a set code shows its first regular
 * printing, since the list doesn't say which printing is played.
 *
 * Run it after bumping a package version here. The docs workflow runs it too and
 * fails if the committed file differs, so a page can't show output the data no
 * longer returns.
 */
import { readdirSync, readFileSync, writeFileSync } from "node:fs";
import * as decklist from "@johto-ai/decklist";
import { PokemonTCGClient, TCGError } from "@johto-ai/tcg-client";
import { SAMPLES } from "./samples.mjs";

const OUT = new URL("../site/src/samples.json", import.meta.url);
const AsyncFunction = (async () => {}).constructor;

const versionOf = (pkg) =>
  JSON.parse(
    readFileSync(
      new URL(`node_modules/${pkg}/package.json`, import.meta.url),
      "utf8",
    ),
  ).version;

/** JSON with 2-space indent, where { $more: n } becomes a "// … n more" line. */
export function render(value) {
  return JSON.stringify(
    value,
    (_k, v) =>
      v && typeof v === "object" && typeof v.$more === "number"
        ? `\u0000${v.$more}`
        : v,
    2,
  ).replace(/"\\u0000(\d+)"/g, (_m, n) => `// … ${n} more`);
}

async function run(tcg, sample) {
  const fn = new AsyncFunction(
    "tcg",
    "text",
    ...Object.keys(decklist),
    `${sample.code}\nreturn (${sample.result});`,
  );
  try {
    const value = await fn(tcg, sample.input, ...Object.values(decklist));
    return {
      kind: "returns",
      output: render(sample.view ? sample.view(value) : value),
    };
  } catch (error) {
    if (!(error instanceof TCGError)) throw error;
    return {
      kind: "throws",
      output: render({
        name: error.name,
        code: error.code,
        message: error.message,
      }),
    };
  }
}

async function facts(tcg) {
  const standard = await tcg.cards.search({ format: "standard", limit: 1 });
  const series = new Set();
  let newest = null;
  for await (const set of tcg.sets.iterate()) {
    series.add(set.series);
    if (!newest || set.releaseDate > newest.releaseDate) newest = set;
  }
  return {
    cards: tcg.snapshot.counts.cards,
    sets: tcg.snapshot.counts.sets,
    series: series.size,
    standardCards: standard.total,
    newestSet: { id: newest.id, name: newest.name, date: newest.releaseDate },
    commit: tcg.snapshot.source.commit,
  };
}

const DECKS = new URL("decks/", import.meta.url);
const SECTIONS = ["Pokémon", "Trainer", "Energy"];
const REGULAR = new Set(["Common", "Uncommon", "Rare", "ACE SPEC Rare"]);

/** The printing to show for a line: its exact card, or the first regular legal printing. */
async function shown(tcg, line) {
  if (line.cardId) return tcg.cards.get(line.cardId);
  const printings = await tcg.cards.getMany(
    line.legalPrintings.map((p) => (typeof p === "string" ? p : p.id)),
  );
  const pick =
    printings.find((c) => c && REGULAR.has(c.rarity)) ??
    printings.find(Boolean);
  if (!pick) throw new Error(`deck line "${line.name}" has no legal printing`);
  return pick;
}

/** Resolve one deck file into sections of cards, failing on anything unresolved or invalid. */
async function deck(tcg, file) {
  const text = readFileSync(new URL(file, DECKS), "utf8");
  const parsed = decklist.parseDecklist(text);
  if (parsed.unparsed.length)
    throw new Error(
      `${file}: unreadable lines ${JSON.stringify(parsed.unparsed)}`,
    );
  const resolved = await new decklist.DecklistResolver(tcg).resolve(
    parsed.lines,
  );
  const check = decklist.validateDeck(resolved);
  if (!check.valid) throw new Error(`${file}: ${JSON.stringify(check.errors)}`);
  const sections = SECTIONS.map((title) => ({ title, count: 0, cards: [] }));
  for (const line of resolved) {
    const card = await shown(tcg, line);
    const section = sections.find((s) => s.title === card.supertype);
    if (!section)
      throw new Error(`${file}: unknown supertype ${card.supertype}`);
    const set = await tcg.sets.get(card.setId);
    section.count += line.quantity;
    section.cards.push({
      quantity: line.quantity,
      name: card.name,
      id: card.id,
      set: set.name,
      code: set.ptcgoCode ?? null,
      number: card.number,
      image: card.images.small,
    });
  }
  return { total: check.total, text: text.trim(), sections };
}

const tcg = await PokemonTCGClient.createClientAsync({ allowDraft: true });
try {
  const ids = new Set();
  const samples = {};
  for (const sample of SAMPLES) {
    if (ids.has(sample.id)) throw new Error(`duplicate sample ${sample.id}`);
    ids.add(sample.id);
    samples[sample.id] = {
      code: sample.code,
      ...(sample.input ? { input: sample.input } : {}),
      ...(await run(tcg, sample)),
    };
  }
  const out = {
    versions: {
      "@johto-ai/tcg-client": versionOf("@johto-ai/tcg-client"),
      "@johto-ai/tcg-data": versionOf("@johto-ai/tcg-data"),
      "@johto-ai/decklist": versionOf("@johto-ai/decklist"),
    },
    facts: await facts(tcg),
    samples,
    decks: {},
  };
  for (const file of readdirSync(DECKS)
    .filter((f) => f.endsWith(".txt"))
    .sort())
    out.decks[file.slice(0, -4)] = await deck(tcg, file);
  writeFileSync(OUT, `${JSON.stringify(out, null, 2)}\n`);
  console.log(
    `✓ ${ids.size} samples, ${Object.keys(out.decks).length} decks → ${OUT.pathname}`,
  );
} finally {
  await tcg.close();
}
