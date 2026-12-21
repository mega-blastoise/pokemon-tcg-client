/**
 * @module content Content catalog for one docsite: every page is a Markdown file.
 *
 *   <root>/index.md                    → <mount>
 *   <root>/<section>/_section.md       → section title + order (frontmatter only)
 *   <root>/<section>/<page>.md         → <mount><section>/<page>/
 *
 * Frontmatter keys: title (required), description, order, eyebrow, layout (page | home),
 * and for home pages primary / secondary ("Label|/href") calls to action.
 * {{name}} placeholders anywhere in the file become catalog facts (see samples.ts).
 */
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { interpolate } from "./samples";

export interface Heading {
  id: string;
  text: string;
  level: 2 | 3;
}
export interface Page {
  /** Site-relative URL, e.g. "/guides/searching/". */
  path: string;
  /** Absolute URL within the deployment, before the base path, e.g. "/engineering/pipeline/cli/". */
  url: string;
  file: string;
  section: string | null;
  title: string;
  description: string;
  order: number;
  eyebrow?: string;
  layout: "page" | "home";
  body: string;
  headings: Heading[];
  meta: Record<string, string>;
}
export interface Section {
  id: string;
  title: string;
  /** Energy type for the section's pill and sidebar dot (frontmatter `type:`). */
  type: string;
  order: number;
  pages: Page[];
}
export interface SiteConfig {
  id: string;
  /** Wordmark text. */
  title: string;
  /** Where the site is mounted inside the deployment ("/" or "/engineering/"). */
  mount: string;
  root: string;
  /** One-line summary for llms.txt. */
  summary: string;
}
export interface Site extends SiteConfig {
  home: Page;
  sections: Section[];
  /** Pages at the content root other than index.md (e.g. about.md → /about/). */
  extras: Page[];
  pages: Page[];
}

/** Minimal frontmatter: `key: value` lines between --- fences. Quotes are optional. */
export function parseFrontmatter(src: string): {
  meta: Record<string, string>;
  body: string;
} {
  const m = /^---\r?\n([\s\S]*?)\r?\n---\r?\n?/.exec(src);
  if (!m) return { meta: {}, body: src };
  const meta: Record<string, string> = {};
  for (const line of (m[1] ?? "").split(/\r?\n/)) {
    const kv = /^([A-Za-z][\w-]*):\s*(.*)$/.exec(line);
    if (kv?.[1])
      meta[kv[1]] = (kv[2] ?? "").trim().replace(/^(["'])(.*)\1$/, "$2");
  }
  return { meta, body: src.slice(m[0].length) };
}

/** Plain-text slug shared by the table of contents and the heading renderer. */
export const slugify = (text: string): string =>
  text
    .toLowerCase()
    .replace(/`/g, "")
    .replace(/&[a-z]+;/g, "")
    .replace(/[^\p{L}\p{N}\s-]/gu, "")
    .trim()
    .replace(/\s+/g, "-");

/** Strip inline Markdown so a heading's text matches what renders. */
export const plain = (md: string): string =>
  md
    .replace(/`([^`]*)`/g, "$1")
    .replace(/\*\*?([^*]+)\*\*?/g, "$1")
    .replace(/\[([^\]]+)\]\([^)]*\)/g, "$1");

export function headingsOf(body: string): Heading[] {
  const out: Heading[] = [];
  let fenced = false;
  for (const line of body.split("\n")) {
    if (/^\s*```/.test(line)) fenced = !fenced;
    if (fenced) continue;
    const h = /^(##|###)\s+(.+?)\s*$/.exec(line);
    if (h?.[1] && h[2]) {
      const text = plain(h[2]);
      out.push({
        id: slugify(text),
        text,
        level: h[1].length as 2 | 3,
      });
    }
  }
  return out;
}

const join2 = (mount: string, path: string) =>
  mount === "/" ? path : mount.replace(/\/$/, "") + path;

function load(
  config: SiteConfig,
  file: string,
  slug: string,
  section: string | null,
): Page {
  const { meta, body } = parseFrontmatter(
    interpolate(readFileSync(file, "utf8"), file),
  );
  if (!meta.title) throw new Error(`${file}: frontmatter needs a title`);
  const path = slug === "" ? "/" : `/${slug}/`;
  return {
    path,
    url: join2(config.mount, path),
    file,
    section,
    title: meta.title,
    description: meta.description ?? "",
    order: Number(meta.order ?? 99),
    ...(meta.eyebrow ? { eyebrow: meta.eyebrow } : {}),
    layout: meta.layout === "home" ? "home" : "page",
    body,
    headings: headingsOf(body),
    meta,
  };
}

export function loadSite(config: SiteConfig): Site {
  const { root } = config;
  const home = load(config, join(root, "index.md"), "", null);
  const sections: Section[] = [];
  for (const dir of readdirSync(root, { withFileTypes: true })) {
    if (!dir.isDirectory()) continue;
    const base = join(root, dir.name);
    const { meta } = parseFrontmatter(
      readFileSync(join(base, "_section.md"), "utf8"),
    );
    const pages = readdirSync(base)
      .filter((f) => f.endsWith(".md") && !f.startsWith("_"))
      .map((f) =>
        load(
          config,
          join(base, f),
          `${dir.name}/${f.replace(/\.md$/, "")}`,
          dir.name,
        ),
      )
      .sort((a, b) => a.order - b.order || a.title.localeCompare(b.title));
    sections.push({
      id: dir.name,
      title: meta.title ?? dir.name,
      type: meta.type ?? "colorless",
      order: Number(meta.order ?? 99),
      pages,
    });
  }
  sections.sort((a, b) => a.order - b.order || a.id.localeCompare(b.id));
  const extras = readdirSync(root)
    .filter((f) => f.endsWith(".md") && f !== "index.md" && !f.startsWith("_"))
    .map((f) => load(config, join(root, f), f.replace(/\.md$/, ""), null))
    .sort((a, b) => a.order - b.order || a.title.localeCompare(b.title));
  return {
    ...config,
    home,
    sections,
    extras,
    pages: [home, ...sections.flatMap((s) => s.pages), ...extras],
  };
}

/**
 * Resolve a link written in a page to a deployment URL (before the base path).
 * `/x/y` is relative to the page's own site; `site:<id>/x/y` targets another site.
 */
export function resolveHref(
  href: string,
  site: SiteConfig,
  sites: readonly SiteConfig[],
): string {
  const cross = /^site:([\w-]+)(\/.*)?$/.exec(href);
  if (cross) {
    const target = sites.find((s) => s.id === cross[1]);
    if (!target) throw new Error(`unknown site in link ${href}`);
    return normalize(join2(target.mount, cross[2] ?? "/"));
  }
  if (href.startsWith("/") && !href.startsWith("//"))
    return normalize(join2(site.mount, href));
  return href;
}

/** Give page links a trailing slash ("/guides/sets#x" → "/guides/sets/#x"); leave files alone. */
function normalize(href: string): string {
  const [path = "", hash] = href.split("#");
  const withSlash =
    path.endsWith("/") || /\.[a-z0-9]+$/i.test(path) ? path : `${path}/`;
  return hash === undefined ? withSlash : `${withSlash}#${hash}`;
}
