import { PokemonTCGClient, TCGError } from "@johto-ai/tcg-client";
import index from "./index.html";

const tcg = await PokemonTCGClient.createClientAsync({ allowDraft: true });

const server = Bun.serve({
  port: Number(process.env.PORT ?? 3000),
  development: process.env.NODE_ENV !== "production",
  routes: {
    // Bun bundles index.html and everything it imports (app.tsx, app.css).
    "/": index,
    "/api/cards": async (req) => {
      const name = new URL(req.url).searchParams.get("name") ?? "";
      const page = await tcg.cards.search(
        { name, limit: 24 },
        { signal: req.signal },
      );
      return Response.json(page);
    },
  },
  error(error) {
    if (error instanceof TCGError && error.code === "INVALID_QUERY")
      return Response.json({ error: error.message }, { status: 400 });
    throw error;
  },
});

console.log(`Open ${server.url}`);
