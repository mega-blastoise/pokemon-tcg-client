/** @module decklist_validate Standard deck-construction checks over resolved lines. */
import { foldName } from "./names.js";
import type { ResolvedLine } from "./resolve.js";

/** Outcome of {@link validateDeck}; `valid` means no errors (warnings allowed). */
export interface DeckValidation {
  readonly valid: boolean;
  readonly total: number;
  readonly errors: readonly string[];
  readonly warnings: readonly string[];
}

function isBasicEnergy(l: ResolvedLine): boolean {
  return l.supertype === "Energy" && l.subtypes.includes("Basic");
}

/**
 * Play! Pokémon Standard construction: exactly 60 cards; at most 4 copies of a
 * name except basic Energy; at most 1 ACE SPEC; at most 1 Radiant Pokémon; every
 * card needs a printing (any same-name reprint) with a Standard regulation mark.
 */
export function validateDeck(lines: readonly ResolvedLine[]): DeckValidation {
  const errors: string[] = [];
  const warnings: string[] = [];
  const total = lines.reduce((n, l) => n + l.quantity, 0);
  if (total !== 60) errors.push(`Deck has ${total} cards (must be 60)`);

  const byName = new Map<string, { count: number; line: ResolvedLine }>();
  for (const l of lines) {
    const key = foldName(l.resolvedName ?? l.name);
    const entry = byName.get(key);
    byName.set(key, {
      count: (entry?.count ?? 0) + l.quantity,
      line: entry?.line ?? l,
    });
  }
  for (const { count, line } of byName.values()) {
    if (!isBasicEnergy(line) && count > 4) {
      errors.push(
        `${count} copies of "${line.resolvedName ?? line.name}" (max 4)`,
      );
    }
  }

  const aceSpec = lines
    .filter(
      (l) =>
        l.subtypes.some((s) => /ace spec/i.test(s)) ||
        l.tags.some((t) => /ace\s?spec/i.test(t)),
    )
    .reduce((n, l) => n + l.quantity, 0);
  if (aceSpec > 1) errors.push(`${aceSpec} ACE SPEC cards (max 1)`);
  const radiant = lines
    .filter((l) => l.subtypes.includes("Radiant"))
    .reduce((n, l) => n + l.quantity, 0);
  if (radiant > 1) errors.push(`${radiant} Radiant Pokémon (max 1)`);

  for (const l of lines) {
    if (l.problem)
      (l.problemIsWarning ? warnings : errors).push(`${l.raw}: ${l.problem}`);
    if (!isBasicEnergy(l) && l.printings.length && !l.legalPrintings.length) {
      errors.push(`${l.raw}: no Standard-legal printing`);
    }
    if (
      l.cardId &&
      l.legalPrintings.length &&
      !l.legalPrintings.includes(l.cardId)
    ) {
      warnings.push(
        `${l.raw}: listed printing ${l.cardId} is not Standard-legal, but a legal reprint exists`,
      );
    }
  }
  return { valid: errors.length === 0, total, errors, warnings };
}
