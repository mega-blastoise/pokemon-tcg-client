/** @module decklist_names Name normalisation shared by resolution and validation. */

/** Hand-typed and RK9 lists drop accents ("Poke Pad") and vary apostrophes. */
export function foldName(name: string): string {
  return name
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "")
    .replace(/[’‘`]/g, "'")
    .replace(/\s+/g, " ")
    .trim()
    .toLowerCase();
}

const ENERGY_SYMBOLS: Readonly<Record<string, string>> = {
  R: "Fire",
  W: "Water",
  G: "Grass",
  L: "Lightning",
  P: "Psychic",
  F: "Fighting",
  D: "Darkness",
  M: "Metal",
  Y: "Fairy",
  C: "Colorless",
};
const ENERGY_TYPES = Object.values(ENERGY_SYMBOLS);

/**
 * Canonical basic Energy name for any spelling decklists use:
 * "Basic {P} Energy" (TCG Live), "Basic Psychic Energy", or RK9's
 * "Psychic Energy" with a "Basic" tag. Returns null for anything else.
 */
export function basicEnergyName(
  name: string,
  tags: readonly string[] = [],
): string | null {
  const symbol = /\{([A-Z])\}/.exec(name)?.[1];
  if (symbol) {
    const type = ENERGY_SYMBOLS[symbol];
    return type ? `Basic ${type} Energy` : null;
  }
  const m = /^(?:basic\s+)?([A-Za-z]+)\s+energy$/i.exec(name.trim());
  const isBasic =
    /^basic\s/i.test(name.trim()) || tags.some((t) => /^basic$/i.test(t));
  if (!m?.[1] || !isBasic) return null;
  const word = m[1].toLowerCase();
  const type = ENERGY_TYPES.find((t) => t.toLowerCase() === word);
  return type ? `Basic ${type} Energy` : null;
}

/**
 * Promo abbreviations decklist tools write that differ from the catalog's
 * ptcgoCode ("SVP" vs "PR-SV"). Keys and values are upper-case.
 */
export const SET_CODE_ALIASES: Readonly<Record<string, string>> = {
  SVP: "PR-SV",
  SWSHP: "PR-SW",
  SMP: "PR-SM",
  XYP: "PR-XY",
  BWP: "PR-BLW",
};
