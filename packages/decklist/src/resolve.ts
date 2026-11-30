/** @module decklist_resolve Resolves parsed lines to catalog cards and recognition galleries. */

import { basicEnergyName, foldName, SET_CODE_ALIASES } from "./names.js";
import type { DeckLine } from "./parse.js";

/** Regulation marks legal in Standard (2026-04-10 rotation onwards). */
export const STANDARD_REGULATION_MARKS: readonly string[] = ["H", "I", "J"];

/** The card fields resolution needs; `@johto-ai/tcg-client` cards satisfy it. */
export interface CatalogCard {
  readonly id: string;
  readonly name: string;
  readonly supertype: string;
  readonly subtypes: readonly string[];
  readonly regulationMark?: string | null;
}

/** The set fields resolution needs. */
export interface CatalogSet {
  readonly id: string;
  readonly ptcgoCode?: string | null;
}

/**
 * The slice of `PokemonTCGClient` resolution uses. Declared structurally so this
 * package stays runtime-agnostic and never imports the client.
 */
export interface Catalog {
  readonly cards: {
    getMany(ids: readonly string[]): Promise<(CatalogCard | null)[]>;
    iterate(query: {
      name: string;
      limit?: number;
    }): AsyncIterable<CatalogCard>;
  };
  readonly sets: {
    iterate(query?: { limit?: number }): AsyncIterable<CatalogSet>;
  };
}

/** A line after catalog lookup. Problems are reported per line, never thrown. */
export interface ResolvedLine extends DeckLine {
  /** The exact printing named by the list; null for name-only lines. */
  readonly cardId: string | null;
  readonly resolvedName: string | null;
  readonly supertype: string | null;
  readonly subtypes: readonly string[];
  /** Every printing with this name — what a camera might see on the table. */
  readonly printings: readonly string[];
  /** Printings carrying a Standard regulation mark. */
  readonly legalPrintings: readonly string[];
  readonly problem: string | null;
  /** True when the problem is advisory (e.g. resolved by name after an unknown set code). */
  readonly problemIsWarning: boolean;
}

/** Reusable resolver; caches the set-code map and name lookups across decks. */
export class DecklistResolver {
  #codes: Promise<Map<string, string[]>> | null = null;
  readonly #byName = new Map<string, Promise<CatalogCard[]>>();

  constructor(
    private readonly catalog: Catalog,
    private readonly standardMarks: readonly string[] = STANDARD_REGULATION_MARKS,
  ) {}

  /** Resolve every line of one list, in order. */
  async resolve(lines: readonly DeckLine[]): Promise<ResolvedLine[]> {
    const out: ResolvedLine[] = [];
    for (const line of lines) out.push(await this.resolveLine(line));
    return out;
  }

  /** Card ids the camera could see for this list (listed printing, or every printing of a name-only line). */
  static gallery(lines: readonly ResolvedLine[]): string[] {
    const ids = new Set<string>();
    for (const l of lines) {
      if (l.cardId) ids.add(l.cardId);
      else for (const p of l.printings) ids.add(p);
    }
    return [...ids];
  }

  async resolveLine(line: DeckLine): Promise<ResolvedLine> {
    const energy = basicEnergyName(line.name, line.tags);
    if (energy) {
      const all = await this.#printings(energy);
      return this.#summarize(
        line,
        all[0] ?? null,
        all,
        all.length ? null : `No printings named "${energy}"`,
      );
    }

    if (line.setCode && line.number) {
      const setIds =
        (await this.#setCodes()).get(line.setCode.toUpperCase()) ?? [];
      if (!setIds.length) {
        const all = await this.#printings(line.name);
        return this.#summarize(
          line,
          null,
          all,
          `Unknown set code "${line.setCode}"${all.length ? " (resolved by name)" : ""}`,
          all.length > 0,
        );
      }
      const found = (
        await this.catalog.cards.getMany(
          setIds.map((s) => `${s}-${line.number}`),
        )
      ).filter((c): c is CatalogCard => c !== null);
      const picked =
        found.find((c) => foldName(c.name) === foldName(line.name)) ??
        found[0] ??
        null;
      const all = await this.#printings(picked?.name ?? line.name);
      if (!picked) {
        // A printing missing from the catalog is a data gap, not a deck error,
        // when the name still resolves; legality is then judged by name.
        return this.#summarize(
          line,
          null,
          all,
          `No card at ${setIds.join("|")}-${line.number}${all.length ? " (resolved by name)" : ""}`,
          all.length > 0,
        );
      }
      if (foldName(picked.name) !== foldName(line.name)) {
        return this.#summarize(
          line,
          picked,
          all,
          `Name mismatch: list "${line.name}" vs catalog "${picked.name}"`,
        );
      }
      if (
        line.regulationMark &&
        picked.regulationMark &&
        picked.regulationMark !== line.regulationMark
      ) {
        return this.#summarize(
          line,
          picked,
          all,
          `Regulation mark mismatch: list ${line.regulationMark} vs catalog ${picked.regulationMark}`,
          true,
        );
      }
      return this.#summarize(line, picked, all, null);
    }

    const all = await this.#printings(line.name);
    return this.#summarize(
      line,
      null,
      all,
      all.length ? null : `No card named "${line.name}"`,
    );
  }

  #summarize(
    line: DeckLine,
    picked: CatalogCard | null,
    all: readonly CatalogCard[],
    problem: string | null,
    problemIsWarning = false,
  ): ResolvedLine {
    const head = picked ?? all[0] ?? null;
    return {
      ...line,
      cardId: picked?.id ?? null,
      resolvedName: head?.name ?? null,
      supertype: head?.supertype ?? null,
      subtypes: [...(head?.subtypes ?? [])],
      printings: all.map((c) => c.id),
      legalPrintings: all
        .filter((c) => this.standardMarks.includes(c.regulationMark ?? ""))
        .map((c) => c.id),
      problem,
      problemIsWarning,
    };
  }

  #setCodes(): Promise<Map<string, string[]>> {
    this.#codes ??= (async () => {
      const map = new Map<string, string[]>();
      for await (const set of this.catalog.sets.iterate({ limit: 250 })) {
        if (!set.ptcgoCode) continue;
        const key = set.ptcgoCode.toUpperCase();
        map.set(key, [...(map.get(key) ?? []), set.id]);
      }
      for (const [alias, code] of Object.entries(SET_CODE_ALIASES)) {
        const target = map.get(code);
        if (!map.has(alias) && target) map.set(alias, target);
      }
      return map;
    })();
    return this.#codes;
  }

  #printings(name: string): Promise<CatalogCard[]> {
    const key = foldName(name);
    let hit = this.#byName.get(key);
    if (!hit) {
      hit = (async () => {
        // The catalog's name filter is accent-sensitive: probe with the longest
        // plain-ASCII word, then compare folded names locally.
        const probe =
          key
            .split(" ")
            .filter((w) => /^[a-z0-9']+$/.test(w))
            .sort((a, b) => b.length - a.length)[0] ?? name;
        const out: CatalogCard[] = [];
        for await (const card of this.catalog.cards.iterate({
          name: probe,
          limit: 250,
        })) {
          if (foldName(card.name) === key) out.push(card);
        }
        return out;
      })();
      this.#byName.set(key, hit);
    }
    return hit;
  }
}
