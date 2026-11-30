/**
 * Catalog integration tests. They need a built snapshot:
 *   DECKLIST_TEST_MANIFEST=/path/to/manifest.json bun test packages/decklist
 * and are skipped otherwise.
 */
import { afterAll, beforeAll, describe, expect, test } from "bun:test";
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { PokemonTCGClient } from "@johto-ai/tcg-client";
import { DecklistResolver, parseDecklist, validateDeck } from "../src/index";

const manifest = process.env.DECKLIST_TEST_MANIFEST;
const FIXTURES = join(import.meta.dir, "fixtures");

describe.skipIf(!manifest)("DecklistResolver (catalog)", () => {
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

  test("TCG Live fixtures round-trip to their source card ids", async () => {
    for (const f of readdirSync(join(FIXTURES, "ptcgl")).filter((f) =>
      f.endsWith(".txt"),
    )) {
      const expected = JSON.parse(
        readFileSync(
          join(FIXTURES, "ptcgl", f.replace(".txt", ".expected.json")),
          "utf8",
        ),
      ).cards as { id: string; quantity: number; name: string }[];
      const resolved = await resolver.resolve(
        parseDecklist(readFileSync(join(FIXTURES, "ptcgl", f), "utf8")).lines,
      );
      const key = (id: string | null, name: string | null) =>
        name && /^Basic \w+ Energy$/.test(name)
          ? `energy:${name}`
          : (id ?? "?");
      const got = new Map<string, number>();
      for (const l of resolved)
        got.set(
          key(l.cardId, l.resolvedName),
          (got.get(key(l.cardId, l.resolvedName)) ?? 0) + l.quantity,
        );
      const want = new Map<string, number>();
      for (const e of expected)
        want.set(
          key(e.id, e.name),
          (want.get(key(e.id, e.name)) ?? 0) + e.quantity,
        );
      expect(Object.fromEntries(got)).toEqual(Object.fromEntries(want));
    }
  });

  test("accent-free RK9 names resolve (Poke Pad → Poké Pad)", async () => {
    const [line] = await resolver.resolve(
      parseDecklist("Pokemon (0)\nTrainer (2)\n2 Poke Pad").lines,
    );
    expect(line?.resolvedName).toBe("Poké Pad");
    expect(line?.legalPrintings.length).toBeGreaterThan(0);
  });

  test("a printing missing from the catalog falls back to the name as a warning", async () => {
    const [line] = await resolver.resolve(
      parseDecklist("Pokemon (1)\n1 Team Rocket's Mewtwo ex SVP-999 : I").lines,
    );
    expect(line?.cardId).toBeNull();
    expect(line?.problemIsWarning).toBe(true);
    expect(line?.printings.length).toBeGreaterThan(0);
  });

  test("a pre-rotation list fails on G-only trainers", async () => {
    const resolved = await resolver.resolve(
      parseDecklist(
        readFileSync(join(FIXTURES, "rk9/Dragapult-Dusknoir-Deck.txt"), "utf8"),
      ).lines,
    );
    const { valid, errors } = validateDeck(resolved);
    expect(valid).toBe(false);
    expect(
      errors.some(
        (e) => e.includes("Arven") && e.includes("no Standard-legal"),
      ),
    ).toBe(true);
  });

  test("current RK9 lists validate and produce small galleries", async () => {
    const resolved = await resolver.resolve(
      parseDecklist(readFileSync(join(FIXTURES, "rk9/Mega-Kang.txt"), "utf8"))
        .lines,
    );
    expect(validateDeck(resolved).valid).toBe(true);
    const gallery = DecklistResolver.gallery(resolved);
    expect(gallery.length).toBeGreaterThan(30);
    expect(gallery.length).toBeLessThan(200);
  });
});
