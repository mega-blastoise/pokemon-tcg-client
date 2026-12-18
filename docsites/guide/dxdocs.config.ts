/** @module docs_guide_config Navigation and theme for the consumer documentation site. */
export default {
  title: "Pokémon TCG Client",
  description:
    "Typed, snapshot-pinned Pokémon TCG card data for Bun, Node.js, and browsers.",
  navigation: [
    { type: "page", path: "/", title: "Introduction" },
    { type: "page", path: "/installation", title: "Installation" },
    { type: "page", path: "/quickstart", title: "Quickstart" },
    {
      type: "group",
      title: "Guides",
      items: [
        {
          type: "page",
          path: "/guides/snapshots",
          title: "Choosing a Snapshot",
        },
        { type: "page", path: "/guides/lookups", title: "Looking Up Cards" },
        { type: "page", path: "/guides/searching", title: "Searching Cards" },
        { type: "page", path: "/guides/sets", title: "Working with Sets" },
        {
          type: "page",
          path: "/guides/browser",
          title: "Using in the Browser",
        },
        {
          type: "page",
          path: "/guides/errors",
          title: "Errors, Cancellation & Lifecycle",
        },
        {
          type: "page",
          path: "/guides/data-caveats",
          title: "Legality, Images & Data Caveats",
        },
        { type: "page", path: "/guides/decklists", title: "Decklists" },
        { type: "page", path: "/guides/recipes", title: "Recipes" },
      ],
    },
    {
      type: "group",
      title: "API Reference",
      items: [
        { type: "page", path: "/reference/client", title: "PokemonTCGClient" },
        { type: "page", path: "/reference/queries", title: "Queries & Pages" },
        { type: "page", path: "/reference/card", title: "Card" },
        { type: "page", path: "/reference/set", title: "CardSet" },
        {
          type: "page",
          path: "/reference/snapshot",
          title: "SnapshotManifest",
        },
        { type: "page", path: "/reference/errors", title: "TCGError" },
        {
          type: "page",
          path: "/reference/entry-points",
          title: "Entry Points",
        },
      ],
    },
    { type: "page", path: "/faq", title: "FAQ & Troubleshooting" },
  ],
  headerLinks: [
    {
      label: "GitHub",
      href: "https://github.com/mega-blastoise/pokemon-tcg-client",
      icon: "github",
    },
  ],
  coverpage: {
    title: "Pokémon TCG Client",
    tagline: "Every card, one typed API — Bun, Node.js, and the browser.",
    description:
      "Query 20,000+ English cards from an immutable, hash-verified snapshot. No API keys, no rate-limited service, no surprise data changes.",
    actions: [
      { label: "Quickstart", href: "/quickstart", primary: true },
      { label: "API Reference", href: "/reference/client" },
    ],
    background: "gradient",
  },
  theme: {
    preset: "minimal",
    accentColor: "#d6372c",
    darkMode: "media",
  },
  footer: {
    columns: [
      {
        title: "Docs",
        links: [
          { label: "Quickstart", href: "/quickstart" },
          { label: "Searching", href: "/guides/searching" },
          { label: "API Reference", href: "/reference/client" },
        ],
      },
    ],
    copyright:
      "MIT-licensed software. Pokémon card content and images belong to their respective owners.",
  },
  output: {
    outDir: "./dist",
  },
};
