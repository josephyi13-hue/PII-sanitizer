import {
  FOOTER_NAV_LINKS,
  GUIDE_NAV_LINKS,
  HOMEPAGE_ROUNDTRIP,
  HOMEPAGE_VERIFY_ZERO_UPLOAD,
  PRIMARY_NAV_LINKS,
  SEO_PAGES,
  SITEMAP_PATHS,
  type ExampleSpan,
  type RichTextSpan,
  type SeoNavLink,
  type SeoPage,
  type SeoSection,
} from "./pages.js";

export const DEFAULT_SITE_URL = "https://pii-sanitizer-one.vercel.app";

export function escapeHtml(value: string): string {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
}

function escapeXml(value: string): string {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&apos;");
}

export function resolveSiteUrl(
  env: Record<string, string | undefined> = process.env,
): string {
  const raw = env.SITE_URL ?? env.VITE_SITE_URL ?? DEFAULT_SITE_URL;
  const trimmed = raw.trim().replace(/\/+$/, "");
  return trimmed.length > 0 ? trimmed : DEFAULT_SITE_URL;
}

export function absoluteUrl(path: string, siteUrl: string = resolveSiteUrl()): string {
  return path === "/" ? `${siteUrl}/` : `${siteUrl}${path}`;
}

export function softwareApplicationJsonLd(
  page: SeoPage,
  siteUrl: string = resolveSiteUrl(),
): Record<string, unknown> {
  return {
    "@context": "https://schema.org",
    "@type": "SoftwareApplication",
    name: "PII Sanitizer",
    applicationCategory: "SecurityApplication",
    operatingSystem: "Any",
    offers: {
      "@type": "Offer",
      price: "0",
      priceCurrency: "USD",
    },
    description: page.description,
    url: absoluteUrl(page.canonicalPath, siteUrl),
    featureList: [
      "100% client-side PII sanitization",
      "Zero upload",
      "Deterministic pseudonymization",
      "Local rehydration",
    ],
  };
}

export function faqPageJsonLd(page: SeoPage): Record<string, unknown> {
  return {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    mainEntity: page.faqs.map((item) => ({
      "@type": "Question",
      name: item.question,
      acceptedAnswer: {
        "@type": "Answer",
        text: item.answer,
      },
    })),
  };
}

function jsonLd(page: SeoPage, siteUrl: string): string {
  return `${JSON.stringify(softwareApplicationJsonLd(page, siteUrl))}\n    </script>\n    <script type="application/ld+json">\n${JSON.stringify(faqPageJsonLd(page))}`;
}

function navMarkup(links: readonly SeoNavLink[], currentPath: string): string {
  return links
    .map((link) => {
      const current = link.href === currentPath ? ' aria-current="page"' : "";
      return `<a href="${link.href}"${current}>${escapeHtml(link.label)}</a>`;
    })
    .join("\n        ");
}

function renderExampleLine(spans: ExampleSpan[]): string {
  return spans
    .map((span) => {
      const text = escapeHtml(span.text);
      if (!span.mark) {
        return text;
      }
      return `<mark class="mark-${span.mark}">${text}</mark>`;
    })
    .join("");
}

function renderRichText(spans: RichTextSpan[]): string {
  return spans
    .map((span) => {
      let html = escapeHtml(span.text);
      if (span.code) {
        html = `<code>${html}</code>`;
      }
      if (span.strong) {
        html = `<strong>${html}</strong>`;
      }
      if (span.href) {
        html = `<a href="${escapeHtml(span.href)}">${html}</a>`;
      }
      return html;
    })
    .join("");
}

function renderHomepageRoundTrip(): string {
  const columns = HOMEPAGE_ROUNDTRIP.columns
    .map((column) => {
      const lines = column.lines
        .map((line) => `            <li>${renderExampleLine(line)}</li>`)
        .join("\n");
      return `        <article class="roundtrip-card">
          <h3>${escapeHtml(column.title)}</h3>
          <ol class="roundtrip-lines">
${lines}
          </ol>
        </article>`;
    })
    .join("\n");

  return `      <section class="roundtrip" aria-labelledby="roundtrip-heading">
        <h2 id="roundtrip-heading">${escapeHtml(HOMEPAGE_ROUNDTRIP.heading)}</h2>
        <p>${escapeHtml(HOMEPAGE_ROUNDTRIP.intro)}</p>
        <div class="roundtrip-grid">
${columns}
        </div>
      </section>`;
}

function renderVerifyZeroUpload(): string {
  const steps = HOMEPAGE_VERIFY_ZERO_UPLOAD.steps
    .map((step) => `          <li>${renderRichText(step)}</li>`)
    .join("\n");

  return `      <section id="${escapeHtml(HOMEPAGE_VERIFY_ZERO_UPLOAD.id)}" class="verify-callout" aria-labelledby="verify-zero-upload-heading">
        <h2 id="verify-zero-upload-heading">${escapeHtml(HOMEPAGE_VERIFY_ZERO_UPLOAD.heading)}</h2>
        <p>${escapeHtml(HOMEPAGE_VERIFY_ZERO_UPLOAD.intro)}</p>
        <ol class="verify-steps">
${steps}
        </ol>
      </section>`;
}

function renderHomepageGuides(): string {
  const items = GUIDE_NAV_LINKS.map(
    (link) => `          <li><a href="${link.href}">${escapeHtml(link.label)}</a></li>`,
  ).join("\n");

  return `      <section class="guide-cluster" aria-labelledby="guide-cluster-heading">
        <h2 id="guide-cluster-heading">High-intent guides</h2>
        <p>Compare redaction with pseudonymization, then follow the PDF and CSV workflows for ChatGPT and Claude.</p>
        <ul class="guide-links">
${items}
        </ul>
      </section>`;
}

function renderHeroActions(page: SeoPage): string {
  const cta = `<a class="cta" href="${escapeHtml(page.ctaHref)}">${escapeHtml(page.ctaLabel)}</a>`;
  const homeLink = page.homeLinkLabel
    ? `\n          <a class="home-link" href="/">${escapeHtml(page.homeLinkLabel)}</a>`
    : "";

  if (page.path !== "/") {
    return `        <p class="hero-actions">${cta}${homeLink}</p>`;
  }

  return `        <p class="hero-actions">${cta}
          <a class="verify-link" href="#${escapeHtml(HOMEPAGE_VERIFY_ZERO_UPLOAD.id)}">${escapeHtml(HOMEPAGE_VERIFY_ZERO_UPLOAD.linkLabel)}</a>
        </p>`;
}

function renderQuickVerdict(page: SeoPage): string {
  if (!page.quickVerdict) {
    return "";
  }

  return `      <section class="quick-verdict">
        <h2>Quick Verdict</h2>
        <p class="answer-first">${escapeHtml(page.quickVerdict)}</p>
      </section>
`;
}

function renderComparison(page: SeoPage): string {
  if (!page.comparison) {
    return "";
  }

  const rows = page.comparison.rows
    .map(
      (row) => `            <tr>
              <th scope="row">${escapeHtml(row.criterion)}</th>
              <td>${escapeHtml(row.redaction)}</td>
              <td>${escapeHtml(row.pseudonymization)}</td>
            </tr>`,
    )
    .join("\n");

  return `      <section>
        <h2>${escapeHtml(page.comparison.heading)}</h2>
        <div class="table-wrap">
          <table>
            <caption>${escapeHtml(page.comparison.caption)}</caption>
            <thead>
              <tr>
                <th scope="col">${escapeHtml(page.comparison.criterionLabel)}</th>
                <th scope="col">${escapeHtml(page.comparison.redactionLabel)}</th>
                <th scope="col">${escapeHtml(page.comparison.pseudonymizationLabel)}</th>
              </tr>
            </thead>
            <tbody>
${rows}
            </tbody>
          </table>
        </div>
      </section>
`;
}

function renderDecisionGuide(page: SeoPage): string {
  if (!page.decisionGuide) {
    return "";
  }

  const items = page.decisionGuide.items
    .map(
      (item) => `          <article>
            <h3>${escapeHtml(item.heading)}</h3>
            <p>${escapeHtml(item.body)}</p>
          </article>`,
    )
    .join("\n");

  return `      <section>
        <h2>${escapeHtml(page.decisionGuide.heading)}</h2>
        <p>${escapeHtml(page.decisionGuide.intro)}</p>
        <div class="decision-guide">
${items}
        </div>
      </section>
`;
}

function renderSection(section: SeoSection): string {
  const summary = section.summary
    ? `        <p class="answer-first">${escapeHtml(section.summary)}</p>\n`
    : "";
  const paragraphs = section.body
    .map((paragraph) => `        <p>${escapeHtml(paragraph)}</p>`)
    .join("\n");
  return `      <section>
        <h2>${escapeHtml(section.heading)}</h2>
${summary}${paragraphs}
      </section>`;
}

function renderRelatedGuides(page: SeoPage): string {
  if (!page.path.startsWith("/guides/")) {
    return "";
  }

  const items = GUIDE_NAV_LINKS.filter((link) => link.href !== page.path)
    .map((link) => `          <li><a href="${link.href}">${escapeHtml(link.label)}</a></li>`)
    .join("\n");

  return `      <section class="guide-cluster" aria-labelledby="related-guides-heading">
        <h2 id="related-guides-heading">Related guides</h2>
        <p>Continue with another workflow, or return to the <a href="/">homepage</a>.</p>
        <ul class="guide-links">
${items}
        </ul>
      </section>
`;
}

export function renderSeoPage(page: SeoPage, siteUrl: string = resolveSiteUrl()): string {
  const canonical = absoluteUrl(page.canonicalPath, siteUrl);
  const sections = page.sections.map((section) => renderSection(section)).join("\n");

  const faqs = page.faqs
    .map(
      (item) => `        <article>
          <h3>${escapeHtml(item.question)}</h3>
          <p>${escapeHtml(item.answer)}</p>
        </article>`,
    )
    .join("\n");

  const homepageLead =
    page.path === "/"
      ? `${renderHomepageRoundTrip()}\n${renderVerifyZeroUpload()}\n${renderHomepageGuides()}\n`
      : "";

  return `<!doctype html>
<html lang="en">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <title>${escapeHtml(page.title)}</title>
    <meta name="description" content="${escapeHtml(page.description)}" />
    <link rel="canonical" href="${escapeHtml(canonical)}" />
    <meta property="og:type" content="website" />
    <meta property="og:title" content="${escapeHtml(page.ogTitle)}" />
    <meta property="og:description" content="${escapeHtml(page.ogDescription)}" />
    <meta property="og:url" content="${escapeHtml(canonical)}" />
    <meta name="twitter:card" content="summary" />
    <meta name="twitter:title" content="${escapeHtml(page.ogTitle)}" />
    <meta name="twitter:description" content="${escapeHtml(page.ogDescription)}" />
    <link rel="icon" href="data:," />
    <link rel="stylesheet" href="/seo.css" />
    <script type="application/ld+json">
${jsonLd(page, siteUrl)}
    </script>
  </head>
  <body>
    <div class="site">
      <header class="hero">
        <p class="eyebrow">${escapeHtml(page.eyebrow)}</p>
        <nav class="nav" aria-label="Primary">
        ${navMarkup(PRIMARY_NAV_LINKS, page.path)}
        </nav>
        <nav class="nav nav-guides" aria-label="Guides">
        ${navMarkup(GUIDE_NAV_LINKS, page.path)}
        </nav>
        <h1>${escapeHtml(page.heading)}</h1>
        <p class="lede">${escapeHtml(page.lede)}</p>
${renderHeroActions(page)}
      </header>
${homepageLead}${renderQuickVerdict(page)}${renderComparison(page)}${renderDecisionGuide(page)}${sections}
      <section>
        <h2>Frequently asked questions</h2>
        <div class="faq">
${faqs}
        </div>
      </section>
${renderRelatedGuides(page)}      <footer>
        <p>Documents stay in this browser. Open the <a href="/app">local workspace</a> to sanitize a file or pasted text.</p>
        <nav class="footer-nav" aria-label="Site">
        ${navMarkup(FOOTER_NAV_LINKS, page.path)}
        </nav>
      </footer>
    </div>
  </body>
</html>
`;
}

export function renderAllSeoPages(
  siteUrl: string = resolveSiteUrl(),
): Array<{ path: string; html: string; filePath: string }> {
  return SEO_PAGES.map((page) => ({
    path: page.path,
    html: renderSeoPage(page, siteUrl),
    filePath: page.path === "/" ? "index.html" : `${page.path.slice(1)}/index.html`,
  }));
}

export function renderRobotsTxt(siteUrl: string = resolveSiteUrl()): string {
  return `User-agent: *
Allow: /
Sitemap: ${siteUrl}/sitemap.xml
`;
}

export function renderSitemapXml(siteUrl: string = resolveSiteUrl()): string {
  const urls = SITEMAP_PATHS.map(
    (path) => `  <url>\n    <loc>${escapeXml(absoluteUrl(path, siteUrl))}</loc>\n  </url>`,
  ).join("\n");

  return `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${urls}
</urlset>
`;
}

export function findSeoPage(pathname: string): SeoPage | undefined {
  const normalized = pathname.replace(/\/+$/, "") || "/";
  return SEO_PAGES.find((page) => page.path === normalized);
}
