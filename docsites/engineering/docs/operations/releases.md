---
title: Releases
description: Two tag streams, version stamping, the exact-artifact handoff, and publication order.
---

# Releases

The detailed runbook is `docs/releases.md` in the repo. This page explains the *mechanics* a maintainer needs in order to change them safely.

## Streams

| | Code | Data |
| --- | --- | --- |
| Tag | `tcg/vX.Y.Z` | `tcg/data-vX.Y.Z` |
| Packages | `@johto-ai/tcg-client`, `@johto-ai/tcg-tools` | `@johto-ai/tcg-data` |
| Workflow | `release-code.yml` | `release-data.yml` |
| Extra inputs | none | `dataset-source.json` fork pin plus `assetBundle` artifact pin |

Tag grammar is strict: no leading zeros and no prereleases (tested in `tests/release.test.ts`). Neither the workflows nor the helpers create tags.

## Version stamping (`scripts/stamp-release.ts`)

Source `package.json` files stay `0.0.0`. Stamping copies each package into a fresh staging directory, then:

- sets `version` from the tag;
- rewrites `workspace:*` dependencies. A **cross-stream** workspace dependency requires `--other-version`, because the data version is never derived from a code tag;
- strips lifecycle scripts;
- keeps only `dist`, the README, notices, and, for data, the verified `.db` and `manifest.json`. No sourcemaps.

The client declares `peerDependencies: { "@johto-ai/tcg-data": "^1.0.0" }` (optional) and the data package declares the reverse, so compatibility is a deliberate semver statement. The **runtime** compatibility gate is `SCHEMA_VERSION`.

## `scripts/release.ts`

About 810 lines with three subcommands, all **dry-run** (print plan) unless their write or execute flag is given:

| Subcommand | Does |
| --- | --- |
| `prepare code\|data --tag T [--output DIR --write]` | Validates that the tag is at HEAD, HEAD is reachable from `origin/main` (or `RELEASE_BRANCH`), the builder tree is clean, and Bun is pinned. Stamps and packs into `DIR/artifact/`: `.tgz` files, `release-plan.json`, `SHA256SUMS`, notes. For data, it re-runs readiness, copies the verified snapshot, and checks that the packed DB and manifest are the verified bytes. Refuses to overwrite an existing directory. |
| `verify --directory DIR` | Independently re-hashes and inspects every tarball and package identity. Rejects out-of-root references and tampering. |
| `publish --directory DIR [--execute]` | Re-verifies. Registry preflight: an identical existing version is OK for retries, while a differing one stops publication. For data, publishes and verifies assets **first**. Then runs `npm publish` per tarball. Refuses outside a matching GitHub Actions OIDC context. |

## Workflow shape

```text
build job (no publish credentials)            production environment job (protected, tag-restricted)
──────────────────────────────────            ─────────────────────────────────────────────────────
checkout @ tag, pinned Bun, frozen install    download artifact
check · test · build                          release.ts publish (plan)
[data] validate tag + fork pin                release.ts publish --execute
[data] download pinned asset artifact         [data] S3 conditional put → CloudFront hash check
[data] test:catalog · smoke                   npm publish (trusted publishing / OIDC, npm 11.5.1)
[data] build snapshot ×2, compare bytes       GitHub release metadata (only after success)
prepare --write → upload artifact
[code] separate smoke job on exact tarballs
```

Code publication is **two** npm operations, not an atomic transaction. A failure after the first package publishes is reported, and the same artifact can be retried, because identical integrity is accepted.

## Setup still required (none of it exists yet)

1. The GitHub repo, protected `main`, protected tag patterns, and a `production` environment restricted to those tags with approval.
2. npm trusted publishers for all three packages, plus initial scope ownership and bootstrap.
3. A deployed CloudFormation stack ([Infrastructure](/operations/infrastructure)), the repository variable `ASSET_ORIGIN`, and environment variables `AWS_REGION`, `AWS_ROLE_TO_ASSUME`, `S3_BUCKET`, and `ASSET_ORIGIN`.
4. Reviewed accepted asset bytes uploaded as a workflow artifact, pinned in `dataset-source.json.assetBundle` (`runId`, `artifactId`, `manifestSha256`). GitHub artifact retention is 30 days, so re-pin before tagging if the artifact expired.
5. Human-written release notes in `docs/releases.md`, which are carried into the artifact.
