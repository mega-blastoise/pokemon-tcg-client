import { describe, expect, test } from "bun:test";
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { build, checkLinks, rebase, SITES } from "../build";
import { loadSite, resolveHref } from "../src/content";
import { mdPathOf } from "../src/layout";
import { segments } from "../src/markdown";

const dist = new URL("../dist", import.meta.url).pathname;

describe("markdown directives", () => {
  test("splits tabs and cards, ignoring ::: inside code fences", () => {
    const s = segments(
      [
        "intro",
        ":::tabs",
        "@tab Bun",
        "```sh",
        ":::",
        "```",
        "@tab Node",
        "node x.ts",
        ":::",
        ":::cards",
        "- [A](/a) — b",
        ":::",
      ].join("\n"),
    );
    expect(s.map((x) => x.kind)).toEqual(["md", "tabs", "cards"]);
    const tabs = s[1];
    expect(tabs?.kind === "tabs" && tabs.tabs.map((t) => t.label)).toEqual([
      "Bun",
      "Node",
    ]);
  });

  test("rejects an unclosed block", () => {
    expect(() => segments(":::tabs\n@tab A\nx")).toThrow(/unclosed/);
  });
});

describe("links", () => {
  const [guide] = SITES;
  test("resolve within and across sites", () => {
    if (!guide) throw new Error("guide site missing");
    // A second mount, to keep multi-site resolution covered.
    const eng = { ...guide, id: "engineering", mount: "/engineering/" };
    const both = [guide, eng];
    expect(resolveHref("/guides/sets#x", guide, both)).toBe("/guides/sets/#x");
    expect(resolveHref("/pipeline/cli", eng, both)).toBe(
      "/engineering/pipeline/cli/",
    );
    expect(resolveHref("site:engineering/pipeline/cli", guide, both)).toBe(
      "/engineering/pipeline/cli/",
    );
    expect(resolveHref("https://x.dev/a", guide, both)).toBe("https://x.dev/a");
  });

  test("rebase prefixes root-absolute href/src only", () => {
    expect(
      rebase('<a href="/x/"></a><a href="//cdn"></a><img src="/a.svg">', "/p/"),
    ).toBe('<a href="/p/x/"></a><a href="//cdn"></a><img src="/p/a.svg">');
  });

  test("checkLinks reports unknown pages and anchors", () => {
    const html = new Map([
      ["/a/", '<h2 id="ok"></h2><a href="/b/"></a><a href="#nope"></a>'],
    ]);
    expect(checkLinks(html)).toEqual([
      "/a/: link to unknown page /b/",
      "/a/: link to missing anchor #nope",
    ]);
  });
});

describe("build", async () => {
  const result = await build();
  const sites = SITES.map(loadSite);

  test("renders every page of every site", () => {
    const total = sites.reduce((n, s) => n + s.pages.length, 0);
    expect(result.pages).toBe(total);
    for (const s of sites)
      for (const p of s.pages) {
        expect(existsSync(join(dist, p.url, "index.html"))).toBe(true);
        expect(existsSync(join(dist, mdPathOf(p.url)))).toBe(true);
      }
  });

  test("uses the Editorial brand", () => {
    const html = readFileSync(join(dist, "index.html"), "utf8");
    expect(html).toContain('data-void-brand="editorial"');
  });

  test("llms.txt lists every page of its site", () => {
    for (const s of sites) {
      const txt = readFileSync(join(dist, s.mount, "llms.txt"), "utf8");
      for (const p of s.pages) expect(txt).toContain(mdPathOf(p.url));
    }
  });

  test("consumer code examples opt in to draft data", () => {
    const guide = sites.find((s) => s.id === "guide");
    for (const p of guide?.pages ?? [])
      for (const [block = ""] of p.body.matchAll(/```ts\n[\s\S]*?```/g))
        for (const m of block.matchAll(/createClientAsync\(([\s\S]{0,120})/g)) {
          const call = m[1] ?? "";
          if (/^options\?/.test(call)) continue; // a signature, not a call
          expect(`${p.path}: ${call.slice(0, 40)}`).toMatch(/allowDraft/);
        }
  });
});

test("code blocks are highlighted at build time and plain text is left alone", async () => {
  const { highlight } = await import("../src/highlight");
  expect(highlight("const x = 1;", "ts")).toContain(
    '<span class="token keyword">const</span>',
  );
  expect(highlight("npm install x", "sh")).toContain("token function");
  expect(highlight("plain words", "text")).toBeNull();
  expect(highlight("no language")).toBeNull();
});

describe("samples", async () => {
  const { SAMPLES, VERSIONS, interpolate } = await import("../src/samples");
  const sites = SITES.map(loadSite);
  const used = new Set(
    sites.flatMap((s) =>
      s.pages.flatMap((p) => [
        ...segments(p.body).flatMap((g) => (g.kind === "sample" ? [g.id] : [])),
        ...(p.meta.heroSample ? [p.meta.heroSample] : []),
      ]),
    ),
  );

  test(":::sample is a one-line directive", () => {
    expect(segments("a\n:::sample cards-get\nb")).toEqual([
      { kind: "md", text: "a" },
      { kind: "sample", id: "cards-get" },
      { kind: "md", text: "b" },
    ]);
  });

  test("every sample a page uses exists, and every sample is used", () => {
    for (const id of used) expect(SAMPLES[id]).toBeDefined();
    for (const id of Object.keys(SAMPLES)) expect(used.has(id)).toBe(true);
  });

  test("samples were generated from the versions docsites/samples pins", () => {
    const pkg = JSON.parse(
      readFileSync(join(import.meta.dir, "../../samples/package.json"), "utf8"),
    ) as { dependencies: Record<string, string> };
    expect(VERSIONS).toEqual(pkg.dependencies);
  });

  test("placeholders are filled, and an unknown one fails the build", () => {
    expect(interpolate("{{cards}} cards", "t")).toMatch(/^[\d,]+ cards$/);
    expect(() => interpolate("{{nope}}", "t")).toThrow(/unknown placeholder/);
    const html = readFileSync(join(dist, "index.html"), "utf8");
    expect(html).not.toContain("{{");
  });
});

describe("decks", async () => {
  const { DECKS } = await import("../src/samples");
  const sites = SITES.map(loadSite);
  const used = new Set(
    sites.flatMap((s) =>
      s.pages.flatMap((p) =>
        segments(p.body).flatMap((g) => (g.kind === "deck" ? [g.id] : [])),
      ),
    ),
  );

  test(":::deck is a one-line directive", () => {
    expect(segments("a\n:::deck my-deck\nb")).toEqual([
      { kind: "md", text: "a" },
      { kind: "deck", id: "my-deck" },
      { kind: "md", text: "b" },
    ]);
  });

  test("every deck file is resolved and used, and adds up", () => {
    const files = readdirSync(join(import.meta.dir, "../../samples/decks"))
      .filter((f) => f.endsWith(".txt"))
      .map((f) => f.slice(0, -4))
      .sort();
    expect(Object.keys(DECKS).sort()).toEqual(files);
    expect([...used].sort()).toEqual(files);
    for (const deck of Object.values(DECKS)) {
      const sum = (n: number[]) => n.reduce((a, b) => a + b, 0);
      for (const section of deck.sections)
        expect(sum(section.cards.map((c) => c.quantity))).toBe(section.count);
      expect(sum(deck.sections.map((s) => s.count))).toBe(deck.total);
    }
  });

  test("every deck card has a vendored thumbnail", () => {
    for (const deck of Object.values(DECKS))
      for (const section of deck.sections)
        for (const card of section.cards)
          expect(
            existsSync(
              join(import.meta.dir, `../src/images/thumb-${card.id}.webp`),
            ),
          ).toBe(true);
  });
});

describe("guide examples", async () => {
  const { exampleFile } = await import("../src/examples");
  const root = join(import.meta.dir, "../../../examples/guides");
  const pins = (
    JSON.parse(
      readFileSync(join(import.meta.dir, "../../samples/package.json"), "utf8"),
    ) as { dependencies: Record<string, string> }
  ).dependencies;

  test("each example pins the same package versions as the samples", () => {
    const glob = new Bun.Glob("**/package.json");
    let checked = 0;
    for (const file of glob.scanSync({ cwd: root })) {
      if (file.includes("node_modules")) continue;
      const deps =
        (
          JSON.parse(readFileSync(join(root, file), "utf8")) as {
            dependencies?: Record<string, string>;
          }
        ).dependencies ?? {};
      for (const [name, version] of Object.entries(deps))
        if (name in pins) {
          expect(`${file}: ${name}@${version}`).toBe(
            `${file}: ${name}@${pins[name]}`,
          );
          checked++;
        }
    }
    expect(checked).toBeGreaterThan(5);
  });

  test(":::file only reads files under examples/guides", () => {
    expect(exampleFile("examples/guides/bun-server/server.ts").label).toBe(
      "server.ts",
    );
    expect(
      exampleFile("examples/guides/rust-server/src/main.rs").language,
    ).toBe("rs");
    expect(() => exampleFile("package.json")).toThrow(/examples\/guides/);
    expect(() => exampleFile("examples/guides/../../package.json")).toThrow();
  });
});
