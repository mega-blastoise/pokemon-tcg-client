/**
 * @module build Static build for every pokemon-tcg-client docsite into one deployment.
 *
 *   bun build.tsx   → dist/ : the consumer guide at /, engineering docs at /engineering/,
 *                    each page as <page>/index.html and <page>.md, plus llms.txt per site.
 *
 * Pages use root-absolute links. For a sub-path host (GitHub Pages serves
 * /pokemon-tcg-client/) set DOCS_BASE and every root-absolute href/src is prefixed
 * when written; DOCS_ORIGIN makes llms.txt links absolute. The build fails on a
 * link to a page or anchor that does not exist.
 */
import { cp, mkdir, rm } from "node:fs/promises";
import { dirname, join } from "node:path";
import { renderToString } from "react-dom/server";
import { loadSite, type Page, type Site, type SiteConfig } from "./src/content";
import { type Assets, DocPage, HomePage, mdPathOf } from "./src/layout";
import { type RenderContext, renderMarkdown } from "./src/markdown";
import { llmsFullTxt, llmsTxt, pageMarkdown } from "./src/projections";

const here = (p: string) => new URL(p, import.meta.url).pathname;
const OUT = here("dist");
const BASE = (process.env.DOCS_BASE ?? "/").replace(/\/?$/, "/");
const ORIGIN = (process.env.DOCS_ORIGIN ?? "").replace(/\/$/, "");
const REPO = "https://github.com/mega-blastoise/pokemon-tcg-client";

export const SITES: readonly SiteConfig[] = [
  {
    id: "guide",
    title: "Pokémon TCG Client",
    mount: "/",
    root: here("../guide/content"),
    summary:
      "Consumer documentation for @johto-ai/tcg-client, @johto-ai/tcg-data, @johto-ai/decklist and @johto-ai/tcg-tools: typed, snapshot-pinned Pokémon TCG card data for Bun, Node.js and browsers.",
  },
  {
    id: "engineering",
    title: "TCG Client Engineering",
    mount: "/engineering/",
    root: here("../engineering/content"),
    summary:
      "Contributor documentation for the pokemon-tcg-client repository: architecture, the data pipeline, invariants, releases and operations.",
  },
];

/** Pre-paint: restore the stored mode and starter before CSS applies (see src/client.js). */
const THEME_SCRIPT =
  '(function(){try{var d=document.documentElement,m=localStorage.getItem("tcg-docs-mode"),s=localStorage.getItem("tcg-docs-starter");if(m==="light"||m==="dark")d.setAttribute("data-void-mode",m);if(s==="chikorita"||s==="cyndaquil"||s==="totodile")d.setAttribute("data-starter",s)}catch(e){}})();';

/** Prefix root-absolute href/src attributes with the base path. */
export function rebase(html: string, base = BASE): string {
  if (base === "/") return html;
  return html.replace(/(\s(?:href|src)=")\/(?!\/)/g, `$1${base}`);
}

async function bundleClient(): Promise<string> {
  const r = await Bun.build({
    entrypoints: [here("src/client.js")],
    outdir: join(OUT, "assets"),
    target: "browser",
    format: "esm",
    minify: true,
    naming: "client-[hash].js",
  });
  if (!r.success) throw new AggregateError(r.logs, "client bundle failed");
  return `/assets/${r.outputs[0]?.path.split("/").at(-1)}`;
}

async function copyCss(): Promise<string[]> {
  const voidCss = Bun.resolveSync("@void-ds/css", here("."));
  await cp(
    join(dirname(voidCss), "void.min.css"),
    join(OUT, "assets/void.css"),
  );
  await cp(here("src/site.css"), join(OUT, "assets/site.css"));
  await cp(here("src/favicon.svg"), join(OUT, "assets/favicon.svg"));
  return ["/assets/void.css", "/assets/site.css"];
}

export function renderPage(site: Site, page: Page, assets: Assets): string {
  const ctx: RenderContext = { site, sites: SITES, tabs: 0 };
  const body = renderMarkdown(page.body, ctx);
  const el =
    page.layout === "home" ? (
      <HomePage
        site={site}
        page={page}
        assets={assets}
        body={body}
        install={page.meta.install}
      />
    ) : (
      <DocPage site={site} page={page} assets={assets} body={body} />
    );
  return `<!doctype html>${renderToString(el)}`;
}

export function checkLinks(html: Map<string, string>): string[] {
  const ids = new Map<string, Set<string>>();
  for (const [url, doc] of html)
    ids.set(
      url,
      new Set([...doc.matchAll(/\sid="([^"]+)"/g)].map((m) => m[1] ?? "")),
    );
  const errors: string[] = [];
  for (const [url, doc] of html) {
    for (const [, raw = ""] of doc.matchAll(/\shref="([^"]+)"/g)) {
      const href = raw.replace(/&amp;/g, "&");
      if (
        /^(https?:|mailto:)/.test(href) ||
        href.startsWith("/assets/") ||
        /\.(md|txt)$/.test(href)
      )
        continue;
      const [path = "", hash] = href.split("#");
      const target = path === "" ? url : path;
      if (!ids.has(target)) errors.push(`${url}: link to unknown page ${href}`);
      else if (hash && !ids.get(target)?.has(hash))
        errors.push(`${url}: link to missing anchor ${href}`);
    }
  }
  return errors;
}

export async function build(): Promise<{ pages: number; ms: number }> {
  const t0 = performance.now();
  await rm(OUT, { recursive: true, force: true });
  await mkdir(join(OUT, "assets"), { recursive: true });
  const sites = SITES.map(loadSite);
  const assets: Assets = {
    css: await copyCss(),
    js: await bundleClient(),
    themeScript: THEME_SCRIPT,
    repo: REPO,
    sites,
  };

  const html = new Map<string, string>();
  for (const site of sites)
    for (const page of site.pages)
      html.set(page.url, renderPage(site, page, assets));
  const broken = checkLinks(html);
  if (broken.length) throw new Error(`broken links:\n  ${broken.join("\n  ")}`);

  for (const [url, doc] of html)
    await Bun.write(join(OUT, url, "index.html"), rebase(doc));
  const origin = ORIGIN ? ORIGIN + BASE.slice(0, -1) : BASE.slice(0, -1);
  for (const site of sites) {
    for (const page of site.pages)
      await Bun.write(join(OUT, mdPathOf(page.url)), pageMarkdown(page));
    await Bun.write(
      join(OUT, site.mount, "llms.txt"),
      llmsTxt(site, sites, origin),
    );
    await Bun.write(join(OUT, site.mount, "llms-full.txt"), llmsFullTxt(site));
  }
  const guide = sites[0];
  if (guide) {
    const notFound: Page = {
      ...guide.home,
      url: "/404/",
      path: "/404/",
      section: null,
      layout: "page",
      title: "Page not found",
      description: "That page isn’t in these docs.",
      body: "[Back to the introduction](/)\n",
      headings: [],
      meta: {},
    };
    await Bun.write(
      join(OUT, "404.html"),
      rebase(renderPage(guide, notFound, assets)),
    );
  }
  await Bun.write(join(OUT, ".nojekyll"), "");
  return { pages: html.size, ms: Math.round(performance.now() - t0) };
}

if (import.meta.main) {
  const { pages, ms } = await build();
  console.log(`✓ docs: ${pages} pages → dist/ in ${ms}ms`);
}
