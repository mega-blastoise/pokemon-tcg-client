/** @module decklist_parse Parses the decklist text formats players actually submit. */

/** Which list section a line came from, when the format says. */
export type Section = "pokemon" | "trainer" | "energy";

/** Source formats this package understands. */
export type DecklistFormat = "ptcgl" | "rk9";

/** One quantity line, before any catalog lookup. */
export interface DeckLine {
  readonly quantity: number;
  readonly name: string;
  readonly section: Section | null;
  /** TCG Live / PTCGO set abbreviation, e.g. "DRI". Null for name-only lines. */
  readonly setCode: string | null;
  readonly number: string | null;
  /** RK9 prints the regulation mark on Pokémon lines. */
  readonly regulationMark: string | null;
  /** RK9 suffix tags such as "ACESPEC", "Basic", "Special". */
  readonly tags: readonly string[];
  /** The trimmed source line, for error messages. */
  readonly raw: string;
}

/** A parsed list plus the format it was detected as. */
export interface ParsedDecklist {
  readonly format: DecklistFormat;
  readonly lines: readonly DeckLine[];
}

// "4 Ethan's Cyndaquil DRI 32" — quantity, name, set code, collector number.
const PTCGL_LINE =
  /^\s*(\d+)\s+(.+?)\s+((?=[A-Za-z0-9-]*[A-Za-z])[A-Za-z0-9][A-Za-z0-9-]{1,6})\s+([A-Za-z]{0,3}\d+[A-Za-z]?)\s*$/;
// Section header counts are line counts in some exports, so they are not checked.
const PTCGL_SECTION = /^\s*(pok[eé]mon|trainer|energy)\s*:\s*\d+/i;
const PTCGL_TOTAL = /^\s*total\s+cards\s*:/i;

const RK9_HEADER = /(Pokemon|Pokémon)\s*\(\d+\)/i;
const RK9_SECTION = /^(Pokemon|Pokémon|Trainer|Energy)\s*\((\d+)\)\s*$/i;
const RK9_POKEMON =
  /^(\d+)\s+(.+?)\s+([A-Z0-9-]{2,6})-([A-Za-z]{0,3}\d+[A-Za-z]?)\s*:\s*([A-Z])\s*$/;
const RK9_COUNT = /^(\d+)\s+(.+?)\s*$/;
const RK9_TAG = /^(ACESPEC|ACE SPEC|Basic|Special)$/i;
const RK9_FOOTER = /RK9|Copyright|Privacy|Terms of Service/i;

function sectionOf(word: string): Section {
  const w = word.toLowerCase();
  if (w.startsWith("pok")) return "pokemon";
  return w.startsWith("trainer") ? "trainer" : "energy";
}

/** Parse a Pokémon TCG Live export. Unrecognised lines are skipped, not fatal. */
export function parsePtcgl(text: string): DeckLine[] {
  const out: DeckLine[] = [];
  let section: Section | null = null;
  for (const source of text.split(/\r?\n/)) {
    const line = source.trim();
    if (!line || line.startsWith("#") || PTCGL_TOTAL.test(line)) continue;
    const header = PTCGL_SECTION.exec(line);
    if (header?.[1]) {
      section = sectionOf(header[1]);
      continue;
    }
    const m = PTCGL_LINE.exec(line);
    if (!m?.[1] || !m[2] || !m[3] || !m[4]) continue;
    out.push({
      quantity: Number(m[1]),
      name: m[2].trim(),
      section,
      setCode: m[3].toUpperCase(),
      number: m[4],
      regulationMark: null,
      tags: [],
      raw: line,
    });
  }
  return out;
}

/**
 * RK9 decklist PDFs are two-column: player details (name, Player ID, birthdate)
 * on the left, the list on the right. Given `pdftotext -layout` output, cut
 * every line at the column where the "Pokemon (n)" header starts. Personal
 * details therefore never reach the parser or its output.
 */
export function extractRk9Column(layoutText: string): string {
  const lines = layoutText.split(/\r?\n/);
  const header = lines.find((l) => RK9_HEADER.test(l));
  if (!header) throw new Error("RK9: no 'Pokemon (n)' header found");
  const column = header.search(/(Pokemon|Pokémon)\s*\(/i);
  return lines
    .map((l) => l.slice(column).trimEnd())
    .filter((l) => /[A-Za-z0-9]/.test(l) && !RK9_FOOTER.test(l))
    .join("\n");
}

/** Parse the card column of an RK9 list (see {@link extractRk9Column}). */
export function parseRk9(columnText: string): DeckLine[] {
  const out: DeckLine[] = [];
  let section: Section | null = null;
  for (const source of columnText.split(/\r?\n/)) {
    const line = source.trim();
    if (!line) continue;
    const header = RK9_SECTION.exec(line);
    if (header?.[1]) {
      section = sectionOf(header[1]);
      continue;
    }
    if (section === "pokemon") {
      const m = RK9_POKEMON.exec(line);
      if (m?.[1] && m[2] && m[3] && m[4] && m[5]) {
        out.push({
          quantity: Number(m[1]),
          name: m[2].trim(),
          section,
          setCode: m[3],
          number: m[4],
          regulationMark: m[5],
          tags: [],
          raw: line,
        });
        continue;
      }
    }
    const n = RK9_COUNT.exec(line);
    if (!n?.[1] || !n[2] || !section) continue;
    // "Legacy Energy - Special - ACESPEC": peel known suffix tags off the end.
    const parts = n[2].split(/\s+-\s+/);
    const tags: string[] = [];
    while (parts.length > 1 && RK9_TAG.test(parts[parts.length - 1] ?? "")) {
      tags.unshift((parts.pop() ?? "").trim());
    }
    out.push({
      quantity: Number(n[1]),
      name: parts.join(" - ").trim(),
      section,
      setCode: null,
      number: null,
      regulationMark: null,
      tags,
      raw: line,
    });
  }
  return out;
}

/**
 * Detect the format and parse. Accepts raw `pdftotext -layout` RK9 output (the
 * card column is extracted first) or an already-extracted column.
 */
export function parseDecklist(text: string): ParsedDecklist {
  if (RK9_HEADER.test(text)) {
    return { format: "rk9", lines: parseRk9(extractRk9Column(text)) };
  }
  return { format: "ptcgl", lines: parsePtcgl(text) };
}
