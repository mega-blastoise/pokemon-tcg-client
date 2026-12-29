---
title: Extension Recipes
description: Checklists for the most common changes, with every file that must move together.
order: 1
---

Most changes in this repo cross package boundaries, and the cross-runtime parity tests catch a missed file only if a test covers it. Each recipe lists **everything** that must change together.

## Add a card filter

Example: `artist`, exact match.

1. **Query schema.** Add `artist: filter.optional()` to `cardQuerySchema` in `packages/client/src/query.ts`. `CardQuery` and `NormalizedCardQuery` update automatically.
2. **Search entry, if the value is not already indexed.** Filters run against `SearchEntry`, not `Card`. Add `artist` to `searchEntrySchema` (`schema.ts`) and to `toSearchEntry`. **This changes the built artifacts**, so it needs a data rebuild. Old data with new code fails the browser's index-to-record re-derivation check.
3. **JS matcher.** Add the clause to `matchesCard`.
4. **SQL plan.** Add the matching `add("artist = ?", query.artist)` to `cardSqlPlan`. If the value needs a column, add it to `SQLITE_SCHEMA` (`sqlite-schema.ts`) **and** to the `INSERT INTO cards` column list in `tools/src/snapshot.ts` `buildSnapshot`, plus the comparison in `verifySnapshot`.
5. **Tests.** Add a case to the shared parity queries in `packages/client/test-runtime.test.ts` and to the 15 query cases in `scripts/audit-baseline.ts`.
6. **Surface it.** Optionally add it to the agent's `search_cards` input schema (`packages/agent/src/tools.ts`) and update the consumer docs (`docsites/guide/docs/reference/queries.mdx`).

> [!WARNING]
> If you change `toSearchEntry` or the SQL columns, the new client cannot read old snapshots. Decide whether that requires a `SCHEMA_VERSION` bump. It does whenever a released data package would otherwise fail validation against new code.

## Add a field to `Card`

1. **Normalizer:** add the raw key to `CARD_FIELDS` and map it in `normalizeCard` (`tools/src/normalize.ts`). Unknown raw fields already fail, which is often how you discover this need.
2. **Schema:** add it to `cardSchema`. Use `.nullable()` for an absent value and *never* invent a default.
3. **Version:** because the schemas are `.strict()`, an old client rejects records with the new key, so this is a breaking data change. Bump `SCHEMA_VERSION`, release the code first, then data.
4. **Printed field?** If it is required printed information, add it to `missingPrintedFields` in `inventory.ts` (receipt gating) and to `printedFieldsSchema` in `ollama.ts`.
5. **Searchable?** If so, see the filter recipe above.
6. **Views:** update `CardView` and `toCardView` in the agent, plus the TUI and web components if they display it.
7. **Fixtures:** update `packages/client/test-fixtures.ts` and the tools test fixtures.

## Add a sort key

Extend `pageFields.sort` in `query.ts`, then `compareEntries`, the `column` switch in `cardSqlPlan`, and, for sets, `searchSets`. Keep the `numberKey`, then `id`, tie-breakers. Add an index in `SQLITE_SCHEMA` if the key will be common.

## Add a new error code

Add it to `TCGErrorCode`, throw it from **every** adapter where it applies, and add a test per adapter. Update the error tables in both doc sites. Prefer reusing an existing code.

## Add a runtime adapter

Example: Deno with `jsr:@db/sqlite`.

1. Create `packages/client/src/deno.ts` that subclasses `PokemonTCGClient` and overrides `createStore` with `createNativeStore(options, driver)`. Implement `read`, `resolveManifestPath`, and `open` (read-only).
2. Add `{ name: "deno", target: … }` to `packages/client/build.ts`.
3. Add a `"deno": "./dist/deno.js"` condition **before** `browser` and `default` in `package.json` exports.
4. Re-export the same public symbol list as `bun.ts` and `node.ts`.
5. Add it to the smoke test and the catalog parity run.

Today Deno resolves the `default` condition and gets the browser client, which also works.

## Add a `tcg-tools` command

1. Implement the operation as an exported function in a module, so the library stays usable without the CLI. Export it from `src/index.ts`.
2. Add any new flags to the single `parseArgs` options block in `cli.ts`, and add the command to the help string.
3. Add a `case` that calls `required(...)` for its flags and `print(...)` for its JSON result. Return `2` for "data still unfinished" and throw for operational failures.
4. Writes go to a fresh output directory. Network or external writes need an explicit opt-in flag, and nothing should write to the canonical fork.
5. Document it in [CLI Reference](/pipeline/cli) and `docs/maintainers.md`.

## Add an agent tool

1. Add a `ToolDefinition` to `toolDefinitions` in `packages/agent/src/tools.ts` with a JSON-schema `inputSchema`.
2. Handle it in `executeTool`. Return `ToolOutcome` with compact `content` and structured `cards` / `sets` for UIs.
3. `McpBridge` lists it automatically, and `createSession` adds `mcp__tcg__<name>` to `allowedTools` automatically.
4. Mention it in `SYSTEM_PROMPT` if Claude needs guidance on when to use it.
5. Add a cross-adapter test in `test-agent.test.ts`.

## Change Standard rotation

Edit `STANDARD_REGULATION_MARKS` in `query.ts`. The constant is used by the JS matcher, the SQL plan, and the agent tool description. This is a **code** release. See [Status & Priorities](/more/assessment) for moving it into data.

## Add a new language

This is not just a feature flag. `language: z.literal("en")` appears in both `cardSchema` and `setSchema`. Fork paths are `sets/en.json` and `cards/en/`, and inventories and provenance use `en/`. Search normalization is tuned for Latin text. Plan it as a spec-level change.
