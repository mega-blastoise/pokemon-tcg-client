/**
 * @module dev Local preview: build, serve dist/ on :3002, rebuild when content or src changes.
 *   bun dev.ts [port]
 */
import { watch } from "node:fs";
import { join } from "node:path";
import { build } from "./build";

const here = (p: string) => new URL(p, import.meta.url).pathname;
const port = Number(process.argv[2] ?? 3002);
const dist = here("dist");

let pending: Promise<unknown> | null = null;
async function rebuild() {
  if (pending) return;
  pending = build()
    .then(({ pages, ms }) => console.log(`✓ ${pages} pages in ${ms}ms`))
    .catch((e) => console.error(String(e)))
    .finally(() => {
      pending = null;
    });
  await pending;
}
await rebuild();
for (const dir of ["src", "../guide/content", "../engineering/content"])
  watch(here(dir), { recursive: true }, () => void rebuild());

Bun.serve({
  port,
  async fetch(req) {
    const path = decodeURIComponent(new URL(req.url).pathname);
    for (const candidate of [path, join(path, "index.html")]) {
      const file = Bun.file(join(dist, candidate));
      if ((await file.exists()) && !candidate.endsWith("/"))
        return new Response(file);
    }
    return new Response(Bun.file(join(dist, "404.html")), { status: 404 });
  },
});
console.log(`docs on http://localhost:${port}/`);
