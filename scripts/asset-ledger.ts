/** @module asset_ledger Records which sets' images are already in the immutable asset bucket.
 *
 * Image keys are content-addressed and never change once uploaded, so a set whose images
 * were uploaded and verified by a release is sealed: later releases skip it. The ledger is
 * committed (`assets-ledger.json`) and copied into each data artifact, so publication only
 * uploads the images of new or changed sets. */
import { Database } from "bun:sqlite";
import { createHash } from "node:crypto";

/** One sealed set: how many distinct image keys it had and their digest when sealed. */
export type SealedSet = { release: string; keys: number; digest: string };
export type AssetLedger = {
  schemaVersion: 1;
  origin: string | null;
  sets: Record<string, SealedSet>;
  /** The sets the most recent release added or changed. */
  last: { release: string; sets: string[] } | null;
};
/** Which sets and keys a release must still upload. */
export type AssetWork = {
  pendingSets: string[];
  pendingKeys: Set<string>;
  sealedSets: string[];
};

export const LEDGER_FILE = "assets-ledger.json";
const KEY = /^assets\/sha256\/[a-f0-9]{64}\.[a-z0-9]+$/;

export function emptyLedger(origin: string | null = null): AssetLedger {
  return { schemaVersion: 1, origin, sets: {}, last: null };
}

/** Read a ledger, or an empty one when the file does not exist yet. */
export async function readLedger(path: string): Promise<AssetLedger> {
  const file = Bun.file(path);
  if (!(await file.exists())) return emptyLedger();
  return parseLedger(await file.json());
}

export function parseLedger(value: unknown): AssetLedger {
  const raw = value as AssetLedger;
  if (
    raw?.schemaVersion !== 1 ||
    (raw.origin !== null && typeof raw.origin !== "string") ||
    typeof raw.sets !== "object" ||
    raw.sets === null
  )
    throw new Error("Invalid asset ledger");
  for (const [id, set] of Object.entries(raw.sets))
    if (
      typeof set?.release !== "string" ||
      !Number.isInteger(set.keys) ||
      !/^[a-f0-9]{64}$/.test(set.digest)
    )
      throw new Error(`Invalid asset ledger entry: ${id}`);
  return {
    schemaVersion: 1,
    origin: raw.origin,
    sets: raw.sets,
    last: raw.last ?? null,
  };
}

/** Digest of a set's sorted, distinct image keys. */
export function setDigest(keys: readonly string[]): string {
  return createHash("sha256")
    .update([...new Set(keys)].sort().join("\n"))
    .digest("hex");
}

/** Owned image keys per set, read from the snapshot database's card and set records. */
export function assetKeysBySet(
  database: string,
  origin: string,
): Map<string, string[]> {
  const prefix = `${origin.replace(/\/$/, "")}/`;
  const db = new Database(database, { readonly: true });
  try {
    const rows = db
      .query(
        `select set_id as id, json_extract(data, '$.images.small') as url from cards
         union all select set_id, json_extract(data, '$.images.large') from cards
         union all select id, json_extract(data, '$.images.symbol') from sets
         union all select id, json_extract(data, '$.images.logo') from sets`,
      )
      .all() as { id: string; url: string | null }[];
    const groups = new Map<string, Set<string>>();
    for (const { id, url } of rows) {
      if (!url?.startsWith(prefix)) continue;
      const key = url.slice(prefix.length);
      if (!KEY.test(key)) throw new Error(`Unexpected owned image URL: ${url}`);
      const keys = groups.get(id) ?? new Set<string>();
      groups.set(id, keys);
      keys.add(key);
    }
    return new Map(
      [...groups]
        .sort(([a], [b]) => (a < b ? -1 : 1))
        .map(([id, keys]) => [id, [...keys].sort()]),
    );
  } finally {
    db.close();
  }
}

/** Split a release's uploads into sealed sets (skipped) and pending keys (uploaded).
 * A ledger for a different origin seals nothing. Keys no set references stay pending. */
export function assetWork(
  groups: ReadonlyMap<string, readonly string[]>,
  allKeys: Iterable<string>,
  ledger: AssetLedger,
  origin: string | null,
): AssetWork {
  const usable = ledger.origin !== null && ledger.origin === origin;
  const sealedSets: string[] = [];
  const pendingSets: string[] = [];
  for (const [id, keys] of groups) {
    const sealed = usable ? ledger.sets[id] : undefined;
    if (
      sealed &&
      sealed.digest === setDigest(keys) &&
      sealed.keys === keys.length
    )
      sealedSets.push(id);
    else pendingSets.push(id);
  }
  const sealedKeys = new Set(sealedSets.flatMap((id) => groups.get(id) ?? []));
  const pendingKeys = new Set(
    [...allKeys].filter((key) => !sealedKeys.has(key)),
  );
  return { pendingSets, pendingKeys, sealedSets };
}

/** Mark sets as uploaded and verified by `release`; every other entry is kept. */
export function sealSets(
  ledger: AssetLedger,
  groups: ReadonlyMap<string, readonly string[]>,
  sets: readonly string[],
  release: string,
  origin: string,
): AssetLedger {
  const base = ledger.origin === origin ? ledger : emptyLedger(origin);
  const next: AssetLedger = {
    schemaVersion: 1,
    origin,
    sets: { ...base.sets },
    last: sets.length ? { release, sets: [...sets].sort() } : base.last,
  };
  for (const id of sets) {
    const keys = groups.get(id);
    if (!keys) throw new Error(`Cannot seal unknown set ${id}`);
    next.sets[id] = { release, keys: keys.length, digest: setDigest(keys) };
  }
  next.sets = Object.fromEntries(
    Object.entries(next.sets).sort(([a], [b]) => (a < b ? -1 : 1)),
  );
  return next;
}

export async function writeLedger(path: string, ledger: AssetLedger) {
  await Bun.write(path, `${JSON.stringify(ledger, null, 2)}\n`);
}
