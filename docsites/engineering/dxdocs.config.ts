/** @module docs_engineering_config Navigation and theme for the maintainer/engineering documentation site. */
export default {
  title: "TCG Client — Engineering",
  description:
    "Architecture, internals, and maintenance guide for the Pokémon TCG client, data, tools, and agent packages.",
  navigation: [
    { type: "page", path: "/", title: "Overview" },
    { type: "page", path: "/architecture", title: "Architecture" },
    { type: "page", path: "/repository", title: "Repository & Build" },
    { type: "page", path: "/invariants", title: "Invariants & Decisions" },
    {
      type: "group",
      title: "Client Internals",
      items: [
        { type: "page", path: "/client/design", title: "Client Design" },
        { type: "page", path: "/client/schema", title: "Schema & Errors" },
        { type: "page", path: "/client/query-engine", title: "Query Engine" },
        { type: "page", path: "/client/native-store", title: "Native Store" },
        { type: "page", path: "/client/browser-store", title: "Browser Store" },
      ],
    },
    {
      type: "group",
      title: "Data Pipeline",
      items: [
        {
          type: "page",
          path: "/pipeline/overview",
          title: "Pipeline Overview",
        },
        {
          type: "page",
          path: "/pipeline/baseline",
          title: "Baseline & Normalization",
        },
        {
          type: "page",
          path: "/pipeline/review-evidence",
          title: "Inventories & Receipts",
        },
        { type: "page", path: "/pipeline/snapshot", title: "Snapshot Builder" },
        {
          type: "page",
          path: "/pipeline/ingestion",
          title: "TCGdex Ingestion",
        },
        { type: "page", path: "/pipeline/assets", title: "Owned Assets" },
        { type: "page", path: "/pipeline/ollama", title: "Ollama Extraction" },
        { type: "page", path: "/pipeline/cli", title: "CLI Reference" },
      ],
    },
    {
      type: "group",
      title: "Conversational Apps",
      items: [
        { type: "page", path: "/apps/agent", title: "Agent Package" },
        { type: "page", path: "/apps/frontends", title: "TUI & Web Apps" },
      ],
    },
    {
      type: "group",
      title: "Operations",
      items: [
        { type: "page", path: "/operations/testing", title: "Testing" },
        { type: "page", path: "/operations/releases", title: "Releases" },
        {
          type: "page",
          path: "/operations/infrastructure",
          title: "Infrastructure",
        },
      ],
    },
    { type: "page", path: "/extending", title: "Extension Recipes" },
    { type: "page", path: "/assessment", title: "Status & Priorities" },
    { type: "page", path: "/glossary", title: "Glossary" },
  ],
  headerLinks: [
    {
      label: "GitHub",
      href: "https://github.com/mega-blastoise/pokemon-tcg-client",
      icon: "github",
    },
  ],
  breadcrumbs: true,
  theme: {
    preset: "nord",
    darkMode: "media",
  },
  footer: {
    columns: [
      {
        title: "Repository docs",
        links: [
          {
            label: "SPEC.md",
            href: "https://github.com/mega-blastoise/pokemon-tcg-client/blob/main/SPEC.md",
          },
          {
            label: "IMPLEMENTATION.md",
            href: "https://github.com/mega-blastoise/pokemon-tcg-client/blob/main/IMPLEMENTATION.md",
          },
          {
            label: "docs/maintainers.md",
            href: "https://github.com/mega-blastoise/pokemon-tcg-client/blob/main/docs/maintainers.md",
          },
        ],
      },
    ],
    copyright:
      "MIT-licensed software. Card content belongs to its respective owners.",
  },
  output: {
    outDir: "./dist",
  },
};
