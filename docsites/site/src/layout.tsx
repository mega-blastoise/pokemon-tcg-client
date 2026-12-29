/**
 * @module layout Page chrome, built from @void-ds/react in the Editorial brand,
 * themed by the Johto starter picked in the header (see src/pokemon.ts and site.css).
 * Everything is static HTML; src/client.js adds tabs, copy buttons and the theme controls.
 */
import {
  ArrowLeftIcon,
  ArrowRightIcon,
  Breadcrumb,
  BreadcrumbItem,
  BreadcrumbLink,
  BreadcrumbPage,
  Button,
  Card,
  CardDescription,
  Container,
  Heading,
  Nav,
  NavHeading,
  NavLink,
  Prose,
  Text,
} from "@void-ds/react";
import type { ReactNode } from "react";
import type { Page, Section, Site } from "./content";
import { highlight } from "./highlight";
import { SampleBlock } from "./markdown";
import {
  type CardArt,
  cardArt,
  DEFAULT_STARTER,
  FANS,
  STARTERS,
  sprite,
} from "./pokemon";
import { FACTS } from "./samples";

export interface Assets {
  css: string[];
  js: string;
  /** Inline pre-paint script (restores the stored mode and starter). */
  themeScript: string;
  repo: string;
  /** Every site in the deployment, for the header switcher. */
  sites: readonly Site[];
}

/** /guides/sets/ → /guides/sets.md; / → /index.md */
export const mdPathOf = (url: string): string =>
  url === "/" ? "/index.md" : `${url.replace(/\/$/, "")}.md`;

function Pokeball({ size = 22 }: { size?: number }) {
  return (
    <svg
      className="docs-pokeball"
      width={size}
      height={size}
      viewBox="0 0 24 24"
      aria-hidden="true"
    >
      <path d="M2 12a10 10 0 0 1 20 0z" fill="var(--void-sys-color-accent)" />
      <circle
        cx="12"
        cy="12"
        r="10"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
      />
      <path d="M2 12h7m6 0h7" stroke="currentColor" strokeWidth="2" />
      <circle
        cx="12"
        cy="12"
        r="3"
        fill="var(--void-sys-color-surface-0)"
        stroke="currentColor"
        strokeWidth="2"
      />
    </svg>
  );
}

function Wordmark({ site }: { site: Site }) {
  return (
    <a
      href={site.home.url}
      className="docs-wordmark"
      aria-label={`${site.title} home`}
    >
      <Pokeball />
      <span>{site.title}</span>
    </a>
  );
}

/** A small pill in the color of a section's energy type. */
export function TypePill({ section }: { section: Section }) {
  return (
    <span className="docs-type" data-type={section.type}>
      {section.title}
    </span>
  );
}

function SideNav({ site, current }: { site: Site; current: Page }) {
  return (
    <Nav
      orientation="vertical"
      aria-label="Documentation"
      className="docs-sidenav"
    >
      <div className="docs-sidenav__group">
        <NavLink href={site.home.url} active={current.url === site.home.url}>
          {site.home.meta.navTitle ?? "Introduction"}
        </NavLink>
      </div>
      {site.sections.map((s) => (
        <div key={s.id} className="docs-sidenav__group" data-type={s.type}>
          <NavHeading>{s.title}</NavHeading>
          {s.pages.map((p) => (
            <NavLink key={p.url} href={p.url} active={p.url === current.url}>
              {p.meta.navTitle ?? p.title}
            </NavLink>
          ))}
        </div>
      ))}
      {site.extras.length > 0 && (
        <div className="docs-sidenav__group">
          {site.extras.map((p) => (
            <NavLink key={p.url} href={p.url} active={p.url === current.url}>
              {p.meta.navTitle ?? p.title}
            </NavLink>
          ))}
        </div>
      )}
    </Nav>
  );
}

function Toc({ page }: { page: Page }) {
  const items = page.headings.filter((h) => h.level === 2);
  if (items.length < 2) return null;
  return (
    <aside className="docs-toc">
      <Nav orientation="vertical" aria-label="On this page">
        <NavHeading>On this page</NavHeading>
        {items.map((h) => (
          <NavLink key={h.id} href={`#${h.id}`}>
            {h.text}
          </NavLink>
        ))}
      </Nav>
    </aside>
  );
}

function PrevNext({ site, page }: { site: Site; page: Page }) {
  const i = site.pages.findIndex((p) => p.url === page.url);
  if (i < 0) return null;
  const prev = site.pages[i - 1];
  const next = site.pages[i + 1];
  if (!prev && !next) return null;
  return (
    <nav className="docs-prevnext" aria-label="Previous and next page">
      {prev ? (
        <Card interactive variant="outline" size="sm" asChild>
          <a href={prev.url} rel="prev">
            <CardDescription>
              <ArrowLeftIcon /> Previous
            </CardDescription>
            <strong>{prev.meta.navTitle ?? prev.title}</strong>
          </a>
        </Card>
      ) : (
        <span />
      )}
      {next && (
        <Card interactive variant="outline" size="sm" asChild>
          <a href={next.url} rel="next" data-align="end">
            <CardDescription>
              Next <ArrowRightIcon />
            </CardDescription>
            <strong>{next.meta.navTitle ?? next.title}</strong>
          </a>
        </Card>
      )}
    </nav>
  );
}

/** Starter picker + light/dark toggle. Plain buttons; client.js wires them up. */
function ThemeControls() {
  return (
    <div className="docs-controls">
      <fieldset className="docs-starters" aria-label="Starter theme">
        {STARTERS.map((s) => (
          <button
            key={s.id}
            type="button"
            className="docs-starter"
            data-starter-pick={s.id}
            aria-pressed={s.id === DEFAULT_STARTER}
            title={`${s.name} theme (${s.type})`}
          >
            <img src={sprite(s.dex)} alt={s.name} width={26} height={26} />
          </button>
        ))}
      </fieldset>
      <button
        type="button"
        className="docs-mode"
        data-theme-toggle=""
        aria-label="Color mode: auto"
        title="Color mode"
      >
        <svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true">
          <circle
            cx="12"
            cy="12"
            r="5"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
          />
          <path
            d="M12 1v3m0 16v3M1 12h3m16 0h3M4.2 4.2l2.1 2.1m11.4 11.4 2.1 2.1M4.2 19.8l2.1-2.1M17.7 6.3l2.1-2.1"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
          />
        </svg>
        <span data-theme-label="">Auto</span>
      </button>
    </div>
  );
}

function Header({
  site,
  page,
  assets,
}: {
  site: Site;
  page: Page;
  assets: Assets;
}) {
  return (
    <header className="docs-header">
      <Container size="full" className="docs-header__inner">
        <Wordmark site={site} />
        <Nav aria-label="Sites" className="docs-header__nav">
          {assets.sites.length > 1 &&
            assets.sites.map((s) => (
              <NavLink key={s.id} href={s.home.url} active={s.id === site.id}>
                {s.home.meta.label ?? s.title}
              </NavLink>
            ))}
          {site.sections
            .filter((s) => s.id === "guides")
            .map((s) => (
              <NavLink
                key={s.id}
                href={s.pages[0]?.url ?? "/"}
                active={page.section === s.id}
              >
                {s.title}
              </NavLink>
            ))}
          {site.extras.map((p) => (
            <NavLink key={p.url} href={p.url} active={p.url === page.url}>
              {p.meta.navTitle ?? p.title}
            </NavLink>
          ))}
          <NavLink href={assets.repo}>GitHub</NavLink>
        </Nav>
        <ThemeControls />
      </Container>
      {page.layout === "page" && (
        <details className="docs-mobilenav">
          <summary>Menu</summary>
          <SideNav site={site} current={page} />
        </details>
      )}
    </header>
  );
}

function Footer({ site, page }: { site: Site; page: Page }) {
  return (
    <footer className="docs-footer">
      <Container size="full" className="docs-footer__inner">
        <div className="docs-footer__party" aria-hidden="true">
          {STARTERS.map((s) => (
            <img
              key={s.id}
              src={sprite(s.dex)}
              alt=""
              width={30}
              height={30}
              loading="lazy"
            />
          ))}
        </div>
        <Text size="sm" tone="muted">
          MIT-licensed software. Pokémon and Pokémon card text and images ©
          Nintendo, Creatures and GAME FREAK; this project isn't affiliated with
          them. Built with Void DS (Editorial). Every page is also{" "}
          <a href={mdPathOf(page.url)}>Markdown</a>, indexed in{" "}
          <a href={`${site.mount}llms.txt`}>llms.txt</a>.
        </Text>
      </Container>
    </footer>
  );
}

function Shell({
  site,
  page,
  assets,
  children,
}: {
  site: Site;
  page: Page;
  assets: Assets;
  children: ReactNode;
}) {
  const title =
    page.url === site.home.url
      ? `${site.title}: ${page.title}`
      : `${page.title} · ${site.title}`;
  return (
    <html lang="en" data-void-brand="editorial" data-starter={DEFAULT_STARTER}>
      <head>
        <meta charSet="utf-8" />
        <meta name="viewport" content="width=device-width, initial-scale=1" />
        <title>{title}</title>
        {page.description && (
          <meta name="description" content={page.description} />
        )}
        {/* biome-ignore lint/security/noDangerouslySetInnerHtml: build-time constant pre-paint script */}
        <script dangerouslySetInnerHTML={{ __html: assets.themeScript }} />
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link
          rel="preconnect"
          href="https://fonts.gstatic.com"
          crossOrigin=""
        />
        <link
          rel="stylesheet"
          href="https://fonts.googleapis.com/css2?family=Fira+Sans:ital,wght@0,400;0,500;0,600;0,700;1,400&family=JetBrains+Mono:wght@400;500&family=Source+Serif+4:ital,opsz,wght@0,8..60,400;0,8..60,600;0,8..60,700;1,8..60,400&display=swap"
        />
        {assets.css.map((href) => (
          <link key={href} rel="stylesheet" href={href} />
        ))}
        <link rel="icon" href="/assets/favicon.svg" type="image/svg+xml" />
        <link rel="alternate" type="text/markdown" href={mdPathOf(page.url)} />
      </head>
      <body className="docs-body">
        <a href="#main" className="docs-skip">
          Skip to content
        </a>
        <Header site={site} page={page} assets={assets} />
        {children}
        <Footer site={site} page={page} />
        <script type="module" src={assets.js} />
      </body>
    </html>
  );
}

export function DocPage({
  site,
  page,
  assets,
  body,
}: {
  site: Site;
  page: Page;
  assets: Assets;
  body: ReactNode;
}) {
  const section = site.sections.find((s) => s.id === page.section);
  const fan = fanOf(page);
  return (
    <Shell site={site} page={page} assets={assets}>
      <div className="docs-layout">
        <aside className="docs-sidebar">
          <SideNav site={site} current={page} />
        </aside>
        <main id="main" className="docs-main">
          <article className="docs-article">
            {section?.pages[0] && (
              <Breadcrumb size="sm" className="docs-crumbs">
                <BreadcrumbItem>
                  <BreadcrumbLink href={section.pages[0].url}>
                    {section.title}
                  </BreadcrumbLink>
                </BreadcrumbItem>
                <BreadcrumbItem>
                  <BreadcrumbPage>
                    {page.meta.navTitle ?? page.title}
                  </BreadcrumbPage>
                </BreadcrumbItem>
              </Breadcrumb>
            )}
            <header className="docs-pagehead">
              {section && <TypePill section={section} />}
              <Heading level={1}>{page.title}</Heading>
              {page.description && (
                <Text size="lg" tone="muted">
                  {page.description}
                </Text>
              )}
            </header>
            {fan && (
              <CardFan cards={fan} caption={page.meta.fanCaption} inline />
            )}
            <Prose className="docs-prose">{body}</Prose>
            <PrevNext site={site} page={page} />
          </article>
          <Toc page={page} />
        </main>
      </div>
    </Shell>
  );
}

/** Cards named by a page's `fan:` frontmatter (see FANS), or null. */
function fanOf(page: Page): readonly CardArt[] | null {
  const name = page.meta.fan;
  if (!name) return null;
  const cards = FANS[name];
  if (!cards) throw new Error(`${page.file}: unknown fan "${name}"`);
  return cards;
}

function CardFan({
  cards,
  caption,
  inline = false,
}: {
  cards: readonly CardArt[];
  caption?: string;
  inline?: boolean;
}) {
  return (
    <figure className={inline ? "docs-fan docs-fan--inline" : "docs-fan"}>
      <div className="docs-fan__cards">
        {cards.map((c, i) => (
          <img
            key={c.id}
            className="docs-fan__card"
            data-i={i}
            src={c.src}
            alt={`${c.name} (${c.id})`}
            width={490}
            height={684}
          />
        ))}
      </div>
      {caption && (
        <figcaption>
          {/* biome-ignore lint/security/noDangerouslySetInnerHtml: frontmatter caption, inline code only */}
          <span dangerouslySetInnerHTML={{ __html: inlineCode(caption) }} />
        </figcaption>
      )}
    </figure>
  );
}

/** Escape text and turn `code` spans into <code>. */
function inlineCode(text: string): string {
  const esc = text
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");
  return esc.replace(/`([^`]+)`/g, "<code>$1</code>");
}

export function HomePage({
  site,
  page,
  assets,
  body,
  install,
}: {
  site: Site;
  page: Page;
  assets: Assets;
  body: ReactNode;
  install?: string;
}) {
  const cta = (v?: string) => (v ? (v.split("|") as [string, string]) : null);
  const primary = cta(page.meta.primary);
  const secondary = cta(page.meta.secondary);
  const href = (h: string) =>
    h.startsWith("/") && site.mount !== "/"
      ? site.mount.replace(/\/$/, "") + h
      : h;
  const installHtml = install ? highlight(install, "sh") : null;
  const hero = page.meta.heroCard ? cardArt(page.meta.heroCard) : null;
  const stats: [string, string][] = [
    [FACTS.cards ?? "", "cards"],
    [FACTS.sets ?? "", "sets"],
    [FACTS.standardCards ?? "", "in Standard"],
    [FACTS.newestSet ?? "", `newest set, ${FACTS.newestSetMonth}`],
  ];
  return (
    <Shell site={site} page={page} assets={assets}>
      <main id="main" className="docs-home">
        <section className="docs-hero">
          <Container size="lg" className="docs-hero__grid">
            <div className="docs-hero__copy">
              {page.eyebrow && (
                <span className="docs-eyebrow">
                  <Pokeball size={14} /> {page.eyebrow}
                </span>
              )}
              <Heading level={1} size={1} className="docs-hero__title">
                {page.title}
              </Heading>
              {page.description && (
                <Text size="lg" tone="muted" className="docs-hero__lede">
                  {page.description}
                </Text>
              )}
              {installHtml && (
                <pre
                  className="void-pre docs-code docs-hero__install"
                  data-language="sh"
                >
                  {/* biome-ignore lint/security/noDangerouslySetInnerHtml: Prism output for a frontmatter string */}
                  <code dangerouslySetInnerHTML={{ __html: installHtml }} />
                </pre>
              )}
              <div className="docs-hero__actions">
                {primary && (
                  <Button asChild size="lg">
                    <a href={href(primary[1])}>{primary[0]}</a>
                  </Button>
                )}
                {secondary && (
                  <Button asChild size="lg" variant="outline">
                    <a href={href(secondary[1])}>{secondary[0]}</a>
                  </Button>
                )}
              </div>
            </div>
            <dl className="docs-stats">
              {stats.map(([value, label]) => (
                <div key={label} className="docs-stats__item">
                  <dt>{label}</dt>
                  <dd>{value}</dd>
                </div>
              ))}
              <p className="docs-stats__source">
                Data <code>{FACTS.dataVersion}</code>, built from commit{" "}
                <code>{FACTS.commit}</code>
              </p>
            </dl>
          </Container>
          {hero && page.meta.heroSample && (
            <Container size="lg" className="docs-showcase">
              <figure className="docs-showcase__card">
                <img
                  src={hero.src}
                  alt={`${hero.name} (${hero.id})`}
                  width={490}
                  height={684}
                />
                <figcaption>
                  {hero.name} <code>{hero.id}</code>
                </figcaption>
              </figure>
              <SampleBlock id={page.meta.heroSample} />
            </Container>
          )}
        </section>
        <Container size="lg" className="docs-home__body">
          <Prose className="docs-prose">{body}</Prose>
        </Container>
      </main>
    </Shell>
  );
}
