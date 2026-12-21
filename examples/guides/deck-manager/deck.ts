#!/usr/bin/env bun
// deck: import, list, check and export Pokémon TCG decklists, stored in SQLite.
//   bun deck.ts import "Typhlosion" typhlosion.txt     (or pipe a list on stdin with -)
//   bun deck.ts list
//   bun deck.ts show "Typhlosion"
//   bun deck.ts export "Typhlosion"
//   bun deck.ts rm "Typhlosion"
import { Database } from "bun:sqlite";
import {
  DecklistResolver,
  parseDecklist,
  type ResolvedLine,
  validateDeck,
} from "@johto-ai/decklist";
import { PokemonTCGClient } from "@johto-ai/tcg-client";

const db = new Database(process.env.DECKS_DB ?? "decks.db", {
  create: true,
  strict: true,
});
db.run(`CREATE TABLE IF NOT EXISTS decks (
  name TEXT PRIMARY KEY,
  source TEXT NOT NULL,
  lines TEXT NOT NULL,          -- ResolvedLine[] as JSON
  data_commit TEXT NOT NULL,    -- which catalog resolved it
  imported_at TEXT NOT NULL
)`);

type Row = {
  name: string;
  source: string;
  lines: string;
  data_commit: string;
  imported_at: string;
};

const [command, name, file] = process.argv.slice(2);

async function importDeck(name: string, file: string) {
  const text =
    file === "-" ? await Bun.stdin.text() : await Bun.file(file).text();
  const { lines, unparsed } = parseDecklist(text);
  for (const { line, raw } of unparsed)
    console.warn(`line ${line} not understood: ${raw}`);

  const tcg = await PokemonTCGClient.createClientAsync({ allowDraft: true });
  try {
    const resolved = await new DecklistResolver(tcg).resolve(lines);
    db.query(
      `INSERT INTO decks VALUES ($name, $source, $lines, $commit, $at)
       ON CONFLICT(name) DO UPDATE SET source = $source, lines = $lines, data_commit = $commit, imported_at = $at`,
    ).run({
      name,
      source: text,
      lines: JSON.stringify(resolved),
      commit: tcg.snapshot.source.commit,
      at: new Date().toISOString(),
    });
    console.log(`Imported "${name}": ${resolved.length} lines`);
    report(resolved);
  } finally {
    await tcg.close();
  }
}

function report(lines: readonly ResolvedLine[]) {
  for (const l of lines)
    if (l.problem)
      console.log(
        `  ${l.problemIsWarning ? "warning" : "error"}: ${l.quantity} ${l.name}: ${l.problem}`,
      );
  const { valid, total, errors, warnings } = validateDeck(lines);
  console.log(
    `  ${total} cards, ${valid ? "valid for Standard" : "not valid for Standard"}`,
  );
  for (const e of errors) console.log(`  error: ${e}`);
  for (const w of warnings) console.log(`  warning: ${w}`);
}

function load(name: string): ResolvedLine[] {
  const row = db
    .query<Row, [string]>("SELECT * FROM decks WHERE name = ?")
    .get(name);
  if (!row) throw new Error(`no deck named "${name}"`);
  return JSON.parse(row.lines);
}

/** TCG Live text: section headers with counts, then one line per card. */
function exportDeck(lines: readonly ResolvedLine[]): string {
  const sections = [
    ["Pokémon", "pokemon"],
    ["Trainer", "trainer"],
    ["Energy", "energy"],
  ] as const;
  const out: string[] = [];
  for (const [title, key] of sections) {
    const group = lines.filter((l) => l.section === key);
    if (!group.length) continue;
    out.push(`${title}: ${group.reduce((n, l) => n + l.quantity, 0)}`);
    for (const l of group)
      out.push(
        [l.quantity, l.resolvedName ?? l.name, l.setCode, l.number]
          .filter(Boolean)
          .join(" "),
      );
    out.push("");
  }
  out.push(`Total Cards: ${lines.reduce((n, l) => n + l.quantity, 0)}`);
  return out.join("\n");
}

switch (command) {
  case "import":
    if (!name || !file) throw new Error("usage: deck import <name> <file|->");
    await importDeck(name, file);
    break;
  case "list":
    for (const row of db
      .query<Row, []>("SELECT * FROM decks ORDER BY name")
      .all()) {
      const { total, valid } = validateDeck(JSON.parse(row.lines));
      console.log(
        `${row.name.padEnd(24)} ${String(total).padStart(2)} cards  ${valid ? "valid" : "invalid"}  ${row.imported_at.slice(0, 10)}`,
      );
    }
    break;
  case "show":
    if (!name) throw new Error("usage: deck show <name>");
    for (const l of load(name))
      console.log(
        `${String(l.quantity).padStart(2)} ${l.name.padEnd(24)} ${l.cardId ?? "(by name)"}`,
      );
    report(load(name));
    break;
  case "export":
    if (!name) throw new Error("usage: deck export <name>");
    console.log(exportDeck(load(name)));
    break;
  case "rm":
    if (!name) throw new Error("usage: deck rm <name>");
    db.query("DELETE FROM decks WHERE name = ?").run(name);
    break;
  default:
    console.log("usage: deck <import|list|show|export|rm> [name] [file]");
}
