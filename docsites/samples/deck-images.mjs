/**
 * @module deck-images Vendor a thumbnail for every card in samples.json's decks.
 *
 *   cd docsites/samples && npm run generate && npm run deck-images
 *
 * Downloads each card's `images.small` (245px wide) and converts it with `cwebp`
 * to docsites/site/src/images/thumb-<id>.webp. Existing files are kept, so only new
 * cards are fetched. The site build fails on a missing thumbnail, so run this after
 * adding or changing a deck. Needs `cwebp` (Homebrew: `brew install webp`).
 */
import { execFileSync } from "node:child_process";
import {
  existsSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

const SAMPLES = new URL("../site/src/samples.json", import.meta.url);
const IMAGES = new URL("../site/src/images/", import.meta.url);

const { decks } = JSON.parse(readFileSync(SAMPLES, "utf8"));
const cards = new Map();
for (const deck of Object.values(decks))
  for (const section of deck.sections)
    for (const card of section.cards) cards.set(card.id, card.image);

const work = mkdtempSync(join(tmpdir(), "deck-images-"));
let added = 0;
try {
  for (const [id, url] of cards) {
    const out = new URL(`thumb-${id}.webp`, IMAGES).pathname;
    if (existsSync(out)) continue;
    if (!url?.startsWith("https://")) throw new Error(`${id}: no HTTPS image`);
    const response = await fetch(url);
    const type = response.headers.get("content-type") ?? "";
    if (!response.ok || !/^image\/(png|jpeg|webp)$/.test(type))
      throw new Error(`${id}: ${response.status} ${type} from ${url}`);
    const source = join(work, id);
    writeFileSync(source, Buffer.from(await response.arrayBuffer()));
    execFileSync("cwebp", ["-quiet", "-q", "80", source, "-o", out]);
    added++;
  }
} finally {
  rmSync(work, { recursive: true, force: true });
}
console.log(`✓ ${cards.size} deck cards, ${added} thumbnails added`);
