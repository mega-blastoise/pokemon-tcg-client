---
title: Releases
description: Two tag streams, version stamping, the exact-artifact handoff, and publication order.
order: 2
---

The detailed runbook is `docs/releases.md` in the repo. This page explains the *mechanics* a maintainer needs in order to change them safely.

## Streams

| | Code | Data |
| --- | --- | --- |
| Tag | `tcg/vX.Y.Z` | `tcg/data-vX.Y.Z` |
| Packages | `@johto-ai/tcg-client`, `@johto-ai/tcg-tools`, `@johto-ai/decklist` | `@johto-ai/tcg-data` |
| Workflow | `release-code.yml` | `release-data.yml` |
| Extra inputs | none | `dataset-source.json` fork pin, `assetBundle` artifact pin (1.0 only), `assets-ledger.json` |

Tag grammar is strict: no leading zeros, and the only prerelease is `-preview.N` below 1.0 (tested in `tests/release.test.ts`). Neither the workflows nor the helpers create tags.

## Previews

Until 1.0, releases are previews: `tcg/v0.Y.Z-preview.N` and `tcg/data-v0.Y.Z-preview.N`, published under npm's `preview` dist-tag. `npm publish --tag preview` doesn't move `latest`, so after each publish a maintainer runs `npm dist-tag add <pkg>@<version> latest` to keep a plain install current. Previews are published from a maintainer machine with `NPM_TOKEN`, never from CI, and carry no provenance. A preview skips only the 1.0 acceptance gates: its snapshot is built without `--release-ready`, keeps `releaseReady: false` and its `issues`, and needs no `assetBundle` pin. Consumers pass `allowDraft: true`.

| Released | Code | Data | Notes |
| --- | --- | --- | --- |
| 2026-12-03 | `0.1.0-preview.1` | `0.1.0-preview.1` | All four packages; upstream image URLs |
| 2026-12-15 | | `0.1.0-preview.2` | Same data, images from the owned CloudFront origin |
| 2026-12-17 | `0.1.0-preview.2` | | Decklist: `30C` lines, name-only TCG Live lines, `unparsed`, `parsePtcglLine`; tools skip 404/410 images |
| 2026-12-18 | | `0.1.0-preview.3` | Adds Delta Reign (`me6`): 177 sets, 20,776 cards |
| 2026-12-29 | | `0.1.0-preview.4` | Same cards; pins fork commit `0f472de`, whose browser files are published |

`release-pairing.json` records which code and data versions belong together. Stamping uses it for the cross-stream peer ranges, and `prepare` refuses a tag that doesn't match it.

## Version stamping (`scripts/stamp-release.ts`)

Source `package.json` files stay `0.0.0`. Stamping copies each package into a fresh staging directory, then:

- sets `version` from the tag;
- rewrites `workspace:*` dependencies. A **cross-stream** workspace dependency takes the other stream's version from `release-pairing.json` (or `--other-version`), because the data version is never derived from a code tag;
- strips lifecycle scripts;
- keeps only `dist`, the README, notices, and, for data, the verified `.db` and `manifest.json`. No sourcemaps.

The client declares an optional peer on `@johto-ai/tcg-data` (`^0.1.0-preview.2` in code preview.2) and the data package declares the reverse, so compatibility is a deliberate semver statement. The **runtime** compatibility gate is `SCHEMA_VERSION`.

## `scripts/release.ts`

About 1,000 lines with four subcommands, all **dry-run** (print plan) unless their write or execute flag is given:

| Subcommand | Does |
| --- | --- |
| `prepare code\|data --tag T [--output DIR --write]` | Validates that the tag is at HEAD, HEAD is reachable from `origin/main` (or `RELEASE_BRANCH`), the builder tree is clean, and Bun is pinned. Stamps and packs into `DIR/artifact/`: `.tgz` files, `release-plan.json`, `SHA256SUMS`, notes. For data, it re-runs readiness, copies the verified snapshot and the committed asset ledger, and checks that the packed DB and manifest are the verified bytes. Only images of sets the ledger hasn't sealed are hashed and copied. Refuses to overwrite an existing directory. |
| `verify --directory DIR` | Independently re-hashes and inspects every tarball and package identity. Rejects out-of-root references and tampering. |
| `publish --directory DIR [--execute]` | Re-verifies. Registry preflight: an identical existing version is OK for retries, while a differing one stops publication. For data, uploads the images of unsealed sets **first**, spot-checks CloudFront, and writes the updated ledger. Then runs `npm publish` per tarball. A 1.0 publish refuses outside a matching GitHub Actions OIDC context; a preview refuses inside CI and needs `NPM_TOKEN`. |
| `seal-assets --directory DIR [--write]` | Seeds `assets-ledger.json` from an already-published data artifact. Does not contact S3. |

## Workflow shape

```text
build job (no publish credentials)            production environment job (protected, tag-restricted)
──────────────────────────────────            ─────────────────────────────────────────────────────
checkout @ tag, pinned Bun, frozen install    download artifact
check · test · build                          release.ts publish (plan)
[data] validate tag + fork pin                release.ts publish --execute
[data] download pinned asset artifact         [data] S3 conditional put (unsealed sets) → CloudFront spot check
[data] test:catalog · smoke                   npm publish (trusted publishing / OIDC, npm 11.5.1)
[data] build snapshot ×2, compare bytes       GitHub release metadata (only after success)
prepare --write → upload artifact
[code] separate smoke job on exact tarballs
```

Code publication is **two** npm operations, not an atomic transaction. A failure after the first package publishes is reported, and the same artifact can be retried, because identical integrity is accepted.

## Setup still required for 1.0

The repository, its CI, the npm scope and packages, and the asset stack exist. Still needed:

1. Protected `main` and tag patterns, and a `production` environment restricted to those tags with approval.
2. npm trusted publishers for the four packages.
3. The repository variable `ASSET_ORIGIN`, and environment variables `AWS_REGION`, `AWS_ROLE_TO_ASSUME`, `S3_BUCKET`, and `ASSET_ORIGIN` for the deployed stack ([Infrastructure](/operations/infrastructure)).
4. Reviewed accepted asset bytes uploaded as a workflow artifact, pinned in `dataset-source.json.assetBundle` (`runId`, `artifactId`, `manifestSha256`). GitHub artifact retention is 30 days, so re-pin before tagging if the artifact expired.
5. Human-written release notes in `docs/releases.md`, which are carried into the artifact.
