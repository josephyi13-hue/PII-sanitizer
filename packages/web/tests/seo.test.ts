import { readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import {
  FOOTER_NAV_LINKS,
  GUIDE_PATHS,
  HOMEPAGE_META_ITEMS,
  HOMEPAGE_PREVIEW,
  HOMEPAGE_TRUST_CARDS,
  HOMEPAGE_VERIFY_ZERO_UPLOAD,
  SEO_PAGES,
  SITEMAP_PATHS,
} from "../src/seo/pages.js";
import {
  DEFAULT_SITE_URL,
  absoluteUrl,
  faqPageJsonLd,
  renderAllSeoPages,
  renderRobotsTxt,
  renderSeoPage,
  renderSitemapXml,
  resolveSiteUrl,
} from "../src/seo/render.js";

const webRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");

function homepagePage() {
  const page = SEO_PAGES.find((entry) => entry.path === "/");
  if (!page) {
    throw new Error("Homepage SEO page is missing.");
  }
  return page;
}

function pageByPath(pathName: string) {
  const page = SEO_PAGES.find((entry) => entry.path === pathName);
  if (!page) {
    throw new Error(`SEO page is missing: ${pathName}`);
  }
  return page;
}

function decodeHtml(value: string): string {
  return value
    .replaceAll("&quot;", '"')
    .replaceAll("&lt;", "<")
    .replaceAll("&gt;", ">")
    .replaceAll("&amp;", "&");
}

function extractJsonLdBlocks(html: string): unknown[] {
  const blocks = [...html.matchAll(/<script type="application\/ld\+json">\s*([\s\S]*?)\s*<\/script>/g)];
  return blocks.map((match) => JSON.parse(match[1] ?? ""));
}

function extractRenderedFaqs(html: string): Array<{ question: string; answer: string }> {
  const faqSection = html.match(/<div class="faq-list">([\s\S]*?)<\/div>/);
  if (!faqSection?.[1]) {
    throw new Error("Rendered FAQ accordion is missing.");
  }

  return [
    ...faqSection[1].matchAll(
      /<details class="faq-item"[^>]*>\s*<summary>\s*<span>([\s\S]*?)<\/span>[\s\S]*?<\/summary>\s*<p>([\s\S]*?)<\/p>\s*<\/details>/g,
    ),
  ].map((match) => ({
    question: decodeHtml(match[1] ?? ""),
    answer: decodeHtml(match[2] ?? ""),
  }));
}

function sitemapLocs(xml: string): string[] {
  return [...xml.matchAll(/<loc>([\s\S]*?)<\/loc>/g)].map((match) => match[1] ?? "");
}

function wordCount(value: string): number {
  return value.trim().split(/\s+/).length;
}

function headingTags(html: string, tag: "h1" | "h2" | "h3"): string[] {
  return [...html.matchAll(new RegExp(`<${tag}(?:\\s[^>]*)?>([\\s\\S]*?)</${tag}>`, "g"))].map(
    (match) => decodeHtml(match[1] ?? ""),
  );
}

function faqPageBlock(html: string) {
  return extractJsonLdBlocks(html).find(
    (block): block is { "@type": string; mainEntity: Array<{ name: string; acceptedAnswer: { text: string } }> } =>
      typeof block === "object" &&
      block !== null &&
      "@type" in block &&
      (block as { "@type": string })["@type"] === "FAQPage",
  );
}

function scriptSrcs(html: string): string[] {
  return [...html.matchAll(/<script[^>]+src=["']([^"']+)["']/gi)].map((match) => match[1] ?? "");
}

describe("pre-rendered SEO landing pages", () => {
  it("gives each landing page unique titles, descriptions, JSON-LD, and /app CTAs", () => {
    const rendered = SEO_PAGES.map((page) => ({
      page,
      html: renderSeoPage(page),
    }));

    const titles = rendered.map((entry) => entry.page.title);
    const descriptions = rendered.map((entry) => entry.page.description);
    expect(new Set(titles).size).toBe(SEO_PAGES.length);
    expect(new Set(descriptions).size).toBe(SEO_PAGES.length);

    for (const { page, html } of rendered) {
      expect(html).toContain(`<title>${page.title}</title>`);
      expect(html).toContain(`<meta name="description" content="${page.description}" />`);
      expect(html).toContain(`<link rel="canonical" href="${absoluteUrl(page.canonicalPath)}" />`);
      expect(html).toContain('property="og:title"');
      expect(html).toContain('property="og:description"');
      expect(html).toContain('"@type":"SoftwareApplication"');
      expect(html).toContain('"@type":"FAQPage"');
      expect(html).toContain('href="/app"');
      expect(html).toContain('class="site-header"');
      expect(html).toContain('class="site-footer"');
      expect(html).toContain('<link rel="stylesheet" href="/seo.css" />');
      expect(html).not.toMatch(/fonts\.googleapis\.com/);
      expect(html).not.toMatch(/<link(?![^>]*rel="canonical")[^>]+href=["']https?:\/\//i);
      const srcs = scriptSrcs(html);
      if (page.path === "/") {
        expect(srcs).toEqual(["/preview-tabs.js"]);
      } else {
        expect(srcs).toEqual([]);
      }
    }
  });

  it("renders the redesigned homepage split hero, preview tabs, and trust grid", () => {
    const html = renderSeoPage(homepagePage());
    const previewScript = readFileSync(path.join(webRoot, "public", "preview-tabs.js"), "utf8");
    const seoCss = readFileSync(path.join(webRoot, "public", "seo.css"), "utf8");

    expect(html).toContain("Sanitize PII for ChatGPT &amp; Claude without uploading a file.");
    expect(html).toContain("100% Client-Side · Zero Upload");
    expect(html).toContain('class="hero-split"');
    expect(html).toContain('class="preview-card"');
    expect(html).toContain('role="tablist"');
    expect(html).toContain('role="tab"');
    expect(html).toContain('role="tabpanel"');
    expect(html).toContain(">Before</button>");
    expect(html).toContain(">Sanitized</button>");
    expect(html).toContain(">Rehydrated</button>");
    expect(html).toContain('id="preview-tab-sanitized"');
    expect(html).toContain('aria-selected="true"');
    expect(html).toContain('id="preview-panel-sanitized"');
    expect(html).toContain('id="preview-panel-before"');
    expect(html).toContain("hidden");
    expect(html).toContain("[PERSON_1]");
    expect(html).toContain("[EMAIL_1]");
    expect(html).toContain("[SSN_1]");
    expect(html).toContain('class="entity-pill entity-person"');
    expect(html).toContain('class="entity-pill entity-email"');
    expect(html).toContain('class="entity-pill entity-ssn"');
    expect(html).toContain("connect-src 'none'");
    expect(html).toContain(HOMEPAGE_PREVIEW.footerNote);
    expect(html).toContain(HOMEPAGE_PREVIEW.footerMeta);
    expect(html).toContain("Open Local Workspace");
    expect(html).toContain('href="#verify-zero-upload"');
    expect(html).toContain("Verify Zero Upload");
    for (const item of HOMEPAGE_META_ITEMS) {
      expect(html).toContain(item.replaceAll("&", "&amp;"));
    }
    expect(html).toContain('class="trust-grid"');
    for (const card of HOMEPAGE_TRUST_CARDS) {
      expect(html).toContain(card.title);
      expect(html).toContain(card.detail);
    }
    expect(html).toContain('href="/sanitize-pdf-for-chatgpt"');
    expect(html).toContain('href="/redact-csv-docx-for-ai"');
    expect(html).toContain('href="/guides/redaction-vs-pseudonymization"');
    expect(html).toContain('href="#faq"');
    expect(html).toContain("Open Workspace");
    expect(html).toContain('<script src="/preview-tabs.js" defer></script>');
    expect(previewScript).toContain('role="tab"');
    expect(previewScript).not.toMatch(/https?:\/\//);
    expect(seoCss).toContain("--bg: #fafaf8");
    expect(seoCss).toContain("--accent: #047857");
    expect(seoCss).toContain("ui-sans-serif, system-ui");
    expect(seoCss).toContain("backdrop-filter: blur(8px)");
    expect(seoCss).toContain(".entity-person");
    expect(seoCss).toContain(".entity-email");
    expect(seoCss).toContain(".entity-ssn");

    for (const page of SEO_PAGES.filter((entry) => entry.path !== "/")) {
      const other = renderSeoPage(page);
      expect(other).not.toContain('class="preview-card"');
      expect(other).not.toContain("preview-tabs.js");
    }
  });

  it("adds a homepage verify-zero-upload link and 3-step callout", () => {
    const html = renderSeoPage(homepagePage());

    expect(html).toContain('href="#verify-zero-upload"');
    expect(html).toContain("How to verify zero upload yourself");
    expect(html).toContain(`id="${HOMEPAGE_VERIFY_ZERO_UPLOAD.id}"`);
    expect(html).toContain("Open ");
    expect(html).toContain('href="/app"');
    expect(html).toContain("<code>F12</code>");
    expect(html).toContain("<code>Cmd+Option+I</code>");
    expect(html).toContain("<strong>Network</strong>");
    expect(html).toContain("Drop a sample PDF, DOCX, or CSV");
    expect(html).toContain("<strong>Airplane Mode</strong>");
    expect(html).toContain("<strong>0 network requests</strong>");
    expect(html).toContain("<code>connect-src 'none'</code>");
    expect((html.match(/<ol class="verify-steps">[\s\S]*?<\/ol>/)?.[0].match(/<li>/g) ?? []).length).toBe(3);

    for (const page of SEO_PAGES.filter((entry) => entry.path !== "/")) {
      const other = renderSeoPage(page);
      expect(other).not.toContain('id="verify-zero-upload"');
      expect(other).not.toContain('href="#verify-zero-upload"');
    }
  });

  it("renders a native details FAQ accordion that matches FAQPage JSON-LD verbatim", () => {
    const page = homepagePage();
    const html = renderSeoPage(page);
    const blocks = extractJsonLdBlocks(html);
    const faqBlock = faqPageBlock(html);
    const renderedFaqs = extractRenderedFaqs(html);

    expect(html).toContain('id="faq"');
    expect(html).toContain('class="faq-list"');
    expect(html).toContain('<details class="faq-item" open>');
    expect(html).toContain("<summary>");
    expect(blocks.some((block) => typeof block === "object" && block !== null && "@type" in block && (block as { "@type": string })["@type"] === "SoftwareApplication")).toBe(true);
    expect(faqBlock).toEqual(faqPageJsonLd(page));
    expect(renderedFaqs).toEqual(page.faqs);
    expect(faqBlock?.mainEntity.map((item) => ({ question: item.name, answer: item.acceptedAnswer.text }))).toEqual(
      renderedFaqs,
    );
    expect(renderedFaqs).toHaveLength(page.faqs.length);
  });

  it("renders robots.txt and a valid sitemap covering the landing pages and /app", () => {
    const robots = renderRobotsTxt();
    const sitemap = renderSitemapXml();
    const files = renderAllSeoPages().map((page) => page.filePath);

    expect(files).toEqual([
      "index.html",
      "sanitize-pdf-for-chatgpt/index.html",
      "redact-csv-docx-for-ai/index.html",
      "guides/redaction-vs-pseudonymization/index.html",
      "guides/sanitize-pdf-for-chatgpt/index.html",
      "guides/anonymize-csv-for-claude/index.html",
    ]);
    expect(robots).toContain(`Sitemap: ${DEFAULT_SITE_URL}/sitemap.xml`);
    expect(sitemap.startsWith('<?xml version="1.0" encoding="UTF-8"?>')).toBe(true);
    expect(sitemap).toContain('<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">');
    expect(sitemap.trimEnd().endsWith("</urlset>")).toBe(true);
    expect(sitemapLocs(sitemap)).toEqual(SITEMAP_PATHS.map((pathName) => absoluteUrl(pathName)));
    expect(sitemap).toContain(`<loc>${DEFAULT_SITE_URL}/</loc>`);
    expect(sitemap).toContain(`<loc>${DEFAULT_SITE_URL}/sanitize-pdf-for-chatgpt</loc>`);
    expect(sitemap).toContain(`<loc>${DEFAULT_SITE_URL}/redact-csv-docx-for-ai</loc>`);
    expect(sitemap).toContain(`<loc>${DEFAULT_SITE_URL}/app</loc>`);
    for (const guidePath of GUIDE_PATHS) {
      expect(sitemap).toContain(`<loc>${DEFAULT_SITE_URL}${guidePath}</loc>`);
    }
  });

  it("overrides sitemap and robots base URLs from SITE_URL or VITE_SITE_URL", () => {
    expect(resolveSiteUrl({})).toBe(DEFAULT_SITE_URL);
    expect(resolveSiteUrl({ SITE_URL: "https://pii.example.test/" })).toBe("https://pii.example.test");
    expect(resolveSiteUrl({ VITE_SITE_URL: "https://custom.example.test" })).toBe(
      "https://custom.example.test",
    );
    expect(resolveSiteUrl({ SITE_URL: "https://primary.example.test", VITE_SITE_URL: "https://ignored.example.test" })).toBe(
      "https://primary.example.test",
    );

    const sitemap = renderSitemapXml("https://pii.example.test");
    const robots = renderRobotsTxt("https://pii.example.test");

    expect(sitemapLocs(sitemap)).toEqual([
      "https://pii.example.test/",
      "https://pii.example.test/sanitize-pdf-for-chatgpt",
      "https://pii.example.test/redact-csv-docx-for-ai",
      "https://pii.example.test/guides/redaction-vs-pseudonymization",
      "https://pii.example.test/guides/sanitize-pdf-for-chatgpt",
      "https://pii.example.test/guides/anonymize-csv-for-claude",
      "https://pii.example.test/app",
    ]);
    expect(robots).toContain("Sitemap: https://pii.example.test/sitemap.xml");
    expect(renderSitemapXml()).toContain(`<loc>${DEFAULT_SITE_URL}/</loc>`);
    expect(renderSeoPage(homepagePage(), "https://pii.example.test")).toContain(
      '<link rel="canonical" href="https://pii.example.test/" />',
    );
  });
});

describe("high-intent comparison and guide cluster", () => {
  it("renders all 3 /guides pages with unique metadata, canonicals, one h1, FAQs, and no external assets", () => {
    const titles = new Set<string>();
    const descriptions = new Set<string>();

    for (const guidePath of GUIDE_PATHS) {
      const page = pageByPath(guidePath);
      const html = renderSeoPage(page);
      titles.add(page.title);
      descriptions.add(page.description);

      expect(html).toContain(`<title>${page.title}</title>`);
      expect(html).toContain(`<meta name="description" content="${page.description}" />`);
      expect(html).toContain(`<link rel="canonical" href="${DEFAULT_SITE_URL}${guidePath}" />`);
      expect(headingTags(html, "h1")).toEqual([page.heading]);
      expect(headingTags(html, "h2").length).toBeGreaterThan(1);
      expect(html).not.toMatch(/<h1[\s\S]*<h1/);
      expect(faqPageBlock(html)).toEqual(faqPageJsonLd(page));
      expect(extractRenderedFaqs(html)).toEqual(page.faqs);
      expect(html).toContain('class="site-header"');
      expect(html).toContain('class="site-footer"');
      expect(scriptSrcs(html)).toEqual([]);
      expect(html).not.toMatch(/<link[^>]+rel="stylesheet"[^>]+href=["']https?:\/\//i);
      expect(html).toContain('<link rel="stylesheet" href="/seo.css" />');
    }

    expect(titles.size).toBe(3);
    expect(descriptions.size).toBe(3);
  });

  it("renders the comparison guide Quick Verdict, table, Decision Guide, and 3-question FAQ", () => {
    const page = pageByPath("/guides/redaction-vs-pseudonymization");
    const html = renderSeoPage(page);

    expect(page.quickVerdict).toBeTruthy();
    expect(wordCount(page.quickVerdict ?? "")).toBeGreaterThanOrEqual(40);
    expect(wordCount(page.quickVerdict ?? "")).toBeLessThanOrEqual(60);
    expect(html).toContain("<h2>Quick Verdict</h2>");
    expect(html).toContain(page.quickVerdict ?? "");
    expect(html).toContain("<table>");
    expect(html).toContain("Side-by-side comparison");
    expect(html).toContain("Destructive redaction (e.g. CleanForAI)");
    expect(html).toContain("Pseudonymization + local rehydration");
    expect(html).toContain("<h2>Decision Guide by Workflow</h2>");
    expect(page.faqs).toHaveLength(3);
    expect(extractRenderedFaqs(html)).toHaveLength(3);
    expect(html).toContain('href="/app?sample=prompt"');
    expect(html).toContain("Try Sample Prompt");
    expect(html).toContain('href="/"');
  });

  it("renders answer-first PDF and CSV guides with sample CTAs and 40-60 word summaries", () => {
    const pdf = pageByPath("/guides/sanitize-pdf-for-chatgpt");
    const csv = pageByPath("/guides/anonymize-csv-for-claude");
    const pdfHtml = renderSeoPage(pdf);
    const csvHtml = renderSeoPage(csv);

    for (const page of [pdf, csv]) {
      for (const section of page.sections) {
        expect(section.summary).toBeTruthy();
        expect(wordCount(section.summary ?? "")).toBeGreaterThanOrEqual(40);
        expect(wordCount(section.summary ?? "")).toBeLessThanOrEqual(60);
        expect(renderSeoPage(page)).toContain(`<h2>${section.heading}</h2>`);
        expect(renderSeoPage(page)).toContain(`<p class="answer-first">${section.summary}</p>`);
      }
    }

    expect(pdfHtml).toContain("[TOKEN_N]");
    expect(pdfHtml).toContain("Drop the PDF");
    expect(pdfHtml).toContain('href="/app?sample=pdf"');
    expect(pdfHtml).toContain("Try Sample PDF");
    expect(pdfHtml).toContain('href="/"');
    expect(csvHtml).toContain("scrubColumns");
    expect(csvHtml).toContain("numeric");
    expect(csvHtml).toContain('href="/app?sample=csv"');
    expect(csvHtml).toContain("Try Sample CSV");
    expect(csvHtml).toContain('href="/"');
  });

  it("links every static page from the shared footer and header so no page is orphaned", () => {
    const staticPaths = [...SEO_PAGES.map((page) => page.path), "/app"];

    for (const page of SEO_PAGES) {
      const html = renderSeoPage(page);
      const footer = html.match(/<footer class="site-footer">[\s\S]*?<\/footer>/)?.[0] ?? "";
      const header = html.match(/<header class="site-header">[\s\S]*?<\/header>/)?.[0] ?? "";

      expect(footer).toBeTruthy();
      expect(header).toBeTruthy();
      for (const link of FOOTER_NAV_LINKS) {
        expect(footer).toContain(`href="${link.href}"`);
      }
      for (const guidePath of GUIDE_PATHS) {
        expect(footer).toContain(`href="${guidePath}"`);
        expect(html).toContain(`href="${guidePath}"`);
      }
      expect(header).toContain('href="/sanitize-pdf-for-chatgpt"');
      expect(header).toContain('href="/redact-csv-docx-for-ai"');
      expect(header).toContain('href="/guides/redaction-vs-pseudonymization"');
      expect(header).toContain('href="/app"');
      expect(html).toContain('href="/"');
    }

    const homepage = renderSeoPage(homepagePage());
    for (const guidePath of GUIDE_PATHS) {
      expect(homepage).toContain(`href="${guidePath}"`);
    }

    expect(staticPaths).toEqual(expect.arrayContaining([...GUIDE_PATHS, "/", "/app"]));
  });
});
