import { SEO_PAGES, SITEMAP_PATHS, type SeoPage } from "./pages.js";

export function escapeHtml(value: string): string {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
}

function jsonLd(page: SeoPage): string {
  const software = {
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

  const faq = {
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

  return `${JSON.stringify(software)}\n    </script>\n    <script type="application/ld+json">\n${JSON.stringify(faq)}`;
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
        <p><a class="cta" href="/app">${escapeHtml(page.ctaLabel)}</a></p>
      </header>
${sections}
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

export function renderRobotsTxt(): string {
  return `User-agent: *
Allow: /
Sitemap: /sitemap.xml
`;
}

export function renderSitemapXml(): string {
  const urls = SITEMAP_PATHS.map(
    (path) => `  <url>\n    <loc>${path}</loc>\n  </url>`,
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
