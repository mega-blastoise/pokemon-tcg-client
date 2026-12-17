import { describe, expect, test } from "bun:test";
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import {
  basicEnergyName,
  extractRk9Column,
  foldName,
  parseDecklist,
  parsePtcgl,
  parsePtcglLine,
  parseRk9,
} from "../src/index";

const FIXTURES = join(import.meta.dir, "fixtures");
const read = (p: string) => readFileSync(join(FIXTURES, p), "utf8");

describe("parsePtcgl", () => {
  test("parses sections, set codes and promo-style numbers", () => {
    const lines = parsePtcgl(
      "Pokémon: 2\n4 N's Zorua JTG 97\n1 Mewtwo ex PR-SV 205\n\nTrainer: 1\n4 Ultra Ball MEG 131\n\nEnergy: 1\n8 Basic {D} Energy SVE 7\n\nTotal Cards: 17\n",
    );
    expect(
      lines.map((l) => [l.quantity, l.name, l.setCode, l.number, l.section]),
    ).toEqual([
      [4, "N's Zorua", "JTG", "97", "pokemon"],
      [1, "Mewtwo ex", "PR-SV", "205", "pokemon"],
      [4, "Ultra Ball", "MEG", "131", "trainer"],
      [8, "Basic {D} Energy", "SVE", "7", "energy"],
    ]);
  });

  test("keeps set codes that start with a digit (30C) and names with digits", () => {
    const lines = parsePtcgl(
      "Pokémon: 2\n1 Charizard 30C 4\n1 Mew ex 30C 66\n\nTrainer: 1\n2 Pokégear 3.0 BLK 84\n",
    );
    expect(lines.map((l) => [l.name, l.setCode, l.number])).toEqual([
      ["Charizard", "30C", "4"],
      ["Mew ex", "30C", "66"],
      ["Pokégear 3.0", "BLK", "84"],
    ]);
  });

  test("keeps name-only lines and reports, never drops, what it cannot read", () => {
    const parsed = parseDecklist(
      "Trainer: 2\n4 Ultra Ball\nnot a card line\n2 Boss's Orders PAL 172\n\nTotal Cards: 6",
    );
    expect(parsed.lines.map((l) => [l.name, l.setCode, l.section])).toEqual([
      ["Ultra Ball", null, "trainer"],
      ["Boss's Orders", "PAL", "trainer"],
    ]);
    expect(parsed.unparsed).toEqual([{ line: 3, raw: "not a card line" }]);
  });

  test("parsePtcglLine reads one line and rejects headers", () => {
    expect(parsePtcglLine("1 Mew ex 30C 66", "pokemon")).toMatchObject({
      quantity: 1,
      name: "Mew ex",
      setCode: "30C",
      number: "66",
      section: "pokemon",
    });
    expect(parsePtcglLine("4 Rare Candy")?.setCode).toBeNull();
    expect(parsePtcglLine("Pokémon: 13")).toBeNull();
    expect(parsePtcglLine("Total Cards: 60")).toBeNull();
    expect(parsePtcglLine("Mew ex 30C 66")).toBeNull();
  });

  test("every generated fixture totals what its header says", () => {
    for (const f of readdirSync(join(FIXTURES, "ptcgl")).filter((f) =>
      f.endsWith(".txt"),
    )) {
      const text = read(`ptcgl/${f}`);
      const declared = Number(/Total Cards:\s*(\d+)/.exec(text)?.[1]);
      expect(parsePtcgl(text).reduce((n, l) => n + l.quantity, 0)).toBe(
        declared,
      );
    }
  });
});

describe("RK9", () => {
  test("cuts the personal-details column away", () => {
    const layout = [
      "                              Pokemon (1)",
      "Player Name:                  1 Munkidori TWM-95 : H",
      "Jane Doe                      Trainer (1)",
      "Player ID:                    4 Ultra Ball",
      "1234567                       Energy (1)",
      "Birthdate (MM/DD/YY):         1 Legacy Energy - Special - ACESPEC",
      "01/02/03",
      "                        RK9 Support Center | Privacy Notice",
    ].join("\n");
    const column = extractRk9Column(layout);
    expect(column).not.toContain("Jane");
    expect(column).not.toContain("1234567");
    expect(column).not.toContain("01/02/03");
    const lines = parseRk9(column);
    expect(
      lines.map((l) => [l.name, l.setCode, l.number, l.regulationMark, l.tags]),
    ).toEqual([
      ["Munkidori", "TWM", "95", "H", []],
      ["Ultra Ball", null, null, null, []],
      ["Legacy Energy", null, null, null, ["Special", "ACESPEC"]],
    ]);
  });

  test("every real RK9 fixture parses to 60 cards with nothing unread", () => {
    for (const f of readdirSync(join(FIXTURES, "rk9"))) {
      const parsed = parseDecklist(read(`rk9/${f}`));
      expect(parsed.format).toBe("rk9");
      expect(parsed.unparsed).toEqual([]);
      expect(parsed.lines.reduce((n, l) => n + l.quantity, 0)).toBe(60);
    }
  });
});

describe("names", () => {
  test("foldName removes accents and normalises apostrophes", () => {
    expect(foldName("Poké Pad")).toBe(foldName("Poke Pad"));
    expect(foldName("Boss’s Orders")).toBe("boss's orders");
  });

  test("basicEnergyName accepts every decklist spelling", () => {
    expect(basicEnergyName("Basic {P} Energy")).toBe("Basic Psychic Energy");
    expect(basicEnergyName("Basic Darkness Energy")).toBe(
      "Basic Darkness Energy",
    );
    expect(basicEnergyName("Psychic Energy", ["Basic"])).toBe(
      "Basic Psychic Energy",
    );
    expect(basicEnergyName("Mist Energy", ["Special"])).toBeNull();
    expect(basicEnergyName("Psychic Energy")).toBeNull();
  });
});
