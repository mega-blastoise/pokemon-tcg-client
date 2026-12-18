/** @module asset_ledger_tests Sealed sets are skipped; only pending images reach S3. */
import { Database } from "bun:sqlite";
import { describe, expect, test } from "bun:test";
import { createHash } from "node:crypto";
import { chmod, mkdir, mkdtemp, readFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import {
  assetKeysBySet,
  assetWork,
  emptyLedger,
  parseLedger,
  sealSets,
  setDigest,
} from "../scripts/asset-ledger.js";
import { publishAssets } from "../scripts/release.js";

const ORIGIN = "https://assets.example.test";
const root = await mkdtemp(join(tmpdir(), "tcg-ledger-test-"));
const key = (n: number) => `assets/sha256/${String(n).repeat(64)}.png`;

/** A snapshot-shaped database: two sets, one shared image, one upstream URL. */
function database(): string {
  const path = join(root, `db-${crypto.randomUUID()}.sqlite3`);
  const db = new Database(path);
  db.run("create table sets (id text primary key, data text)");
  db.run("create table cards (id text primary key, set_id text, data text)");
  const url = (n: number) => `${ORIGIN}/${key(n)}`;
  db.run("insert into sets values (?, ?)", [
    "a1",
    JSON.stringify({ images: { symbol: url(1), logo: url(2) } }),
  ]);
  db.run("insert into sets values (?, ?)", [
    "b1",
    JSON.stringify({ images: { symbol: url(3), logo: null } }),
  ]);
  db.run("insert into cards values (?, ?, ?)", [
    "a1-1",
    "a1",
    JSON.stringify({ images: { small: url(4), large: url(5) } }),
  ]);
  db.run("insert into cards values (?, ?, ?)", [
    "b1-1",
    "b1",
    JSON.stringify({
      images: { small: url(5), large: "https://upstream.example/b1/1.png" },
    }),
  ]);
  db.close();
  return path;
}

describe("asset ledger", () => {
  test("groups owned keys by set from the snapshot database", () => {
    const groups = assetKeysBySet(database(), ORIGIN);
    expect([...groups.keys()]).toEqual(["a1", "b1"]);
    expect(groups.get("a1")).toEqual([key(1), key(2), key(4), key(5)]);
    expect(groups.get("b1")).toEqual([key(3), key(5)]);
  });

  test("an empty ledger leaves every key pending", () => {
    const groups = assetKeysBySet(database(), ORIGIN);
    const work = assetWork(
      groups,
      [1, 2, 3, 4, 5].map(key),
      emptyLedger(),
      ORIGIN,
    );
    expect(work.pendingSets).toEqual(["a1", "b1"]);
    expect(work.pendingKeys.size).toBe(5);
  });

  test("sealed sets are skipped; a new set uploads only keys no sealed set has", () => {
    const groups = assetKeysBySet(database(), ORIGIN);
    const ledger = sealSets(
      emptyLedger(),
      groups,
      ["a1"],
      "tcg/data-v0.1.0-preview.3",
      ORIGIN,
    );
    const work = assetWork(groups, [1, 2, 3, 4, 5].map(key), ledger, ORIGIN);
    expect(work.sealedSets).toEqual(["a1"]);
    expect(work.pendingSets).toEqual(["b1"]);
    // key 5 is shared with sealed a1, so only key 3 is uploaded.
    expect([...work.pendingKeys]).toEqual([key(3)]);
    expect(ledger.last).toEqual({
      release: "tcg/data-v0.1.0-preview.3",
      sets: ["a1"],
    });
  });

  test("a sealed set whose images changed is pending again", () => {
    const groups = assetKeysBySet(database(), ORIGIN);
    const ledger = sealSets(emptyLedger(), groups, ["a1", "b1"], "r1", ORIGIN);
    const changed = new Map(groups);
    changed.set("b1", [key(3), key(6)]);
    const work = assetWork(
      changed,
      [1, 2, 3, 4, 5, 6].map(key),
      ledger,
      ORIGIN,
    );
    expect(work.pendingSets).toEqual(["b1"]);
    expect([...work.pendingKeys]).toEqual([key(3), key(6)]);
  });

  test("a ledger for another origin seals nothing; unreferenced keys stay pending", () => {
    const groups = assetKeysBySet(database(), ORIGIN);
    const ledger = sealSets(emptyLedger(), groups, ["a1", "b1"], "r1", ORIGIN);
    expect(
      assetWork(groups, [1].map(key), ledger, "https://other.example.test")
        .pendingSets,
    ).toEqual(["a1", "b1"]);
    expect([
      ...assetWork(groups, [1, 9].map(key), ledger, ORIGIN).pendingKeys,
    ]).toEqual([key(9)]);
  });

  test("ledgers round-trip and reject malformed entries", () => {
    const groups = assetKeysBySet(database(), ORIGIN);
    const ledger = sealSets(emptyLedger(), groups, ["a1"], "r1", ORIGIN);
    expect(parseLedger(JSON.parse(JSON.stringify(ledger)))).toEqual(ledger);
    expect(ledger.sets.a1?.digest).toBe(setDigest(groups.get("a1") ?? []));
    expect(() =>
      parseLedger({
        ...ledger,
        sets: { a1: { release: "r1", keys: 1, digest: "x" } },
      }),
    ).toThrow("Invalid asset ledger entry");
  });
});

describe("publishAssets", () => {
  /** An assets directory with two images and a fake `aws` that logs its calls. */
  async function fixture(existing: Record<string, string>) {
    const dir = await mkdtemp(join(root, "assets-"));
    await mkdir(join(dir, "sha256"));
    const uploads = [];
    for (const body of ["new image", "old image"]) {
      const sha = createHash("sha256").update(body).digest("hex");
      const file = `sha256/${sha}.png`;
      await Bun.write(join(dir, file), body);
      uploads.push({
        key: `assets/${file}`,
        file,
        sha256: sha,
        contentType: "image/png",
      });
    }
    await Bun.write(join(dir, "uploads.json"), JSON.stringify(uploads));
    const bin = await mkdtemp(join(root, "bin-"));
    const log = join(bin, "calls.log");
    // put-object fails with 412 for keys in `existing`; head-object returns their stored values.
    await Bun.write(
      join(bin, "aws"),
      `#!/bin/sh
echo "$2 $6" >> "${log}"
case "$2" in
  put-object) ${Object.keys(existing)
    .map(
      (k) =>
        `[ "$6" = "${k}" ] && { echo "An error occurred (PreconditionFailed) 412" >&2; exit 254; }`,
    )
    .join("\n  ")}
    exit 0;;
  head-object) ${Object.entries(existing)
    .map(([k, v]) => `[ "$6" = "${k}" ] && { echo '${v}'; exit 0; }`)
    .join("\n  ")}
    exit 254;;
esac
`,
    );
    await chmod(join(bin, "aws"), 0o755);
    return { dir, uploads, log, bin };
  }
  const env = (bin: string) => ({
    PATH: `${bin}:${process.env.PATH}`,
    S3_BUCKET: "test-bucket",
    ASSET_ORIGIN: `${ORIGIN}/`,
  });
  async function withEnv<T>(
    vars: Record<string, string>,
    run: () => Promise<T>,
  ) {
    const saved = Object.fromEntries(
      Object.keys(vars).map((k) => [k, process.env[k]]),
    );
    Object.assign(process.env, vars);
    try {
      return await run();
    } finally {
      for (const [k, v] of Object.entries(saved))
        if (v === undefined) delete process.env[k];
        else process.env[k] = v;
    }
  }

  test("uploads only pending keys and never touches sealed ones", async () => {
    const { dir, uploads, log, bin } = await fixture({});
    const [fresh, sealed] = uploads as [
      (typeof uploads)[0],
      (typeof uploads)[0],
    ];
    await withEnv(env(bin), () => publishAssets(dir, new Set([fresh.key]), []));
    const calls = (await readFile(log, "utf8")).trim().split("\n");
    expect(calls).toEqual([`put-object ${fresh.key}`]);
    expect(calls.join()).not.toContain(sealed.key);
  });

  test("an existing object must match the stored checksum", async () => {
    const probe = await fixture({});
    const target = probe.uploads[0] as (typeof probe.uploads)[0];
    const checksum = Buffer.from(target.sha256, "hex").toString("base64");
    const good = JSON.stringify({
      ChecksumSHA256: checksum,
      ContentType: "image/png",
      Metadata: { sha256: target.sha256 },
    });
    const ok = await fixture({ [target.key]: good });
    await withEnv(env(ok.bin), () =>
      publishAssets(ok.dir, new Set([target.key]), []),
    );
    expect((await readFile(ok.log, "utf8")).trim().split("\n")).toEqual([
      `put-object ${target.key}`,
      `head-object ${target.key}`,
    ]);
    const bad = await fixture({
      [target.key]: JSON.stringify({
        ChecksumSHA256: "AAAA",
        ContentType: "image/png",
      }),
    });
    await expect(
      withEnv(env(bad.bin), () =>
        publishAssets(bad.dir, new Set([target.key]), []),
      ),
    ).rejects.toThrow("Existing immutable asset differs");
  });
});
