// A catalog worker: one JSON request per line on stdin, one JSON response per line on stdout.
//   {"id":1,"method":"cards.get","params":["sv10-34"]}
//   {"id":1,"result":{...}}   or   {"id":1,"error":{"code":"INVALID_QUERY","message":"..."}}
import { existsSync, mkdirSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";
import {
  PokemonTCGClient,
  type SnapshotManifest,
  TCGError,
} from "@johto-ai/tcg-client";
import embedded from "@johto-ai/tcg-data/database" with { type: "file" };
import manifest from "@johto-ai/tcg-data/manifest" with { type: "json" };

const snapshot = manifest as SnapshotManifest;

// SQLite can't open a file inside the compiled binary, so copy it out once,
// named by its hash. The client checks the hash again when it opens.
async function extractDatabase(): Promise<string> {
  const dir =
    process.env.TCG_CACHE_DIR ?? join(homedir(), ".cache", "tcg-worker");
  const path = join(dir, `${snapshot.database.sha256}.db`);
  if (!existsSync(path)) {
    mkdirSync(dir, { recursive: true });
    const tmp = `${path}.${process.pid}.tmp`;
    await Bun.write(tmp, Bun.file(embedded));
    await Bun.$`mv ${tmp} ${path}`.quiet();
  }
  return path;
}

const tcg = await PokemonTCGClient.createClientAsync({
  allowDraft: true,
  snapshot,
  databasePath: await extractDatabase(),
});

type Request = { id: number; method: string; params?: unknown[] };

const methods: Record<string, (...args: never[]) => Promise<unknown>> = {
  "cards.get": (id: string) => tcg.cards.get(id),
  "cards.getMany": (ids: string[]) => tcg.cards.getMany(ids),
  "cards.search": (query: object) => tcg.cards.search(query),
  "sets.get": (id: string) => tcg.sets.get(id),
  "sets.list": (query: object) => tcg.sets.list(query),
  snapshot: async () => ({
    dataVersion: snapshot.dataVersion,
    commit: snapshot.source.commit,
  }),
};

async function handle(line: string): Promise<string> {
  let req: Request;
  try {
    req = JSON.parse(line);
  } catch {
    return JSON.stringify({
      id: null,
      error: { code: "BAD_REQUEST", message: "invalid JSON" },
    });
  }
  const method = methods[req.method];
  if (!method)
    return JSON.stringify({
      id: req.id,
      error: { code: "BAD_REQUEST", message: `unknown method ${req.method}` },
    });
  try {
    const result = await method(...((req.params ?? []) as never[]));
    return JSON.stringify({ id: req.id, result });
  } catch (error) {
    if (error instanceof TCGError)
      return JSON.stringify({
        id: req.id,
        error: { code: error.code, message: error.message },
      });
    throw error;
  }
}

for await (const line of console) {
  if (line.trim()) console.write(`${await handle(line)}\n`);
}
await tcg.close();
