/**
 * Runs the shared resolution contract (conformance/cases.json) against this
 * package. deckvault's Rust import_decklist runs a vendored copy of the same
 * file, so the two resolvers cannot drift apart. Needs a built snapshot:
 *   DECKLIST_TEST_MANIFEST=/path/to/manifest.json bun test packages/decklist
 */
import { afterAll, beforeAll, describe, expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { PokemonTCGClient } from "@johto-ai/tcg-client";
import { DecklistResolver, foldName, parseDecklist } from "../src/index";

interface Case {
  readonly id: string;
  readonly list: string;
  readonly cardId: string | null;
  readonly name: string;
}

const { cases } = JSON.parse(
  readFileSync(join(import.meta.dir, "../conformance/cases.json"), "utf8"),
) as { cases: Case[] };
const manifest = process.env.DECKLIST_TEST_MANIFEST;

describe.skipIf(!manifest)("conformance/cases.json", () => {
  let tcg: Awaited<ReturnType<typeof PokemonTCGClient.createClientAsync>>;
  let resolver: DecklistResolver;

  beforeAll(async () => {
    tcg = await PokemonTCGClient.createClientAsync({
      manifestPath: manifest as string,
      allowDraft: true,
    });
    resolver = new DecklistResolver(tcg);
  });
  afterAll(async () => {
    await tcg?.close();
  });

  test.each(cases.map((c) => [c.id, c] as const))("%s", async (_, c) => {
    const { lines } = parseDecklist(c.list);
    expect(lines).toHaveLength(1);
    const [got] = await resolver.resolve(lines);
    expect({
      cardId: c.cardId === "*" ? "*" : (got?.cardId ?? null),
      name: foldName(got?.resolvedName ?? ""),
    }).toEqual({ cardId: c.cardId, name: foldName(c.name) });
  });
});
