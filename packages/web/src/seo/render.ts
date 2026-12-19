import {
  HOMEPAGE_ROUNDTRIP,
  HOMEPAGE_VERIFY_ZERO_UPLOAD,
  SEO_PAGES,
  SITEMAP_PATHS,
  type ExampleSpan,
  type RichTextSpan,
  type SeoPage,
} from "./pages.js";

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
): string | undefined {
  const raw = env.SITE_URL ?? env.VITE_SITE_URL;
  if (!raw) {
    return undefined;
  }

  const trimmed = raw.trim().replace(/\/+$/, "");
  return trimmed.length > 0 ? trimmed : undefined;
}

function absoluteUrl(path: string, siteUrl: string | undefined): string {
  if (!siteUrl) {
    return path;
  }
  return path === "/" ? `${siteUrl}/` : `${siteUrl}${path}`;
}

export function softwareApplicationJsonLd(page: SeoPage): Record<string, unknown> {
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
    url: page.canonicalPath,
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

function jsonLd(page: SeoPage): string {
  return `${JSON.stringify(softwareApplicationJsonLd(page))}\n    </script>\n    <script type="application/ld+json">\n${JSON.stringify(faqPageJsonLd(page))}`;
}

function navLinks(currentPath: string): string {
  const links = [
    { href: "/", label: "Home" },
    { href: "/sanitize-pdf-for-chatgpt", label: "Sanitize PDFs" },
    { href: "/redact-csv-docx-for-ai", label: "Redact CSV & DOCX" },
    { href: "/app", label: "Workspace" },
  ];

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

function renderHeroActions(page: SeoPage): string {
  const cta = `<a class="cta" href="/app">${escapeHtml(page.ctaLabel)}</a>`;
  if (page.path !== "/") {
    return `        <p>${cta}</p>`;
  }

  return `        <p class="hero-actions">${cta}
          <a class="verify-link" href="#${escapeHtml(HOMEPAGE_VERIFY_ZERO_UPLOAD.id)}">${escapeHtml(HOMEPAGE_VERIFY_ZERO_UPLOAD.linkLabel)}</a>
        </p>`;
}

export function renderSeoPage(page: SeoPage): string {
  const sections = page.sections
    .map((section) => {
      const paragraphs = section.body
        .map((paragraph) => `        <p>${escapeHtml(paragraph)}</p>`)
        .join("\n");
      return `      <section>
        <h2>${escapeHtml(section.heading)}</h2>
${paragraphs}
      </section>`;
    })
    .join("\n");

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
      ? `${renderHomepageRoundTrip()}\n${renderVerifyZeroUpload()}\n`
      : "";

  return `<!doctype html>
<html lang="en">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <title>${escapeHtml(page.title)}</title>
    <meta name="description" content="${escapeHtml(page.description)}" />
    <link rel="canonical" href="${escapeHtml(page.canonicalPath)}" />
    <meta property="og:type" content="website" />
    <meta property="og:title" content="${escapeHtml(page.ogTitle)}" />
    <meta property="og:description" content="${escapeHtml(page.ogDescription)}" />
    <meta property="og:url" content="${escapeHtml(page.canonicalPath)}" />
    <meta name="twitter:card" content="summary" />
    <meta name="twitter:title" content="${escapeHtml(page.ogTitle)}" />
    <meta name="twitter:description" content="${escapeHtml(page.ogDescription)}" />
    <link rel="icon" href="data:," />
    <link rel="stylesheet" href="/seo.css" />
    <script type="application/ld+json">
${jsonLd(page)}
    </script>
  </head>
  <body>
    <div class="site">
      <header class="hero">
        <p class="eyebrow">${escapeHtml(page.eyebrow)}</p>
        <nav class="nav" aria-label="Primary">
        ${navLinks(page.path)}
        </nav>
        <h1>${escapeHtml(page.heading)}</h1>
        <p class="lede">${escapeHtml(page.lede)}</p>
${renderHeroActions(page)}
      </header>
${homepageLead}${sections}
      <section>
        <h2>Frequently asked questions</h2>
        <div class="faq">
${faqs}
        </div>
      </section>
      <footer>
        <p>Documents stay in this browser. Open the <a href="/app">local workspace</a> to sanitize a file or pasted text.</p>
      </footer>
    </div>
  </body>
</html>
`;
}

export function renderAllSeoPages(): Array<{ path: string; html: string; filePath: string }> {
  return SEO_PAGES.map((page) => ({
    path: page.path,
    html: renderSeoPage(page),
    filePath: page.path === "/" ? "index.html" : `${page.path.slice(1)}/index.html`,
  }));
}

export function renderRobotsTxt(siteUrl: string | undefined = resolveSiteUrl()): string {
  const sitemap = siteUrl ? `${siteUrl}/sitemap.xml` : "/sitemap.xml";
  return `User-agent: *
Allow: /
Sitemap: ${sitemap}
`;
}

export function renderSitemapXml(siteUrl: string | undefined = resolveSiteUrl()): string {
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
