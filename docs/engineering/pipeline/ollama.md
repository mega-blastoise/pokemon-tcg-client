---
title: Ollama Extraction
description: Local-only vision extraction of printed fields, evidence retention, scoring, and the qualification gate.
order: 7
---

When structured sources leave printed text missing, a **local** Ollama vision model, targeting the owner's DGX Spark, can draft it. Output is always a draft with evidence and never an accepted record. Snapshot builds never call a model.

## Configuration

```ts
ollamaConfigSchema = {
  endpoint: URL,              // local/private only (see below)
  model: string,              // tag, for display — NOT a pin
  digest: "sha256:<64-hex>",  // the actual pin, checked against the server
  quantization: string,
  ollamaVersion: string,
  seed = 0, numPredict = 4096, numCtx = 8192, timeoutMs = 180000,
  environment: { machine, driver, runtime },
}
```

`validateLocalEndpoint` accepts only a bare `http(s)` origin (path `/`, with no query, fragment, or credentials) whose host is `localhost`, `::1`, an IPv6 ULA (`fc…`/`fd…`), a `*.local` or `*.lan` name, or an IPv4 address in `10/8`, `127/8`, `192.168/16`, `172.16/12`, or `100.64/10`. Requests use `redirect: "error"`, so a hosted fallback cannot occur. `examples/ollama.config.json` holds placeholders, not a recommendation.

## `inspectOllama(config)`

This queries the server **without pulling**. It confirms that the installed model's digest and quantization match, that the model has vision capability, and that the Ollama version matches.

## `extractPrintedFields({ config, imagePath, cacheDir, context, repeat? })`

- **Context** (`cardId`, `setId`, `sourceCommit`) is supplied from the import. The model is never asked for identity, dates, totals, or legality.
- `EXTRACTION_PROMPT` asks for visible printed fields only. Output is constrained by `extractionJsonSchema`, which is `z.toJSONSchema(printedFieldsSchema)`. That schema includes `unreadableFields[]`.
- Inspection runs **before and after** the request, to catch a model swap mid-run.
- Persisted to the cache: original bytes and their hash, the config hash (`ollamaConfigHash` covers settings, prompt, schema, and pipeline), fixed generation settings, the raw response, the parsed candidate, validation issues, errors, and a correction placeholder.
- Identical inputs reuse cached output. `--repeat` records a separate run for repeatability studies. A failed attempt is preserved when retried.

## Qualification

`score --runs FILE` compares manually checked expected fields against actual output. It returns metrics with `qualified: false`, always. It cannot approve anything.

Bulk extraction (`extract-batch`) runs only with a **qualification receipt**:

```ts
qualificationSchema = {
  schemaVersion: 1, configHash, approved: true, reviewedBy, reviewedAt /* ISO + tz */,
  corpusHash, corpusSize /* ≥ 45 */,
  criteria: { minSchemaSuccess, minCriticalAccuracy, minRepeatability, maxCorrectionSeconds },
  observed: { schemaSuccess, criticalAccuracy, repeatability, correctionSeconds },
  reportPath, limitations[],
}
```

`requireQualification` requires that `configHash` matches the exact config, `approved` is true, and every observed metric meets its criterion. Batch inputs are processed **serially**, so concurrency stays within what was qualified.

> [!WARNING]
> No model has been qualified. The corpus of about 50 checked cards, the warm, cold, restart, and concurrency runs, and the pass/fail criteria are all still to be done. The structured and manual path works without any model.
