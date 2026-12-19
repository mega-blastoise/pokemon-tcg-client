/** @module release_artifacts Prepares checked tarballs and publishes those same bytes after explicit approval. */
import { createHash } from "node:crypto";
import { cp, mkdir, mkdtemp, readdir, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { basename, join, relative, resolve, sep } from "node:path";
import { parseArgs } from "node:util";
import {
  type AssetLedger,
  type AssetWork,
  assetKeysBySet,
  assetWork,
  emptyLedger,
  LEDGER_FILE,
  readLedger,
  sealSets,
  writeLedger,
} from "./asset-ledger.ts";
import {
  isPreview,
  parseReleaseTag,
  type ReleaseStream,
  releasePackages,
  stagePackages,
} from "./stamp-release.ts";

// Release preparation uses one fixed builder runtime; consumers may use newer runtimes.
const PINNED_BUN = "1.4.3";
const REGISTRY = "https://registry.npmjs.org";
/** One tarball, with a local file hash and npm's SHA-512 integrity value. */
type PackedPackage = {
  name: string;
  version: string;
  file: string;
  sha256: string;
  integrity: string;
};
/** Handoff from the build job to the publish job; paths are relative to its artifact directory. */
type ReleasePlan = {
  formatVersion: 1;
  stream: ReleaseStream;
  tag: string;
  version: string;
  builderCommit: string;
  packages: PackedPackage[];
  files: Record<string, string>;
  source?: { repository: string; commit: string };
};
/** Checked local bytes and their immutable public S3 key. */
type Upload = {
  key: string;
  file: string;
  sha256: string;
  contentType: string;
};
// Only fields needed at publication: this job does not install the maintainer package.
type SnapshotManifest = {
  schemaVersion: number;
  dataVersion: string;
  source: { repository: string; commit: string };
  builder: { commit: string | null; bunVersion: string };
  database: { path: string; sha256: string };
  browser: { baseUrl: string; manifestPath: string; manifestSha256: string };
  assets: {
    origin: string | null;
    manifestPath: string;
    manifestSha256: string;
  };
  releaseReady: boolean;
  issues: string[];
};

/** Resolve a child file and reject references outside the release directory. */
function inside(root: string, path: string): string {
  const target = resolve(root, path);
  const delta = relative(root, target);
  if (
    !delta ||
    delta === ".." ||
    delta.startsWith(`..${sep}`) ||
    delta.startsWith(sep)
  )
    throw new Error(`Unsafe artifact path: ${path}`);
  return target;
}

/** Run argv directly, capture failures, and stop commands that exceed their deadline. */
async function command(
  args: string[],
  options: { cwd?: string; allowFailure?: boolean; timeoutMs?: number } = {},
) {
  const child = Bun.spawn(args, {
    cwd: options.cwd ?? process.cwd(),
    stdout: "pipe",
    stderr: "pipe",
    env: process.env,
  });
  // Distinguish a deadline from a normal command failure in the error report.
  let timedOut = false;
  const timeout = setTimeout(() => {
    timedOut = true;
    child.kill("SIGKILL");
  }, options.timeoutMs ?? 120_000);
  let stdout: string;
  let stderr: string;
  let exitCode: number;
  try {
    [stdout, stderr, exitCode] = await Promise.all([
      new Response(child.stdout).text(),
      new Response(child.stderr).text(),
      child.exited,
    ]);
  } finally {
    clearTimeout(timeout);
  }
  if (timedOut) throw new Error(`${args[0]} ${args[1] ?? ""} timed out`);
  if (exitCode !== 0 && !options.allowFailure)
    throw new Error(
      `${args[0]} ${args[1] ?? ""} failed (${exitCode}): ${stderr.trim() || stdout.trim()}`,
    );
  return { stdout: stdout.trim(), stderr: stderr.trim(), exitCode };
}

/** Hash file bytes; npm comparisons use SHA-512/base64, local checks use SHA-256/hex. */
async function digest(
  path: string,
  algorithm = "sha256",
  encoding: "hex" | "base64" = "hex",
) {
  return createHash(algorithm)
    .update(new Uint8Array(await Bun.file(path).arrayBuffer()))
    .digest(encoding);
}

/** List artifact file hashes in stable path order; never follow symlink inputs. */
async function fileHashes(
  directory: string,
  prefix = "",
): Promise<Record<string, string>> {
  const result: Record<string, string> = {};
  for (const entry of (
    await readdir(resolve(directory, prefix), { withFileTypes: true })
  ).sort((a, b) => a.name.localeCompare(b.name))) {
    const name = prefix ? `${prefix}/${entry.name}` : entry.name;
    if (entry.isSymbolicLink())
      throw new Error(`Symlinks are not release inputs: ${name}`);
    if (entry.isDirectory())
      Object.assign(result, await fileHashes(directory, name));
    else if (entry.isFile())
      result[name] = await digest(inside(directory, name));
  }
  return result;
}

/** Check the archive's identity and allowed contents without extracting it to disk. */
async function inspectPackage(directory: string, item: PackedPackage) {
  const archive = inside(directory, item.file);
  if (
    (await digest(archive)) !== item.sha256 ||
    `sha512-${await digest(archive, "sha512", "base64")}` !== item.integrity
  )
    throw new Error(`Package checksum mismatch: ${item.file}`);
  const manifest = JSON.parse(
    (await command(["tar", "-xOf", archive, "package/package.json"])).stdout,
  ) as { name: string; version: string; scripts?: unknown };
  if (
    manifest.name !== item.name ||
    manifest.version !== item.version ||
    manifest.scripts
  )
    throw new Error(`Packed manifest does not match plan: ${item.file}`);
  const files = (await command(["tar", "-tzf", archive])).stdout.split("\n");
  for (const file of files) {
    if (
      !file.startsWith("package/") ||
      file.split("/").includes("..") ||
      /(?:^|\/)(?:src|node_modules|\.git)(?:\/|$)/.test(file) ||
      (/\.tsx?$/.test(file) && !file.endsWith(".d.ts")) ||
      /\.(?:map|png|jpe?g|webp|gif|avif|svg)$/i.test(file)
    )
      throw new Error(`Forbidden packed file: ${file}`);
  }
  if (
    !files.some(
      (file) => file.startsWith("package/dist/") && file.endsWith(".js"),
    ) ||
    !files.some((file) => file.endsWith(".d.ts"))
  )
    throw new Error(`Missing built JS/declarations: ${item.file}`);
}

/** Recheck the downloaded handoff and ensure a data tarball contains the verified snapshot. */
export async function verifyRelease(directory: string): Promise<ReleasePlan> {
  const plan = (await Bun.file(
    resolve(directory, "release-plan.json"),
  ).json()) as ReleasePlan;
  if (
    plan.formatVersion !== 1 ||
    (plan.stream !== "code" && plan.stream !== "data") ||
    parseReleaseTag(plan.stream, plan.tag) !== plan.version ||
    !/^[a-f0-9]{40}$/.test(plan.builderCommit)
  )
    throw new Error("Invalid release plan");
  // A plan cannot introduce extra packages or publish one package twice.
  const expected = releasePackages(plan.stream);
  if (
    plan.packages.length !== expected.length ||
    !expected.every(
      (name) =>
        plan.packages.filter(
          (item) => item.name === name && item.version === plan.version,
        ).length === 1,
    )
  )
    throw new Error("Release package set mismatch");
  for (const [file, hash] of Object.entries(plan.files))
    if (
      !/^[a-f0-9]{64}$/.test(hash) ||
      (await digest(inside(directory, file))) !== hash
    )
      throw new Error(`Artifact checksum mismatch: ${file}`);
  for (const item of plan.packages) await inspectPackage(directory, item);
  if (plan.stream === "data") {
    if (
      plan.source?.repository !== "mega-blastoise/pokemon-tcg-data" ||
      !/^[a-f0-9]{40}$/.test(plan.source.commit)
    )
      throw new Error(
        "Data source must be the explicitly pinned authoritative fork",
      );
    if (
      !plan.files["snapshot/manifest.json"] ||
      !plan.files["snapshot/assets/uploads.json"]
    )
      throw new Error("Data release is missing snapshot or asset evidence");
    const manifest = await snapshotManifest(directory, plan);
    const dataPackage = plan.packages[0];
    if (!dataPackage) throw new Error("Missing data package");
    const archive = inside(directory, dataPackage.file);
    // Outer artifact hashes alone do not prove that npm contains these same data files.
    for (const file of [manifest.database.path, "manifest.json"]) {
      const child = Bun.spawn(
        ["tar", "-xOf", archive, `package/data/${file}`],
        { stdout: "pipe", stderr: "pipe" },
      );
      const [bytes, error, exitCode] = await Promise.all([
        new Response(child.stdout).arrayBuffer(),
        new Response(child.stderr).text(),
        child.exited,
      ]);
      if (
        exitCode !== 0 ||
        createHash("sha256").update(new Uint8Array(bytes)).digest("hex") !==
          plan.files[`snapshot/${file}`]
      )
        throw new Error(
          `Packed data differs from verified snapshot: ${file}; ${error.trim()}`,
        );
    }
    const { work } = await snapshotAssetWork(
      resolve(directory, "snapshot"),
      await artifactLedger(directory, plan),
    );
    await verifyUploads(
      resolve(directory, "snapshot/assets"),
      isPreview(plan.version),
      work.pendingKeys,
    );
  }
  return plan;
}

/** Match source/builder versions and hashes before trusting a release-eligible snapshot.
 * A preview may carry an unapproved draft snapshot; its open issues stay in the packed manifest. */
async function snapshotManifest(
  directory: string,
  plan: ReleasePlan,
): Promise<SnapshotManifest> {
  const manifest = (await Bun.file(
    resolve(directory, "snapshot/manifest.json"),
  ).json()) as SnapshotManifest;
  if (
    manifest.schemaVersion !== 1 ||
    manifest.dataVersion !== plan.version ||
    !Array.isArray(manifest.issues) ||
    (!isPreview(plan.version) &&
      (manifest.releaseReady !== true || manifest.issues.length !== 0)) ||
    manifest.source.repository !== plan.source?.repository ||
    manifest.source.commit !== plan.source?.commit ||
    manifest.builder.commit !== plan.builderCommit ||
    manifest.builder.bunVersion !== PINNED_BUN ||
    !`${manifest.browser.baseUrl.replace(/\/$/, "")}/`.startsWith(
      `https://raw.githubusercontent.com/${manifest.source.repository}/${manifest.source.commit}/`,
    )
  )
    throw new Error(
      "Snapshot is not approved/release-ready or disagrees with pinned release identity",
    );
  const root = resolve(directory, "snapshot");
  // A valid GitHub hostname is insufficient: the URL must identify this exact fork commit.
  const browserManifestUrl = new URL(
    manifest.browser.manifestPath,
    manifest.browser.baseUrl,
  );
  if (
    browserManifestUrl.href !==
    `https://raw.githubusercontent.com/${manifest.source.repository}/${manifest.source.commit}/generated/v1/manifest.json`
  )
    throw new Error(
      "Browser manifest must resolve to the pinned generated/v1 manifest",
    );
  for (const [path, expected] of [
    [manifest.database.path, manifest.database.sha256],
    ["generated/v1/manifest.json", manifest.browser.manifestSha256],
    [manifest.assets.manifestPath, manifest.assets.manifestSha256],
  ]) {
    if (!path || !expected || (await digest(inside(root, path))) !== expected)
      throw new Error(`Snapshot referenced file checksum mismatch: ${path}`);
  }
  return manifest;
}

/** Validate immutable keys and local hashes before any asset upload is attempted.
 * Only a preview may ship without owned assets; it then keeps the source's upstream image URLs. */
async function verifyUploads(
  directory: string,
  allowEmpty = false,
  /** Hash only these keys' bytes; images of sealed sets are not in the artifact. */
  only?: ReadonlySet<string>,
): Promise<Upload[]> {
  const uploads = (await Bun.file(
    resolve(directory, "uploads.json"),
  ).json()) as Upload[];
  if (!Array.isArray(uploads) || (uploads.length === 0 && !allowEmpty))
    throw new Error("Owned asset upload inventory is missing/empty");
  const seen = new Set<string>();
  for (const entry of uploads) {
    if (
      !/^[a-f0-9]{64}$/.test(entry.sha256) ||
      !new RegExp(`^assets/sha256/${entry.sha256}\\.[a-z0-9]+$`).test(
        entry.key,
      ) ||
      !/^image\/(?:png|jpeg|webp|gif|avif|svg\+xml)$/.test(entry.contentType) ||
      seen.has(entry.key)
    )
      throw new Error(`Invalid/duplicate asset inventory entry: ${entry.key}`);
    seen.add(entry.key);
    if (only && !only.has(entry.key)) continue;
    if ((await digest(inside(directory, entry.file))) !== entry.sha256)
      throw new Error(`Asset bytes do not match hash: ${entry.key}`);
  }
  return uploads;
}

/** Split a data snapshot's uploads into sealed sets and pending keys using `ledger`. */
async function snapshotAssetWork(
  snapshot: string,
  ledger: AssetLedger,
  /** Group keys by set even when the ledger seals nothing (needed to seal sets). */
  withGroups = false,
): Promise<{
  work: AssetWork;
  groups: Map<string, string[]>;
  origin: string | null;
}> {
  const manifest = (await Bun.file(
    resolve(snapshot, "manifest.json"),
  ).json()) as SnapshotManifest;
  const uploads = (await Bun.file(
    resolve(snapshot, "assets/uploads.json"),
  ).json()) as Upload[];
  const origin = manifest.assets.origin?.replace(/\/$/, "") ?? null;
  // Without a usable ledger nothing is sealed, so the database need not be read.
  const sealing =
    origin !== null &&
    ledger.origin === origin &&
    Object.keys(ledger.sets).length > 0;
  const groups =
    origin && (sealing || withGroups)
      ? assetKeysBySet(inside(snapshot, manifest.database.path), origin)
      : new Map<string, string[]>();
  return {
    work: assetWork(
      groups,
      uploads.map((u) => u.key),
      ledger,
      origin,
    ),
    groups,
    origin,
  };
}

/** The ledger copied into a data artifact; artifacts without one seal nothing. */
async function artifactLedger(
  directory: string,
  plan: ReleasePlan,
): Promise<AssetLedger> {
  return plan.files[LEDGER_FILE]
    ? readLedger(inside(directory, LEDGER_FILE))
    : emptyLedger();
}

/** Require a clean tagged checkout that belongs to the configured release branch. */
async function verifySourceIdentity(stream: ReleaseStream, tag: string) {
  if (Bun.version !== PINNED_BUN)
    throw new Error(
      `Release preparation requires Bun ${PINNED_BUN}; found ${Bun.version}`,
    );
  if (
    (
      await command([
        "git",
        "status",
        "--porcelain",
        "--untracked-files=normal",
      ])
    ).stdout
  )
    throw new Error(
      "Builder checkout must be clean; commit/review source changes before release preparation",
    );
  const head = (await command(["git", "rev-parse", "HEAD"])).stdout;
  if ((await command(["git", "rev-parse", `${tag}^{commit}`])).stdout !== head)
    throw new Error("Release tag does not resolve to the checked-out commit");
  const branch = process.env.RELEASE_BRANCH ?? "main";
  if (!/^[a-zA-Z0-9._/-]+$/.test(branch) || branch.includes(".."))
    throw new Error("Invalid release branch");
  await command([
    "git",
    "merge-base",
    "--is-ancestor",
    head,
    `origin/${branch}`,
  ]);
  if (process.env.GITHUB_REF && process.env.GITHUB_REF !== `refs/tags/${tag}`)
    throw new Error("GitHub ref does not match release tag");
  parseReleaseTag(stream, tag);
  return head;
}

/** Read the reviewed code/data version pairing; this stream's entry must equal its tag.
 * Sibling `workspace:` ranges are stamped from the other stream's entry. */
export async function readPairing(
  root: string,
  stream: ReleaseStream,
  version: string,
): Promise<string> {
  const pairing = (await Bun.file(
    resolve(root, "release-pairing.json"),
  ).json()) as Partial<Record<ReleaseStream, string>>;
  const other: ReleaseStream = stream === "code" ? "data" : "code";
  if (pairing[stream] !== version)
    throw new Error(
      `release-pairing.json ${stream} is ${JSON.stringify(pairing[stream])}; commit ${version} there before tagging`,
    );
  const otherVersion = pairing[other];
  if (
    !otherVersion ||
    parseReleaseTag(
      other,
      `${other === "code" ? "tcg/v" : "tcg/data-v"}${otherVersion}`,
    ) !== otherVersion
  )
    throw new Error(`release-pairing.json ${other} must be a release version`);
  return otherVersion;
}

/** Stage, stamp, pack, and hash local artifacts; this never publishes them. */
async function prepare(options: {
  stream: ReleaseStream;
  tag: string;
  output: string;
  source?: string;
  snapshot?: string;
  notes: string;
}) {
  const root = process.cwd();
  const version = parseReleaseTag(options.stream, options.tag);
  const preview = isPreview(version);
  const builderCommit = await verifySourceIdentity(options.stream, options.tag);
  const otherVersion = await readPairing(root, options.stream, version);
  await mkdir(options.output, { recursive: true });
  // Everything the publish job needs is copied under this fresh handoff directory.
  const artifact = resolve(options.output, "artifact");
  await mkdir(artifact); // Each preparation has a fresh destination; never delete a previous release.
  let source: ReleasePlan["source"];
  if (options.stream === "data") {
    if (!options.source || !options.snapshot)
      throw new Error("Data preparation requires --source and --snapshot");
    source = (await Bun.file(
      resolve(root, "dataset-source.json"),
    ).json()) as NonNullable<ReleasePlan["source"]>;
    if (
      source.repository !== "mega-blastoise/pokemon-tcg-data" ||
      !/^[a-f0-9]{40}$/.test(source.commit)
    )
      throw new Error(
        "Data source must pin the authoritative fork's full commit SHA",
      );
    if (
      (
        await command(["git", "rev-parse", "HEAD"], {
          cwd: resolve(options.source),
        })
      ).stdout !== source.commit ||
      (
        await command(["git", "status", "--porcelain"], {
          cwd: resolve(options.source),
        })
      ).stdout
    )
      throw new Error(
        "Fork checkout must be clean and match dataset-source.json",
      );
    // The maintainer verifier checks that source and snapshot records match before packing.
    await command(
      [
        process.execPath,
        "packages/tools/dist/cli.js",
        "verify-snapshot",
        "--source",
        resolve(options.source),
        "--snapshot",
        resolve(options.snapshot),
        // A preview still proves source/snapshot parity; only the approval gates are skipped.
        ...(preview ? [] : ["--release-ready"]),
      ],
      { timeoutMs: 600_000 },
    );
    // Sealed sets' images are already in the bucket: neither hashed nor copied again.
    const ledger = await readLedger(resolve(root, LEDGER_FILE));
    const snapshot = resolve(options.snapshot);
    const { work } = await snapshotAssetWork(snapshot, ledger);
    await verifyUploads(resolve(snapshot, "assets"), preview, work.pendingKeys);
    const images = resolve(snapshot, "assets/sha256");
    await cp(snapshot, resolve(artifact, "snapshot"), {
      recursive: true,
      filter: (path) => {
        const rel = relative(images, path);
        if (!rel || rel.startsWith("..") || rel.includes(sep)) return true;
        return work.pendingKeys.has(`assets/sha256/${rel}`);
      },
    });
    await writeLedger(resolve(artifact, LEDGER_FILE), ledger);
    console.log(
      `Assets: ${work.sealedSets.length} sealed sets skipped; ${work.pendingSets.length} pending sets, ${work.pendingKeys.size} images to upload`,
    );
  }
  // Stamping edits copies, leaving the checked-out package versions unchanged.
  const staged = await stagePackages({
    root,
    output: resolve(options.output, "staged"),
    stream: options.stream,
    tag: options.tag,
    otherVersion,
  });
  if (options.stream === "data") {
    const dataPackage = staged[0];
    if (!dataPackage || !options.snapshot)
      throw new Error("Missing staged data package or snapshot");
    await mkdir(resolve(dataPackage, "data"), { recursive: true });
    for (const file of ["pokemon-data.sqlite3.db", "manifest.json"])
      await cp(
        resolve(options.snapshot, file),
        resolve(dataPackage, "data", file),
        { force: true },
      );
  }
  // Record the archives npm actually produced, not a prediction of their filenames or bytes.
  const packages: PackedPackage[] = [];
  for (const directory of staged) {
    const result = JSON.parse(
      (
        await command(
          [
            "npm",
            "pack",
            "--json",
            "--ignore-scripts",
            "--pack-destination",
            artifact,
          ],
          { cwd: directory },
        )
      ).stdout,
    ) as Array<{ name: string; version: string; filename: string }>;
    if (result.length !== 1)
      throw new Error("npm pack did not produce exactly one artifact");
    const item = result[0];
    if (!item) throw new Error("Missing packed artifact");
    const path = inside(artifact, item.filename);
    packages.push({
      name: item.name,
      version: item.version,
      file: basename(path),
      sha256: await digest(path),
      integrity: `sha512-${await digest(path, "sha512", "base64")}`,
    });
  }
  await cp(resolve(root, options.notes), resolve(artifact, "notes.md"));
  // Hash content first; the plan cannot include its own hash without a circular definition.
  const files = await fileHashes(artifact);
  const plan: ReleasePlan = {
    formatVersion: 1,
    stream: options.stream,
    tag: options.tag,
    version,
    builderCommit,
    packages,
    files,
    ...(source
      ? { source: { repository: source.repository, commit: source.commit } }
      : {}),
  };
  await Bun.write(
    resolve(artifact, "release-plan.json"),
    `${JSON.stringify(plan, null, 2)}\n`,
  );
  await Bun.write(
    resolve(artifact, "SHA256SUMS"),
    `${Object.entries({
      ...files,
      "release-plan.json": await digest(resolve(artifact, "release-plan.json")),
    })
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([file, hash]) => `${hash}  ${file}`)
      .join("\n")}\n`,
  );
  await verifyRelease(artifact);
  console.log(`Validated release artifacts: ${artifact}`);
}

/** Upload the pending images of new or changed sets; never overwrite or delete assets.
 * Each object is created with `If-None-Match: *` and its SHA-256, so S3 rejects wrong
 * bytes; a key that already exists is checked against its stored checksum instead.
 * CloudFront delivery is spot-checked with one image per pending set. */
export async function publishAssets(
  directory: string,
  pending: ReadonlySet<string>,
  samples: readonly string[],
) {
  const bucket = process.env.S3_BUCKET;
  const origin = process.env.ASSET_ORIGIN;
  if (
    !bucket ||
    !/^[a-z0-9][a-z0-9.-]+$/.test(bucket) ||
    !origin ||
    new URL(origin).protocol !== "https:" ||
    new URL(origin).pathname !== "/"
  )
    throw new Error("S3_BUCKET and HTTPS ASSET_ORIGIN are required");
  const entries = (await verifyUploads(directory, false, pending)).filter(
    (entry) => pending.has(entry.key),
  );
  const byKey = new Map(entries.map((entry) => [entry.key, entry]));
  const upload = async (entry: Upload) => {
    // S3 checksum headers use base64; canonical asset keys keep the same digest in hex.
    const checksum = Buffer.from(entry.sha256, "hex").toString("base64");
    const created = await command(
      [
        "aws",
        "s3api",
        "put-object",
        "--bucket",
        bucket,
        "--key",
        entry.key,
        "--body",
        inside(directory, entry.file),
        "--content-type",
        entry.contentType,
        "--cache-control",
        "public, max-age=31536000, immutable",
        "--checksum-algorithm",
        "SHA256",
        "--checksum-sha256",
        checksum,
        "--metadata",
        `sha256=${entry.sha256}`,
        "--if-none-match",
        "*",
      ],
      { allowFailure: true },
    );
    if (created.exitCode === 0) return "created";
    if (!/\b(?:412|PreconditionFailed)\b/.test(created.stderr))
      throw new Error(`Asset upload failed: ${entry.key}: ${created.stderr}`);
    // Already there (an earlier run or a shared image): its stored bytes must match.
    const existing = await command(
      [
        "aws",
        "s3api",
        "head-object",
        "--bucket",
        bucket,
        "--key",
        entry.key,
        "--checksum-mode",
        "ENABLED",
        "--output",
        "json",
      ],
      { allowFailure: true },
    );
    if (existing.exitCode !== 0)
      throw new Error(`Cannot verify existing asset: ${entry.key}`);
    const metadata = JSON.parse(existing.stdout) as {
      ChecksumSHA256?: string;
      ContentType?: string;
      Metadata?: { sha256?: string };
    };
    if (
      metadata.ChecksumSHA256 !== checksum ||
      metadata.ContentType !== entry.contentType ||
      metadata.Metadata?.sha256 !== entry.sha256
    )
      throw new Error(`Existing immutable asset differs: ${entry.key}`);
    return "existing";
  };
  let created = 0;
  let done = 0;
  const queue = [...entries];
  const worker = async () => {
    for (let entry = queue.shift(); entry; entry = queue.shift()) {
      if ((await upload(entry)) === "created") created++;
      if (++done % 500 === 0)
        console.log(`Assets: ${done}/${entries.length} uploaded or present`);
    }
  };
  await Promise.all(Array.from({ length: 16 }, worker));
  // New objects can take time to become visible at the edge.
  for (const key of samples) {
    const entry = byKey.get(key);
    if (!entry) continue;
    let verified = false;
    for (let attempt = 0; attempt < 5 && !verified; attempt++) {
      const response = await fetch(new URL(entry.key, origin), {
        signal: AbortSignal.timeout(30_000),
      });
      if (response.ok) {
        if (
          createHash("sha256")
            .update(new Uint8Array(await response.arrayBuffer()))
            .digest("hex") !== entry.sha256
        )
          throw new Error(`CloudFront asset checksum mismatch: ${entry.key}`);
        verified = true;
      } else if (
        response.status !== 404 &&
        response.status !== 403 &&
        response.status < 500
      )
        throw new Error(`CloudFront asset request failed: ${response.status}`);
      else if (attempt < 4) await Bun.sleep(1000 * (attempt + 1));
    }
    if (!verified)
      throw new Error(`CloudFront asset unavailable: ${entry.key}`);
  }
  console.log(
    `Assets: ${created} created, ${entries.length - created} already present; ${samples.length} checked through CloudFront`,
  );
}

/** Publish only verified archives; require the matching Actions identity and upload assets first. */
async function publish(directory: string, execute: boolean) {
  const plan = await verifyRelease(directory);
  const preview = isPreview(plan.version);
  // npm requires a dist-tag for prereleases; previews must never move `latest`.
  const distTag = preview ? ["--tag", "preview"] : [];
  // Provenance needs a CI identity; local previews publish without it.
  const provenance = preview ? [] : ["--provenance"];
  if (!execute) {
    console.log(
      JSON.stringify(
        {
          dryRun: true,
          tag: plan.tag,
          preview,
          assetsFirst: plan.stream === "data",
          commands: plan.packages.map((item) => [
            "npm",
            "publish",
            item.file,
            "--access",
            "public",
            ...provenance,
            ...distTag,
            "--ignore-scripts",
          ]),
        },
        null,
        2,
      ),
    );
    return;
  }
  // Previews are published from a maintainer machine with NPM_TOKEN; 1.0+ only from tag CI via OIDC.
  if (preview) {
    if (process.env.GITHUB_ACTIONS === "true")
      throw new Error("Preview releases are published locally, not from CI");
    if (!process.env.NPM_TOKEN)
      throw new Error("Preview publication requires NPM_TOKEN");
  } else if (
    process.env.GITHUB_ACTIONS !== "true" ||
    process.env.GITHUB_REF !== `refs/tags/${plan.tag}` ||
    process.env.GITHUB_SHA !== plan.builderCommit ||
    !process.env.ACTIONS_ID_TOKEN_REQUEST_URL ||
    process.env.NODE_AUTH_TOKEN ||
    process.env.NPM_TOKEN
  )
    throw new Error(
      "Publication requires the matching GitHub tag job with trusted OIDC; long-lived npm tokens are not accepted",
    );
  const [major = 0, minor = 0, patch = 0] = (
    await command(["npm", "--version"])
  ).stdout
    .split(".")
    .map(Number);
  if (
    !preview &&
    (![major, minor, patch].every(Number.isInteger) ||
      major < 11 ||
      (major === 11 && (minor < 5 || (minor === 5 && patch < 1))))
  )
    throw new Error("Trusted publishing requires npm >=11.5.1");
  // Identical published versions make retries safe; differing existing bytes stop the release.
  const pending: PackedPackage[] = [];
  for (const item of plan.packages) {
    const response = await command(
      [
        "npm",
        "view",
        `${item.name}@${item.version}`,
        "dist.integrity",
        "--json",
        "--registry",
        REGISTRY,
      ],
      { allowFailure: true },
    );
    if (response.exitCode === 0) {
      if (JSON.parse(response.stdout) !== item.integrity)
        throw new Error(
          `${item.name}@${item.version} already exists with different bytes`,
        );
    } else if (/\bE404\b/.test(response.stderr + response.stdout))
      pending.push(item);
    else
      throw new Error(
        `Registry preflight failed: ${response.stderr || response.stdout}`,
      );
  }
  if (plan.stream === "data") {
    const manifest = await snapshotManifest(directory, plan);
    const ledger = await artifactLedger(directory, plan);
    const { work, groups, origin } = await snapshotAssetWork(
      resolve(directory, "snapshot"),
      ledger,
      true,
    );
    const uploads = await verifyUploads(
      resolve(directory, "snapshot/assets"),
      preview,
      work.pendingKeys,
    );
    // A preview without owned assets has nothing to upload and references upstream images.
    if (uploads.length > 0) {
      if (
        manifest.assets.origin?.replace(/\/$/, "") !==
        process.env.ASSET_ORIGIN?.replace(/\/$/, "")
      )
        throw new Error("ASSET_ORIGIN disagrees with the validated snapshot");
      console.log(
        `Assets: ${work.sealedSets.length} sealed sets skipped; uploading ${work.pendingKeys.size} images for ${work.pendingSets.length} sets`,
      );
      if (work.pendingKeys.size > 0) {
        // One image per pending set, plus one image no set references, if any.
        const assigned = new Set([...groups.values()].flat());
        const samples = [
          ...work.pendingSets.map((id) => groups.get(id)?.[0]),
          [...work.pendingKeys].find((key) => !assigned.has(key)),
        ].filter((key): key is string => !!key && work.pendingKeys.has(key));
        await publishAssets(
          resolve(directory, "snapshot/assets"),
          work.pendingKeys,
          samples,
        );
      }
      // Record the newly uploaded sets so the next release skips them; commit this file.
      if (origin && work.pendingSets.length > 0) {
        const path = resolve(process.env.ASSET_LEDGER ?? LEDGER_FILE);
        const current = await readLedger(path);
        await writeLedger(
          path,
          sealSets(current, groups, work.pendingSets, plan.tag, origin),
        );
        console.log(
          `Sealed ${work.pendingSets.length} sets in ${path}; commit it so the next release skips them`,
        );
      }
    }
  }
  // The token stays in the environment: npm expands ${NPM_TOKEN} from this throwaway config.
  const npmConfig = preview
    ? await mkdtemp(join(tmpdir(), "tcg-preview-npmrc-"))
    : undefined;
  try {
    const userconfig: string[] = [];
    if (npmConfig) {
      const file = join(npmConfig, ".npmrc");
      await Bun.write(file, `//registry.npmjs.org/:_authToken=\${NPM_TOKEN}\n`);
      userconfig.push("--userconfig", file);
    }
    for (const item of pending)
      await command([
        "npm",
        "publish",
        inside(directory, item.file),
        "--registry",
        REGISTRY,
        "--access",
        "public",
        ...provenance,
        ...distTag,
        ...userconfig,
        "--ignore-scripts",
      ]);
  } finally {
    if (npmConfig) await rm(npmConfig, { recursive: true, force: true });
  }
  console.log(
    `Published/verified ${plan.tag}; prior assets and snapshots were retained.`,
  );
}

// Preparation and publication are separate opt-ins: --write stages, --execute publishes.
if (import.meta.main) {
  try {
    const { values, positionals } = parseArgs({
      args: Bun.argv.slice(2),
      allowPositionals: true,
      options: {
        tag: { type: "string" },
        output: { type: "string" },
        source: { type: "string" },
        snapshot: { type: "string" },
        directory: { type: "string" },
        notes: { type: "string", default: "docs/releases.md" },
        write: { type: "boolean", default: false },
        execute: { type: "boolean", default: false },
      },
    });
    const action = positionals[0];
    if (action === "prepare") {
      const stream = positionals[1];
      if (
        (stream !== "code" && stream !== "data") ||
        !values.tag ||
        positionals.length !== 2
      )
        throw new Error(
          "Usage: release.ts prepare code|data --tag TAG [--source FORK --snapshot DIR] [--output DIR] [--notes FILE] [--write]",
        );
      const version = parseReleaseTag(stream, values.tag);
      const output = resolve(values.output ?? `.release/${stream}-${version}`);
      if (!values.write)
        console.log(
          JSON.stringify(
            {
              dryRun: true,
              stream,
              tag: values.tag,
              output,
              packages: releasePackages(stream),
              requiresBun: PINNED_BUN,
              source: values.source,
              snapshot: values.snapshot,
            },
            null,
            2,
          ),
        );
      else
        await prepare({
          stream,
          tag: values.tag,
          output,
          notes: values.notes,
          ...(values.source ? { source: values.source } : {}),
          ...(values.snapshot ? { snapshot: values.snapshot } : {}),
        });
    } else if (
      (action === "verify" || action === "publish") &&
      values.directory &&
      positionals.length === 1
    ) {
      const directory = resolve(values.directory);
      if (action === "verify")
        console.log(JSON.stringify(await verifyRelease(directory), null, 2));
      else await publish(directory, values.execute);
    } else if (
      action === "seal-assets" &&
      values.directory &&
      positionals.length === 1
    ) {
      // Seeds the ledger from a data artifact whose publish already uploaded and
      // verified every image; it does not contact S3.
      const directory = resolve(values.directory);
      const plan = await verifyRelease(directory);
      if (plan.stream !== "data") throw new Error("Not a data artifact");
      const { groups, origin } = await snapshotAssetWork(
        resolve(directory, "snapshot"),
        emptyLedger(),
        true,
      );
      if (!origin) throw new Error("Snapshot has no owned asset origin");
      const path = resolve(process.env.ASSET_LEDGER ?? LEDGER_FILE);
      const next = sealSets(
        await readLedger(path),
        groups,
        [...groups.keys()],
        plan.tag,
        origin,
      );
      if (values.write) await writeLedger(path, next);
      console.log(
        `${values.write ? "Sealed" : "Would seal (dry run; add --write)"} ${groups.size} sets from ${plan.tag} in ${path}`,
      );
    } else
      throw new Error(
        "Usage: release.ts prepare|verify|publish|seal-assets (preparation, publication and sealing are dry runs unless --write/--execute)",
      );
  } catch (error) {
    console.error(error instanceof Error ? error.message : error);
    process.exitCode = 1;
  }
}
