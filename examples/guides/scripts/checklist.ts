// Write a set's checklist as CSV: node checklist.ts me2pt5 > checklist.csv
import { PokemonTCGClient } from "@johto-ai/tcg-client";

const setId = process.argv[2] ?? "sv10";
const tcg = await PokemonTCGClient.createClientAsync({ allowDraft: true });
try {
  const set = await tcg.sets.get(setId);
  if (!set)
    throw new Error(`No set ${setId} in data ${tcg.snapshot.dataVersion}`);

  const csv = (v: unknown) => `"${String(v ?? "").replaceAll('"', '""')}"`;
  console.log(["number", "name", "supertype", "rarity", "id"].join(","));
  for await (const card of tcg.cards.iterate({ setId, sort: "number" })) {
    console.log(
      [card.number, card.name, card.supertype, card.rarity, card.id]
        .map(csv)
        .join(","),
    );
  }
  console.error(`${set.name}: ${set.cardCount} cards`);
} finally {
  await tcg.close();
}
