/**
 * @module pokemon The site's Pokémon theme data: Johto starter themes, sprites and the hero cards.
 *
 * Card art is served by this project's own image host. URLs are content-addressed
 * (sha256), so pinning them here can't go stale; they were taken from the
 * `images.large` fields of data 0.1.0-preview.3.
 */

export type StarterId = "chikorita" | "cyndaquil" | "totodile";

export interface Starter {
  id: StarterId;
  name: string;
  dex: number;
  type: "Grass" | "Fire" | "Water";
}

/** Order is the theme picker's order; the first is the default. */
export const STARTERS: readonly Starter[] = [
  { id: "totodile", name: "Totodile", dex: 158, type: "Water" },
  { id: "chikorita", name: "Chikorita", dex: 152, type: "Grass" },
  { id: "cyndaquil", name: "Cyndaquil", dex: 155, type: "Fire" },
];
export const DEFAULT_STARTER: StarterId = "totodile";

/** PokeAPI's Dream World artwork, as deckvault.gg uses. */
export const sprite = (dex: number): string =>
  `https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/other/dream-world/${dex}.svg`;

const CDN = "https://d2kesyvtrjuwhe.cloudfront.net/assets/sha256/";

/** The starters' final evolutions, fanned in the guide's hero. */
export const HERO_CARDS = [
  {
    id: "me1-10",
    name: "Meganium",
    src: `${CDN}4bcc89c01829297ae38879573891c9a5f5209d0cc16326d79323e21e94f3f0ea.png`,
  },
  {
    id: "sm8-42",
    name: "Typhlosion",
    src: `${CDN}a0237e2e1d92ceeb857bff1252ac08326cf7e051cb68fe8ca3dfcab845eb6a39.png`,
  },
  {
    id: "sv5-41",
    name: "Feraligatr",
    src: `${CDN}4761c19d174ca2700e8811aff9392c69d613b84c254e393832e22b57e682008f.png`,
  },
] as const;

/** Energy-type colours for section pills; keys are the `type:` frontmatter of a section. */
export const TYPES = [
  "colorless",
  "grass",
  "fire",
  "water",
  "lightning",
  "psychic",
  "fighting",
  "darkness",
  "metal",
  "dragon",
] as const;
export type EnergyType = (typeof TYPES)[number];
