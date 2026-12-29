/**
 * @module markdown Markdown → React with Bun's built-in parser, mapped onto @void-ds/react.
 *
 * Plain Markdown covers almost everything. On top of it:
 *
 *   > [!NOTE] / [!TIP] / [!IMPORTANT] / [!WARNING] / [!CAUTION]   → <Alert>
 *
 *   :::tabs                      → tabbed panels (progressively enhanced; without
 *   @tab Bun                       JavaScript every panel shows, each under its label)
 *   ...markdown...
 *   @tab Node.js
 *   ...markdown...
 *   :::
 *
 *   :::sample cards-get          → a real call and what it returned (see samples.ts);
 *                                  one line, no closing :::
 *
 *   :::deck lopunny-froslass-hero  → a decklist as a grid of cards, resolved from
 *                                  docsites/samples/decks; one line, no closing :::
 *
 *   :::file examples/guides/x/server.ts  → that file from the repo, labeled with its
 *                                  path; one line, no closing :::. Guides show the code
 *                                  their example projects actually run
 *
 *   :::cards                     → a grid of cards; the link is optional
 *   - [Title](/path) — description
 *   - **Title** — description
 *   :::
 *
 * Root-absolute links ("/guides/sets") are relative to the page's own site;
 * "site:engineering/..." targets another site. See resolveHref.
 */
import {
  Alert,
  Card,
  CardDescription,
  CardTitle,
  Code,
  Pre,
  Separator,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@void-ds/react";
import {
  Children,
  Fragment,
  isValidElement,
  type ReactElement,
  type ReactNode,
} from "react";
import { resolveHref, type SiteConfig, slugify } from "./content";
import { exampleFile } from "./examples";
import { highlight, LABELS } from "./highlight";
import { sprite, thumb } from "./pokemon";
import { deckOf, sampleOf } from "./samples";

type P = {
  children?: ReactNode;
  language?: string;
  href?: string;
  [k: string]: unknown;
};

export interface RenderContext {
  site: SiteConfig;
  sites: readonly SiteConfig[];
  /** Counter for unique tab ids within a page. */
  tabs: number;
}

/** Visible text of a React subtree (for heading ids and code blocks). */
export function textOf(node: ReactNode): string {
  if (node == null || typeof node === "boolean") return "";
  if (typeof node === "string" || typeof node === "number") return String(node);
  if (Array.isArray(node)) return node.map(textOf).join("");
  if (isValidElement(node)) return textOf((node.props as P).children);
  return "";
}

const TONES = {
  NOTE: "info",
  TIP: "success",
  IMPORTANT: "accent",
  WARNING: "warning",
  CAUTION: "danger",
} as const;
const TITLES = {
  NOTE: "Note",
  TIP: "Tip",
  IMPORTANT: "Important",
  WARNING: "Warning",
  CAUTION: "Caution",
} as const;

/** GitHub-style callouts: a blockquote whose first paragraph starts with [!KIND]. */
function Blockquote({ children }: P) {
  const blocks = Children.toArray(children);
  const first = blocks[0];
  if (isValidElement(first)) {
    const inline = Children.toArray((first.props as P).children);
    // the parser splits "[!NOTE]" into several text nodes; join the leading strings
    let lead = "";
    let i = 0;
    while (i < inline.length && typeof inline[i] === "string")
      lead += inline[i++] as string;
    const m = /^\[!(NOTE|TIP|IMPORTANT|WARNING|CAUTION)\]\s*/.exec(lead);
    if (m) {
      const kind = m[1] as keyof typeof TONES;
      const rest = [
        lead.slice(m[0].length).replace(/^\n/, ""),
        ...inline.slice(i),
      ].filter((n) => n !== "");
      return (
        <Alert tone={TONES[kind]} title={TITLES[kind]} className="docs-callout">
          {rest.length ? <p>{rest}</p> : null}
          {blocks.slice(1)}
        </Alert>
      );
    }
  }
  return <blockquote>{children}</blockquote>;
}

function heading(level: 2 | 3) {
  return function H({ children }: P) {
    const id = slugify(textOf(children));
    const Tag = `h${level}` as const;
    return (
      <Tag id={id} className="docs-anchor">
        {children}
        <a
          href={`#${id}`}
          className="docs-anchor__link"
          aria-label={`Link to “${textOf(children)}”`}
        >
          #
        </a>
      </Tag>
    );
  };
}

function markdown(body: string, ctx: RenderContext): ReactElement {
  const components = {
    h2: heading(2),
    h3: heading(3),
    blockquote: Blockquote,
    hr: () => <Separator />,
    code: ({ children }: P) => <Code>{children}</Code>,
    table: ({ children }: P) => (
      <div className="docs-table-wrap">
        <Table size="sm" className="docs-table">
          {children}
        </Table>
      </div>
    ),
    thead: ({ children }: P) => <TableHeader>{children}</TableHeader>,
    tbody: ({ children }: P) => <TableBody>{children}</TableBody>,
    tr: ({ children }: P) => <TableRow>{children}</TableRow>,
    th: ({ children }: P) => <TableHead>{children}</TableHead>,
    td: ({ children }: P) => <TableCell>{children}</TableCell>,
    a: ({ href = "", children }: P) =>
      /^https?:/.test(href) ? (
        <a href={href} rel="noreferrer">
          {children}
        </a>
      ) : (
        <a href={resolveHref(href, ctx.site, ctx.sites)}>{children}</a>
      ),
    pre: ({ language, children }: P) => {
      const text = textOf(children).replace(/\n$/, "");
      const html = highlight(text, language);
      const label = language ? (LABELS[language] ?? language) : undefined;
      return (
        <Pre
          data-language={language || undefined}
          data-label={label}
          className="docs-code"
        >
          {html === null ? (
            <code>{text}</code>
          ) : (
            // biome-ignore lint/security/noDangerouslySetInnerHtml: Prism output for build-time code we wrote
            <code dangerouslySetInnerHTML={{ __html: html }} />
          )}
        </Pre>
      );
    },
  };
  return Bun.markdown.react(body, components as never) as ReactElement;
}

type Segment =
  | { kind: "md"; text: string }
  | { kind: "tabs"; tabs: { label: string; text: string }[] }
  | { kind: "cards"; text: string }
  | { kind: "sample"; id: string }
  | { kind: "deck"; id: string }
  | { kind: "file"; path: string };

/** Split a page into plain Markdown and ::: directive blocks (ignoring fenced code). */
export function segments(body: string): Segment[] {
  const out: Segment[] = [];
  let md: string[] = [];
  let block: { kind: "tabs" | "cards"; lines: string[] } | null = null;
  let fenced = false;
  const flush = () => {
    if (md.length) out.push({ kind: "md", text: md.join("\n") });
    md = [];
  };
  for (const line of body.split("\n")) {
    if (/^\s*```/.test(line)) fenced = !fenced;
    if (!fenced && !block) {
      const sample = /^:::sample\s+([\w-]+)\s*$/.exec(line);
      if (sample?.[1]) {
        flush();
        out.push({ kind: "sample", id: sample[1] });
        continue;
      }
      const deck = /^:::deck\s+([\w-]+)\s*$/.exec(line);
      if (deck?.[1]) {
        flush();
        out.push({ kind: "deck", id: deck[1] });
        continue;
      }
      const file = /^:::file\s+(\S+)\s*$/.exec(line);
      if (file?.[1]) {
        flush();
        out.push({ kind: "file", path: file[1] });
        continue;
      }
      const open = /^:::(tabs|cards)\s*$/.exec(line);
      if (open) {
        flush();
        block = { kind: open[1] as "tabs" | "cards", lines: [] };
        continue;
      }
    }
    if (!fenced && block && /^:::\s*$/.test(line)) {
      if (block.kind === "cards")
        out.push({ kind: "cards", text: block.lines.join("\n") });
      else {
        const tabs: { label: string; text: string }[] = [];
        for (const l of block.lines) {
          const t = /^@tab\s+(.+)$/.exec(l);
          if (t?.[1]) tabs.push({ label: t[1].trim(), text: "" });
          else if (tabs.length) {
            const last = tabs[tabs.length - 1];
            if (last) last.text += `${l}\n`;
          }
        }
        if (!tabs.length) throw new Error(":::tabs block without any @tab");
        out.push({ kind: "tabs", tabs });
      }
      block = null;
      continue;
    }
    (block ? block.lines : md).push(line);
  }
  if (block) throw new Error(`unclosed :::${block.kind} block`);
  flush();
  return out;
}

/** One highlighted block with a label in its corner (the same chrome as fenced code). */
function CodeBlock({
  text,
  language,
  label,
  className,
}: {
  text: string;
  language: string;
  label: string;
  className?: string;
}) {
  const html = highlight(text, language);
  return (
    <Pre
      data-language={language}
      data-label={label}
      className={className ? `docs-code ${className}` : "docs-code"}
    >
      {html === null ? (
        <code>{text}</code>
      ) : (
        // biome-ignore lint/security/noDangerouslySetInnerHtml: Prism output for generated samples
        <code dangerouslySetInnerHTML={{ __html: html }} />
      )}
    </Pre>
  );
}

/** A documented call, its input if any, and the real value it returned or threw. */
export function SampleBlock({ id }: { id: string }) {
  const sample = sampleOf(id);
  return (
    <figure className="docs-sample" data-sample={id} data-kind={sample.kind}>
      {sample.input && (
        <CodeBlock
          text={sample.input}
          language="text"
          label="Input"
          className="docs-sample__input"
        />
      )}
      <CodeBlock
        text={sample.code}
        language="ts"
        label="Call"
        className="docs-sample__call"
      />
      <CodeBlock
        text={sample.output}
        language="js"
        label={sample.kind === "throws" ? "Throws" : "Returns"}
        className="docs-sample__output"
      />
    </figure>
  );
}

/** A decklist as card images, one group per supertype, with each card's count. */
export function DeckBlock({ id }: { id: string }) {
  const deck = deckOf(id);
  return (
    <figure className="docs-deck" data-deck={id}>
      {deck.sections
        .filter((s) => s.cards.length)
        .map((section) => (
          <section key={section.title} className="docs-deck__section">
            <h3 className="docs-deck__title">
              {section.title} <span>{section.count}</span>
            </h3>
            <ul className="docs-deck__cards">
              {section.cards.map((card) => {
                const where = `${card.code ?? card.set} ${card.number}`;
                return (
                  <li key={card.id} className="docs-deck__card">
                    <img
                      className="docs-deck__img"
                      src={thumb(card.id)}
                      alt=""
                      width={245}
                      height={342}
                      loading="lazy"
                      decoding="async"
                    />
                    <span className="docs-deck__count" aria-hidden="true">
                      ×{card.quantity}
                    </span>
                    <span className="docs-deck__name">
                      <span className="void-visually-hidden">
                        {card.quantity} ×{" "}
                      </span>
                      {card.name}
                      <small title={card.set}>{where}</small>
                    </span>
                  </li>
                );
              })}
            </ul>
          </section>
        ))}
      <figcaption className="docs-deck__total">{deck.total} cards</figcaption>
    </figure>
  );
}

/** A file from the repo's example projects, labeled with its path inside the example. */
export function FileBlock({ path }: { path: string }) {
  const file = exampleFile(path);
  return (
    <CodeBlock
      text={file.text}
      language={file.language}
      label={file.label}
      className="docs-file"
    />
  );
}

function Tabs({
  tabs,
  ctx,
}: {
  tabs: { label: string; text: string }[];
  ctx: RenderContext;
}) {
  const id = `tabs-${++ctx.tabs}`;
  return (
    <div className="docs-tabs" data-tabs="">
      <div className="void-tabs__list docs-tabs__list" role="tablist" hidden>
        {tabs.map((t, i) => (
          <button
            key={t.label}
            type="button"
            role="tab"
            className="void-tabs__trigger"
            id={`${id}-tab-${i}`}
            aria-controls={`${id}-panel-${i}`}
            aria-selected={i === 0}
            data-state={i === 0 ? "active" : "inactive"}
            tabIndex={i === 0 ? 0 : -1}
          >
            {t.label}
          </button>
        ))}
      </div>
      {tabs.map((t, i) => (
        <section
          key={t.label}
          className="void-tabs__content docs-tabs__panel"
          role="tabpanel"
          id={`${id}-panel-${i}`}
          aria-labelledby={`${id}-tab-${i}`}
          data-state={i === 0 ? "active" : "inactive"}
        >
          <p className="docs-tabs__label">{t.label}</p>
          {markdown(t.text, ctx)}
        </section>
      ))}
    </div>
  );
}

function Cards({ text, ctx }: { text: string; ctx: RenderContext }) {
  // - [Title](/href) — description #152     (link and "#<national dex>" sprite optional)
  const items = text
    .split("\n")
    .map((l) =>
      /^-\s+(?:\[([^\]]+)\]\(([^)]+)\)|\*\*([^*]+)\*\*)\s*(?:[—–-]\s*(.*?))?\s*(?:#(\d{1,4}))?$/.exec(
        l.trim(),
      ),
    )
    .filter((m): m is RegExpExecArray => m !== null);
  return (
    <div className="docs-cards">
      {items.map((m) => {
        const title = m[1] ?? m[3] ?? "";
        const href = m[2];
        const dex = m[5];
        const body = (
          <>
            {dex && (
              <img
                className="docs-cards__sprite"
                src={sprite(Number(dex))}
                alt=""
                width={56}
                height={56}
                loading="lazy"
              />
            )}
            <CardTitle>{title}</CardTitle>
            {m[4] && <CardDescription>{inlineMd(m[4], ctx)}</CardDescription>}
          </>
        );
        return href ? (
          <Card key={title} interactive variant="outline" size="sm" asChild>
            <a href={resolveHref(href, ctx.site, ctx.sites)}>{body}</a>
          </Card>
        ) : (
          <Card key={title} variant="subtle" size="sm">
            {body}
          </Card>
        );
      })}
    </div>
  );
}

/** Inline Markdown (code, emphasis, links) without the wrapping paragraph. */
export function inlineMd(text: string, ctx: RenderContext): ReactNode {
  const el = markdown(text, ctx);
  const kids = Children.toArray((el.props as P).children);
  const only = kids.length === 1 ? kids[0] : null;
  return isValidElement(only) && only.type === "p"
    ? (only.props as P).children
    : el;
}

export function renderMarkdown(body: string, ctx: RenderContext): ReactElement {
  return (
    <>
      {segments(body).map((s, i) => (
        // biome-ignore lint/suspicious/noArrayIndexKey: segments are static and never reorder
        <Fragment key={i}>
          {s.kind === "md" ? (
            markdown(s.text, ctx)
          ) : s.kind === "tabs" ? (
            <Tabs tabs={s.tabs} ctx={ctx} />
          ) : s.kind === "sample" ? (
            <SampleBlock id={s.id} />
          ) : s.kind === "deck" ? (
            <DeckBlock id={s.id} />
          ) : s.kind === "file" ? (
            <FileBlock path={s.path} />
          ) : (
            <Cards text={s.text} ctx={ctx} />
          )}
        </Fragment>
      ))}
    </>
  );
}
