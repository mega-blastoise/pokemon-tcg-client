# @johto-ai/tcg-tools

The Bun-only maintainer CLI and library that build, verify and extend the snapshots behind [`@johto-ai/tcg-client`](https://www.npmjs.com/package/@johto-ai/tcg-client).

**You don't need this to use card data.** Install `@johto-ai/tcg-client` and `@johto-ai/tcg-data` instead.

**[Read the docs →](https://mega-blastoise.github.io/pokemon-tcg-client/reference/tools/)**  ·  [CLI reference](https://github.com/mega-blastoise/pokemon-tcg-client/blob/main/docs/engineering/pipeline/cli.md)

```sh
bun add -d @johto-ai/tcg-tools
bunx tcg-tools --help
# tcg-tools <audit|build-snapshot|verify-snapshot|assets|import|validate|prepare|submit|...> [options]
```

Requires **Bun ≥ 1.4.3**.

## Safety

- Every source build pins the dataset commit in `dataset-source.json`.
- Imports and image extraction only create local drafts. They never approve canonical data or call paid inference.
- Network image downloads and pull-request submission need explicit flags. `submit` is a dry run unless you pass `--execute`.
- Published datasets need complete reviewed inventories and owned, checked image bytes.

The compiled CLI and type declarations ship in `dist/`.

## License

MIT.
