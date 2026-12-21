/**
 * @module layout Page chrome, built from @void-ds/react in the Editorial brand.
 * Everything is static HTML; src/client.js adds tabs, copy buttons and the theme toggle.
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
  Eyebrow,
  Heading,
  Nav,
  NavHeading,
  NavLink,
  Prose,
  Stack,
  Text,
} from "@void-ds/react";
import type { ReactNode } from "react";
import type { Page, Site } from "./content";

export interface Assets {
  css: string[];
  js: string;
  /** Inline pre-paint script (restores the stored light/dark choice). */
  themeScript: string;
  repo: string;
  /** Every site in the deployment, for the header switcher. */
  sites: readonly Site[];
}

function Wordmark({ site }: { site: Site }) {
  return (
    <a
      href={site.home.url}
      className="docs-wordmark"
      aria-label={`${site.title} home`}
    >
      <svg width="22" height="22" viewBox="0 0 24 24" aria-hidden="true">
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
          fill="var(--void-sys-color-accent)"
          stroke="currentColor"
          strokeWidth="2"
        />
      </svg>
      <span>{site.title}</span>
    </a>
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
        <div key={s.id} className="docs-sidenav__group">
          <NavHeading>{s.title}</NavHeading>
          {s.pages.map((p) => (
            <NavLink key={p.url} href={p.url} active={p.url === current.url}>
              {p.meta.navTitle ?? p.title}
            </NavLink>
          ))}
        </div>
      ))}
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
            <strong>{prev.title}</strong>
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
            <strong>{next.title}</strong>
          </a>
        </Card>
      )}
    </nav>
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
          {assets.sites.map((s) => (
            <NavLink key={s.id} href={s.home.url} active={s.id === site.id}>
              {s.home.meta.label ?? s.title}
            </NavLink>
          ))}
          <NavLink href={assets.repo}>GitHub</NavLink>
        </Nav>
        <button
          type="button"
          className="docs-theme void-button"
          data-theme-toggle=""
          data-variant="ghost"
          data-size="sm"
          aria-label="Colour theme"
        >
          <span data-theme-label="">Theme: system</span>
        </button>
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
    <html lang="en" data-void-brand="editorial">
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
        <footer className="docs-footer">
          <Container size="full">
            <Text size="sm" tone="muted">
              MIT-licensed software. Pokémon card text and images belong to
              their respective owners. This site is built with Void DS in the
              Editorial brand. Each page is also available as{" "}
              <a href={mdPathOf(page.url)}>Markdown</a>, and{" "}
              <a href={`${site.mount}llms.txt`}>llms.txt</a> indexes them.
            </Text>
          </Container>
        </footer>
        <script type="module" src={assets.js} />
      </body>
    </html>
  );
}

/** /guides/sets/ → /guides/sets.md; /engineering/ → /engineering/index.md */
export const mdPathOf = (url: string): string =>
  url === "/" ? "/index.md" : `${url.replace(/\/$/, "")}.md`;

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
                  <BreadcrumbPage>{page.title}</BreadcrumbPage>
                </BreadcrumbItem>
              </Breadcrumb>
            )}
            <header className="docs-pagehead">
              {page.eyebrow && <Eyebrow>{page.eyebrow}</Eyebrow>}
              <Heading level={1}>{page.title}</Heading>
              {page.description && (
                <Text size="lg" tone="muted">
                  {page.description}
                </Text>
              )}
            </header>
            <Prose className="docs-prose">{body}</Prose>
            <PrevNext site={site} page={page} />
          </article>
          <Toc page={page} />
        </main>
      </div>
    </Shell>
  );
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
  return (
    <Shell site={site} page={page} assets={assets}>
      <main id="main" className="docs-home">
        <section className="docs-hero">
          <Container size="lg">
            <Stack gap={4} className="docs-hero__copy">
              {page.eyebrow && <Eyebrow>{page.eyebrow}</Eyebrow>}
              <Heading level={1} size={1} className="docs-hero__title">
                {page.title}
              </Heading>
              {page.description && (
                <Text size="lg" tone="muted" className="docs-hero__lede">
                  {page.description}
                </Text>
              )}
              {install && (
                <pre
                  className="void-pre docs-code docs-hero__install"
                  data-language="sh"
                >
                  <code>{install}</code>
                </pre>
              )}
              <Stack direction="row" gap={3} className="docs-hero__actions">
                {primary && (
                  <Button asChild>
                    <a href={href(primary[1])}>{primary[0]}</a>
                  </Button>
                )}
                {secondary && (
                  <Button asChild variant="outline">
                    <a href={href(secondary[1])}>{secondary[0]}</a>
                  </Button>
                )}
              </Stack>
            </Stack>
          </Container>
        </section>
        <Container size="lg" className="docs-home__body">
          <Prose className="docs-prose">{body}</Prose>
        </Container>
      </main>
    </Shell>
  );
}
