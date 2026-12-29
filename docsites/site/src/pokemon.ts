/**
 * @module pokemon The site's Pokémon theme data: Johto starter themes, sprites and card art.
 *
 * Every image is vendored in src/images and served from /assets/images, so the
 * site has no third-party image hosts:
 *   - sprite-<dex>.svg: PokeAPI's Dream World artwork (the set deckvault.gg uses)
 *   - card-<id>.webp: `images.large` from data 0.1.0-preview.3, resized to 490px wide
 *   - thumb-<id>.webp: `images.small` (245px) for deck cards, written by
 *     `npm run deck-images` in docsites/samples
 * To add one, download it into src/images; the build fails on a missing file.
 */
import { existsSync } from "node:fs";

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

const IMAGES = new URL("./images/", import.meta.url).pathname;

function asset(file: string): string {
  if (!existsSync(IMAGES + file))
    throw new Error(`docs: missing image src/images/${file}`);
  return `/assets/images/${file}`;
}

/** Root-absolute URL of a deck card's vendored thumbnail. */
export const thumb = (id: string): string => asset(`thumb-${id}.webp`);

/** Root-absolute URL of a vendored Dream World sprite. */
export const sprite = (dex: number): string => asset(`sprite-${dex}.svg`);

export interface CardArt {
  id: string;
  name: string;
  src: string;
}
const card = (id: string, name: string): CardArt => ({
  id,
  name,
  src: asset(`card-${id}.webp`),
});

/** The Johto starters' final evolutions, fanned in the guide's hero. */
export const HERO_CARDS: readonly CardArt[] = [
  card("me1-10", "Meganium"),
  card("sv10-34", "Ethan's Typhlosion"),
  card("sv5-41", "Feraligatr"),
];

/** A vendored card by ID, for frontmatter like `heroCard: sv10-34`. */
export function cardArt(id: string): CardArt {
  const art = Object.values(FANS)
    .flat()
    .find((c) => c.id === id);
  if (!art) throw new Error(`docs: no vendored card art for ${id}`);
  return art;
}

/** Named card fans usable from Markdown frontmatter (`fan: <name>`). */
export const FANS: Record<string, readonly CardArt[]> = {
  johto: HERO_CARDS,
  lopunny: [
    card("sv8pt5-80", "Dudunsparce"),
    card("me2-84", "Mega Lopunny ex"),
    card("me2pt5-47", "Mega Froslass ex"),
  ],
};
