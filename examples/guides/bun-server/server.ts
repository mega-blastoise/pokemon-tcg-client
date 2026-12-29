import { PokemonTCGClient, TCGError } from "@johto-ai/tcg-client";

const tcg = await PokemonTCGClient.createClientAsync({ allowDraft: true });

const server = Bun.serve({
  port: Number(process.env.PORT ?? 3000),
  routes: {
    "/cards/:id": async (req) => {
      const card = await tcg.cards.get(req.params.id);
      return card
        ? Response.json(card)
        : Response.json({ error: "not found" }, { status: 404 });
    },
    "/cards": async (req) => {
      const q = new URL(req.url).searchParams;
      const page = await tcg.cards.search(
        {
          name: q.get("name") ?? undefined,
          text: q.get("text") ?? undefined,
          setId: q.get("set") ?? undefined,
          format: q.get("format") === "standard" ? "standard" : undefined,
          limit: Number(q.get("limit") ?? 20),
          offset: Number(q.get("offset") ?? 0),
        },
        { signal: req.signal },
      );
      return Response.json(page);
    },
    "/sets/:id": async (req) => {
      const set = await tcg.sets.get(req.params.id);
      return set
        ? Response.json(set)
        : Response.json({ error: "not found" }, { status: 404 });
    },
    "/health": () => Response.json({ data: tcg.snapshot.dataVersion }),
  },
  error(error) {
    if (error instanceof TCGError && error.code === "INVALID_QUERY")
      return Response.json({ error: error.message }, { status: 400 });
    console.error(error);
    return Response.json({ error: "internal error" }, { status: 500 });
  },
});

process.once("SIGINT", async () => {
  await server.stop();
  await tcg.close();
  process.exit(0);
});

console.log(`Listening on ${server.url}`);
