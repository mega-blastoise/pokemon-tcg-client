/**
 * @module projections Plain-text projections of the docs for agents and tools (llmstxt.org):
 *   <page>.md        each page as Markdown, ::: directives flattened
 *   llms.txt         an index per site, one line per page
 *   llms-full.txt    every page of a site, concatenated
 */
import type { Page, Site } from "./content";
import { exampleFile } from "./examples";
import { mdPathOf } from "./layout";
import { segments } from "./markdown";
import { deckOf, sampleOf } from "./samples";

/** An example file as a fenced block under its path. */
function fileMarkdown(path: string): string {
  const f = exampleFile(path);
  return `\`${f.label}\`:\n\n\`\`\`${f.language}\n${f.text}\n\`\`\``;
}

/** A sample as fenced blocks: input, the call, and its real result. */
function sampleMarkdown(id: string): string {
  const s = sampleOf(id);
  const fence = (lang: string, text: string) =>
    `\`\`\`${lang}\n${text}\n\`\`\``;
  return [
    s.input ? `Input:\n\n${fence("text", s.input)}` : null,
    fence("ts", s.code),
    `${s.kind === "throws" ? "Throws" : "Returns"}:\n\n${fence("js", s.output)}`,
  ]
    .filter(Boolean)
    .join("\n\n");
}

/** A deck as its list, in Pokémon TCG Live format. */
function deckMarkdown(id: string): string {
  return `\`\`\`text\n${deckOf(id).text}\n\`\`\``;
}

/** A page's Markdown with ::: blocks flattened to plain Markdown. */
export function pageMarkdown(page: Page): string {
  const body = segments(page.body)
    .map((s) =>
      s.kind === "md"
        ? s.text
        : s.kind === "cards"
          ? s.text
          : s.kind === "sample"
            ? sampleMarkdown(s.id)
            : s.kind === "deck"
              ? deckMarkdown(s.id)
              : s.kind === "file"
                ? fileMarkdown(s.path)
                : s.tabs
                    .map((t) => `**${t.label}**\n\n${t.text.trim()}`)
                    .join("\n\n"),
    )
    .join("\n");
  const lede = page.description ? `> ${page.description}\n\n` : "";
  return `# ${page.title}\n\n${lede}${body.trim()}\n`;
}

export function llmsTxt(
  site: Site,
  all: readonly Site[],
  origin: string,
): string {
  const line = (p: Page) =>
    `- [${p.title}](${origin}${mdPathOf(p.url)}): ${p.description}`;
  const others = all.filter((s) => s.id !== site.id);
  return [
    `# ${site.title}`,
    "",
    `> ${site.summary}`,
    "",
    `Every page is available as Markdown at the URLs below; ${origin}${site.mount}llms-full.txt has all of them in one file.`,
    "",
    `- [${site.home.title}](${origin}${mdPathOf(site.home.url)}): ${site.home.description}`,
    "",
    ...site.sections.flatMap((s) => [
      `## ${s.title}`,
      "",
      ...s.pages.map(line),
      "",
    ]),
    ...(site.extras.length
      ? ["## More", "", ...site.extras.map(line), ""]
      : []),
    ...(others.length
      ? [
          "## Other sites",
          "",
          ...others.map(
            (o) => `- [${o.title}](${origin}${o.mount}llms.txt): ${o.summary}`,
          ),
          "",
        ]
      : []),
  ].join("\n");
}

export function llmsFullTxt(site: Site): string {
  return site.pages.map(pageMarkdown).join("\n\n---\n\n");
}
