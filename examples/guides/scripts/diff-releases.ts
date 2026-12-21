// Compare two data releases installed side by side: node diff-releases.ts

import { PokemonTCGClient } from "@johto-ai/tcg-client";
import * as current from "@johto-ai/tcg-data";
import * as previous from "tcg-data-previous";

const open = (data: typeof current) =>
  PokemonTCGClient.createClientAsync({
    allowDraft: true,
    manifestPath: data.manifestPath,
    databasePath: data.databasePath,
  });

async function setIds(tcg: PokemonTCGClient): Promise<Map<string, string>> {
  const sets = new Map<string, string>();
  for await (const set of tcg.sets.iterate())
    sets.set(set.id, `${set.name} (${set.cardCount} cards)`);
  return sets;
}

const [before, after] = await Promise.all([open(previous), open(current)]);
try {
  console.log(`${before.snapshot.dataVersion} → ${after.snapshot.dataVersion}`);
  console.log(
    `cards: ${before.snapshot.counts.cards} → ${after.snapshot.counts.cards}`,
  );

  const [oldSets, newSets] = await Promise.all([setIds(before), setIds(after)]);
  for (const [id, label] of newSets)
    if (!oldSets.has(id)) console.log(`+ ${id} ${label}`);
  for (const [id, label] of oldSets)
    if (!newSets.has(id)) console.log(`- ${id} ${label}`);

  // Same ID in both releases, different record: show which fields changed.
  const card = "sv10-34";
  const [a, b] = await Promise.all([
    before.cards.get(card),
    after.cards.get(card),
  ]);
  const changed = Object.keys(b ?? {}).filter(
    (k) =>
      JSON.stringify(a?.[k as keyof typeof a]) !==
      JSON.stringify(b?.[k as keyof typeof b]),
  );
  console.log(`${card} changed fields: ${changed.join(", ") || "none"}`);
} finally {
  await Promise.all([before.close(), after.close()]);
}
