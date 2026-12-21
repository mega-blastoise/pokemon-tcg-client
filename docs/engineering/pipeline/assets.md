---
title: Owned Assets
description: Content-addressed image acquisition, verification, URL rewriting, and publication.
order: 6
---

Card images, set symbols, and logos must be served from **owned, immutable** hosting: private S3 behind CloudFront OAC. Image bytes never go into Git or npm.

## Asset manifest

```ts
interface AssetManifest {
  schemaVersion: 1;
  origin: string | null;                 // e.g. "https://dxxxx.cloudfront.net"
  review: { approved; reviewedBy; reviewedAt };
  entries: AssetEntry[];                 // acquired + checked
  missing: string[];                     // source URLs not yet acquired
}
interface AssetEntry {
  sourceUrl: string;                     // original provider URL (provenance)
  key: string;                           // "assets/sha256/<hash>.<ext>"
  file: string;                          // relative path in the assets dir
  sha256: string; contentType: string;
  published: { url; sha256; verifiedAt } | null;
}
```

Keys match `^assets/sha256/<64-hex>\.(png|jpg|webp|gif|avif)$`. Formats are detected from **magic bytes**, never from the URL or `Content-Type`. Changed bytes produce a new key, so an existing URL never changes content.

## `prepareAssets({ baseline, outputDir, allowNetwork, origin? })`

- Collects `requiredAssetUrls(baseline)`: the deduplicated, present image, symbol, and logo URLs.
- Reuses already checked local bytes and re-verifies each against its hash and format.
- Fetches missing URLs **only** when `--acquire` is passed. A URL the provider reports as gone (HTTP 404/410) is skipped and stays in `missing`, so the run continues and readiness still reports it; any other failure stops the run. Responses are read as a stream with a size limit, enforced even when `Content-Length` is missing or wrong, and the format is checked from the bytes.
- Checkpoints atomically every 32 downloads and on failure. A retry resumes the remaining URLs, and a successful download is kept even if the next one fails.
- Resets `review.approved` when the inventory, origin, or bytes change.
- Writes `assets/manifest.json` and a deduplicated `assets/uploads.json` (`{ key, file, sha256, contentType }[]`).

`safeAssetFile` keeps every manifest path inside its directory, including symlink targets. `normalizeAssetOrigin` accepts only a pure `https://host[:port]` origin with no path, query, or credentials.

## Build-time behavior

`buildSnapshot` never fetches. It copies checked bytes into `staging/assets`, rewrites URLs for mapped entries, and raises issues for unmapped or `null` required images.

## Publication (release job only)

In `scripts/release.ts publish --execute` for data:

1. Compare the snapshot's images, grouped by set, with the [asset ledger](#asset-ledger). Sealed sets are skipped.
2. For each image of a pending set, `put-object` with `--checksum-sha256`, `--cache-control`, `--metadata sha256=…`, and `--if-none-match '*'`, 16 at a time. S3 rejects bytes that don't match the checksum and never overwrites. If the key already exists (`412`), `head-object --checksum-mode ENABLED` must report a matching base64 `ChecksumSHA256`, `ContentType`, and `Metadata.sha256`.
3. Fetch one image per pending set **through CloudFront** and hash it against the accepted bytes.
4. Write the updated ledger, then publish the npm data package.

## Asset ledger

`assets-ledger.json`, committed at the repository root, records every set whose images a release has uploaded and verified:

```ts
{
  schemaVersion: 1,
  origin: "https://dxxxx.cloudfront.net",
  sets: { [setId]: { release: "tcg/data-v…", keys: number, digest: "<sha256 of sorted keys>" } },
  last: { release: string, sets: string[] } | null,   // what the latest release added
}
```

`scripts/asset-ledger.ts` groups the snapshot's owned image URLs by set from its SQLite database (`cards.data.images`, `sets.data.images`). A set is **sealed** when the ledger has it with the same key count and digest. A sealed set's images are not hashed, copied into the release artifact, uploaded, or fetched. A new set, a sealed set whose images changed, and any image no set references are pending. A ledger recorded for a different origin seals nothing.

`prepare` copies the committed ledger into the artifact, where the artifact hash list covers it, so `verify` and `publish` make the same decision. `publish` writes the updated ledger to the working directory (or `ASSET_LEDGER`) for a follow-up commit. `release.ts seal-assets --directory ARTIFACT [--write]` seeds it from an artifact that was already published; the committed ledger was seeded from data preview.3.

Why: images are content-addressed and never overwritten, so a verified set cannot change in place. Before the ledger, each publish re-checked all ~41,500 images with a spawned `aws` call and a full CloudFront download, and preparation hashed and copied the 17 GB again. Preview.2's first upload took about six hours, and preview.3's re-check took hours with no new image.

The publisher IAM role has no delete permission. Objects are served with one-year immutable caching and read-only CORS. No invalidations are needed, because new bytes get new URLs.

`tcg-tools assets --verify-published --asset-manifest FILE` performs the same CloudFront verification ad hoc.

## Current state

The CloudFormation stack is deployed. Data preview.2 uploaded and verified 41,465 images for 176 sets, reviewed per set with contact sheets. Delta Reign (`me6`, added in preview.3) and 105 images that are gone upstream still use upstream URLs. `.local/asset-plan/` holds the acquisition inventory. See [Status & Priorities](/more/assessment).
