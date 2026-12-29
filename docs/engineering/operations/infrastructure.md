---
title: Infrastructure
description: The parameterized S3 + CloudFront OAC + OIDC CloudFormation template for owned assets.
order: 3
---

`infra/assets.cfn.json` (about 410 lines) is the only infrastructure. It is parameterized, so no account IDs, ARNs, bucket names, or domains are hard-coded. Nothing in CI or the helpers deploys it.

## Resources

| Resource | Purpose |
| --- | --- |
| `AWS::S3::Bucket` | Private, public access blocked, **versioned**, `DeletionPolicy: Retain` |
| `AWS::S3::BucketPolicy` | Lets CloudFront OAC (matched by `AWS:SourceArn`) read `assets/*` only, and denies non-TLS access. Private `staging/` evidence is never served |
| `AWS::CloudFront::OriginAccessControl` | SigV4 OAC to the bucket |
| `AWS::CloudFront::Distribution` | Public HTTPS delivery of `assets/*` |
| `AWS::CloudFront::CachePolicy` | Default and max TTL of 31,536,000 s (one year) |
| `AWS::CloudFront::OriginRequestPolicy` | Minimal forwarding |
| `AWS::CloudFront::ResponseHeadersPolicy` | Permissive **read-only** CORS for browser image loads |
| `AWS::IAM::Role` | GitHub OIDC publisher role, trusted only for the configured repo and environment (or an `ExactOIDCSubject`). Grants `s3:PutObject` (conditional create), `s3:GetObject`, and `s3:ListBucket` on the asset prefix. **No delete** |
| `AWS::Route53::RecordSet` ×2 (A, AAAA) | Optional aliases when a hosted zone and an ACM certificate (us-east-1) are supplied |

## Parameters

`BucketName`, `GitHubOwner`, `GitHubRepository`, `GitHubEnvironment`, `GitHubOIDCProviderArn` (an **existing** provider), `ExactOIDCSubject` (optional, overrides the derived subject), and optionally `DomainName`, `CertificateArn` (ACM in us-east-1), and `HostedZoneId`.

## Operational rules

- **Never** run `aws s3 sync --delete` or add lifecycle expiration on `assets/`. Old snapshots reference old hashes forever.
- No CloudFront invalidations are needed, because every new byte sequence has a new key.
- After deployment, set `ASSET_ORIGIN` to the distribution's HTTPS origin output. It must equal the origin recorded in the accepted asset manifest.
- Evidence under `staging/` follows its own retention, separate from public assets.
