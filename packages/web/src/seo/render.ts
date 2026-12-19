import {
  FOOTER_NAV_LINKS,
  GUIDE_NAV_LINKS,
  HOMEPAGE_META_ITEMS,
  HOMEPAGE_PREVIEW,
  HOMEPAGE_TRUST_CARDS,
  HOMEPAGE_VERIFY_ZERO_UPLOAD,
  PRIMARY_NAV_LINKS,
  SEO_PAGES,
  SITEMAP_PATHS,
  type PreviewSpan,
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

const SHIELD_MARK = `<svg class="brand-mark" viewBox="0 0 32 32" aria-hidden="true" focusable="false"><path fill="currentColor" d="M16 2.4 28 7v8.2c0 7.4-4.8 12.8-12 14.4C8.8 28 4 22.6 4 15.2V7l12-4.6Z"/><path fill="#ecfdf5" d="M16 7.2 23.4 10v5.1c0 4.3-2.7 7.6-7.4 8.8-4.7-1.2-7.4-4.5-7.4-8.8V10L16 7.2Z"/></svg>`;

const LOCK_ICON = `<svg class="icon-lock" viewBox="0 0 16 16" aria-hidden="true" focusable="false"><path fill="currentColor" d="M8 1.5A3.5 3.5 0 0 0 4.5 5v2H4a1.5 1.5 0 0 0-1.5 1.5v5A1.5 1.5 0 0 0 4 15h8a1.5 1.5 0 0 0 1.5-1.5v-5A1.5 1.5 0 0 0 12 7h-.5V5A3.5 3.5 0 0 0 8 1.5Zm2 5.5H6V5a2 2 0 1 1 4 0v2Z"/></svg>`;

const CHECK_ICON = `<svg class="icon-check" viewBox="0 0 16 16" aria-hidden="true" focusable="false"><path fill="currentColor" d="M6.4 11.2 3.3 8.1l1.1-1.1 2 2 5.2-5.2 1.1 1.1-6.3 6.3Z"/></svg>`;

const CHEVRON_ICON = `<svg class="faq-chevron" viewBox="0 0 16 16" aria-hidden="true" focusable="false"><path fill="currentColor" d="M4.2 6.2 8 10l3.8-3.8 1.1 1.1L8 12.2 3.1 7.3l1.1-1.1Z"/></svg>`;

const TRUST_ICONS: Record<(typeof HOMEPAGE_TRUST_CARDS)[number]["icon"], string> = {
  shield: `<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path fill="currentColor" d="M12 2.5 20 6v6.2c0 5.1-3.3 8.8-8 10.3-4.7-1.5-8-5.2-8-10.3V6l8-3.5Zm0 2.2L6 7.1v5.1c0 3.9 2.4 6.8 6 8.1 3.6-1.3 6-4.2 6-8.1V7.1l-6-2.4Z"/></svg>`,
  vault: `<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path fill="currentColor" d="M5 4h14a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2Zm0 2v12h14V6H5Zm7 2.2A3.8 3.8 0 1 1 8.2 12 3.8 3.8 0 0 1 12 8.2Zm0 2A1.8 1.8 0 1 0 13.8 12 1.8 1.8 0 0 0 12 10.2Z"/></svg>`,
  offline: `<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path fill="currentColor" d="M12 18.5a1.5 1.5 0 1 0 0 3 1.5 1.5 0 0 0 0-3Zm-4.4-2.3 1.4 1.4A4.4 4.4 0 0 1 12 16.5c1.1 0 2.1.4 2.9 1.1l1.4-1.4A6.4 6.4 0 0 0 12 14.5a6.4 6.4 0 0 0-4.4 1.7Zm-3.2-3.1 1.4 1.4A8.8 8.8 0 0 1 12 12.5c2.2 0 4.2.8 5.8 2.1l1.4-1.4A10.8 10.8 0 0 0 12 10.5a10.8 10.8 0 0 0-7.6 2.6ZM2.2 10l1.4 1.4A13.2 13.2 0 0 1 12 8.5c3.3 0 6.3 1.2 8.4 3.1L21.8 10A15.2 15.2 0 0 0 12 6.5 15.2 15.2 0 0 0 2.2 10Z"/></svg>`,
};

function navMarkup(links: readonly SeoNavLink[], currentPath: string): string {
  return links
    .map((link) => {
      const current = link.href === currentPath ? ' aria-current="page"' : "";
      return `<a href="${link.href}"${current}>${escapeHtml(link.label)}</a>`;
    })
    .join("\n          ");
}

function faqHref(pagePath: string): string {
  return pagePath === "/" ? "#faq" : "/#faq";
}

function renderSiteHeader(page: SeoPage): string {
  const faqLink = `<a href="${faqHref(page.path)}">FAQ</a>`;
  return `    <header class="site-header">
      <div class="site-header-inner">
        <a class="brand" href="/">
          ${SHIELD_MARK}
          <span>PII Sanitizer</span>
        </a>
        <nav class="site-nav" aria-label="Primary">
          ${navMarkup(PRIMARY_NAV_LINKS, page.path)}
          ${faqLink}
        </nav>
        <a class="header-cta" href="/app">Open Workspace</a>
      </div>
    </header>`;
}

function renderSiteFooter(page: SeoPage): string {
  return `    <footer class="site-footer">
      <div class="site-footer-inner">
        <p>Documents stay in this browser. Open the <a href="/app">local workspace</a> to sanitize a file or pasted text.</p>
        <nav class="footer-nav" aria-label="Site">
          ${navMarkup(FOOTER_NAV_LINKS, page.path)}
        </nav>
      </div>
    </footer>`;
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

function renderPreviewLine(spans: PreviewSpan[]): string {
  return spans
    .map((span) => {
      const text = escapeHtml(span.text);
      if (!span.entity) {
        return text;
      }
      return `<span class="entity-pill entity-${span.entity}">${text}</span>`;
    })
    .join("");
}

function renderHomepageHero(page: SeoPage): string {
  const meta = HOMEPAGE_META_ITEMS.map(
    (item) => `            <li>${CHECK_ICON}<span>${escapeHtml(item)}</span></li>`,
  ).join("\n");

  const tabs = HOMEPAGE_PREVIEW.panels
    .map((panel) => {
      const selected = panel.id === "sanitized";
      return `              <button type="button" class="preview-tab" role="tab" id="preview-tab-${panel.id}" aria-controls="preview-panel-${panel.id}" aria-selected="${selected ? "true" : "false"}" tabindex="${selected ? "0" : "-1"}">${escapeHtml(panel.label)}</button>`;
    })
    .join("\n");

  const panels = HOMEPAGE_PREVIEW.panels
    .map((panel) => {
      const selected = panel.id === "sanitized";
      const lines = panel.lines
        .map((line) => `                  <li>${renderPreviewLine(line)}</li>`)
        .join("\n");
      return `              <div class="preview-panel" role="tabpanel" id="preview-panel-${panel.id}" aria-labelledby="preview-tab-${panel.id}"${selected ? "" : " hidden"}>
                <ol class="preview-lines">
${lines}
                </ol>
              </div>`;
    })
    .join("\n");

  return `      <section class="hero-split" aria-labelledby="hero-heading">
        <div class="hero-copy">
          <p class="hero-badge">${LOCK_ICON}<span>${escapeHtml(page.eyebrow)}</span></p>
          <h1 id="hero-heading">${escapeHtml(page.heading)}</h1>
          <p class="lede">${escapeHtml(page.lede)}</p>
          <p class="hero-actions">
            <a class="cta" href="/app">${escapeHtml(page.ctaLabel)}</a>
            <a class="cta-secondary" href="#${escapeHtml(HOMEPAGE_VERIFY_ZERO_UPLOAD.id)}">Verify Zero Upload</a>
          </p>
          <ul class="hero-meta">
${meta}
          </ul>
        </div>
        <aside class="preview-card" data-preview-card aria-label="${escapeHtml(HOMEPAGE_PREVIEW.heading)}">
          <div class="preview-toolbar">
            <div class="preview-tabs" role="tablist" aria-label="Sanitizer preview states">
${tabs}
            </div>
            <span class="csp-pill"><code>connect-src 'none'</code></span>
          </div>
          <div class="preview-body">
${panels}
          </div>
          <p class="preview-footer">
            <span>${escapeHtml(HOMEPAGE_PREVIEW.footerNote)}</span>
            <span>${escapeHtml(HOMEPAGE_PREVIEW.footerMeta)}</span>
          </p>
        </aside>
      </section>`;
}

function renderTrustGrid(): string {
  const cards = HOMEPAGE_TRUST_CARDS.map(
    (card) => `          <article class="trust-card">
            <div class="trust-icon">${TRUST_ICONS[card.icon]}</div>
            <h3>${escapeHtml(card.title)}</h3>
            <p class="trust-detail">${escapeHtml(card.detail)}</p>
            <p>${escapeHtml(card.body)}</p>
          </article>`,
  ).join("\n");

  const steps = HOMEPAGE_VERIFY_ZERO_UPLOAD.steps
    .map((step) => `            <li>${renderRichText(step)}</li>`)
    .join("\n");

  return `      <section class="trust-section" aria-labelledby="trust-heading">
        <h2 id="trust-heading">Zero-egress by design</h2>
        <p class="section-lede">The marketing pages stay static. The workspace enforces a zero-upload policy you can verify yourself.</p>
        <div class="trust-grid">
${cards}
        </div>
        <div id="${escapeHtml(HOMEPAGE_VERIFY_ZERO_UPLOAD.id)}" class="verify-callout">
          <h3 id="verify-zero-upload-heading">${escapeHtml(HOMEPAGE_VERIFY_ZERO_UPLOAD.heading)}</h3>
          <p>${escapeHtml(HOMEPAGE_VERIFY_ZERO_UPLOAD.intro)}</p>
          <ol class="verify-steps">
${steps}
          </ol>
        </div>
      </section>`;
}

function renderHomepageGuides(): string {
  const items = GUIDE_NAV_LINKS.map(
    (link) => `            <li><a href="${link.href}">${escapeHtml(link.label)}</a></li>`,
  ).join("\n");

  return `      <section class="guide-cluster" aria-labelledby="guide-cluster-heading">
        <h2 id="guide-cluster-heading">High-intent guides</h2>
        <p>Compare redaction with pseudonymization, then follow the PDF and CSV workflows for ChatGPT and Claude.</p>
        <ul class="guide-links">
${items}
        </ul>
      </section>`;
}

function renderPageHero(page: SeoPage): string {
  const homeLink = page.homeLinkLabel
    ? `\n            <a class="home-link" href="/">${escapeHtml(page.homeLinkLabel)}</a>`
    : "";

  return `      <section class="page-hero">
        <p class="eyebrow">${escapeHtml(page.eyebrow)}</p>
        <h1>${escapeHtml(page.heading)}</h1>
        <p class="lede">${escapeHtml(page.lede)}</p>
        <p class="hero-actions">
          <a class="cta" href="${escapeHtml(page.ctaHref)}">${escapeHtml(page.ctaLabel)}</a>${homeLink}
        </p>
      </section>`;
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

function renderFaqs(page: SeoPage): string {
  const items = page.faqs
    .map((item, index) => {
      const open = index === 0 ? " open" : "";
      return `          <details class="faq-item"${open}>
            <summary>
              <span>${escapeHtml(item.question)}</span>
              ${CHEVRON_ICON}
            </summary>
            <p>${escapeHtml(item.answer)}</p>
          </details>`;
    })
    .join("\n");

  return `      <section id="faq" class="faq-section" aria-labelledby="faq-heading">
        <h2 id="faq-heading">Frequently asked questions</h2>
        <div class="faq-list">
${items}
        </div>
      </section>`;
}

export function renderSeoPage(page: SeoPage, siteUrl: string = resolveSiteUrl()): string {
  const canonical = absoluteUrl(page.canonicalPath, siteUrl);
  const sections = page.sections.map((section) => renderSection(section)).join("\n");
  const isHome = page.path === "/";
  const homepageLead = isHome
    ? `${renderHomepageHero(page)}\n${renderTrustGrid()}\n${renderHomepageGuides()}\n`
    : `${renderPageHero(page)}\n`;
  const extraSections = isHome ? "" : `${renderQuickVerdict(page)}${renderComparison(page)}${renderDecisionGuide(page)}${sections}\n`;
  const previewScript = isHome ? `    <script src="/preview-tabs.js" defer></script>\n` : "";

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
${renderSiteHeader(page)}
    <main class="site">
${homepageLead}${extraSections}${renderFaqs(page)}
${renderRelatedGuides(page)}    </main>
${renderSiteFooter(page)}
${previewScript}  </body>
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
