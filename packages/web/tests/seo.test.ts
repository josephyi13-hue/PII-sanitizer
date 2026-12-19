import { describe, expect, it } from "vitest";
import { sanitizeText } from "../../core/src/sanitizer/index.js";
import { rehydrateText } from "../../core/src/rehydrator/index.js";
import {
  FOOTER_NAV_LINKS,
  GUIDE_PATHS,
  HOMEPAGE_ROUNDTRIP,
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

function homepagePage() {
  const page = SEO_PAGES.find((entry) => entry.path === "/");
  if (!page) {
    throw new Error("Homepage SEO page is missing.");
  }
  return page;
}

function pageByPath(path: string) {
  const page = SEO_PAGES.find((entry) => entry.path === path);
  if (!page) {
    throw new Error(`SEO page is missing: ${path}`);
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
  const faqSection = html.match(/<div class="faq">([\s\S]*?)<\/div>/);
  if (!faqSection?.[1]) {
    throw new Error("Rendered FAQ section is missing.");
  }

  return [...faqSection[1].matchAll(/<article>\s*<h3>([\s\S]*?)<\/h3>\s*<p>([\s\S]*?)<\/p>\s*<\/article>/g)].map(
    (match) => ({
      question: decodeHtml(match[1] ?? ""),
      answer: decodeHtml(match[2] ?? ""),
    }),
  );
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
      expect(html).not.toMatch(/<script[^>]+src=/i);
      expect(html).not.toMatch(/fonts\.googleapis\.com/);
      expect(html).not.toMatch(/<link(?![^>]*rel="canonical")[^>]+href=["']https?:\/\//i);
    }
  });

  it("renders a static Before → After → Rehydrated example on the homepage", () => {
    const html = renderSeoPage(homepagePage());
    const draft = HOMEPAGE_ROUNDTRIP.columns[0]?.lines
      .map((line) => line.map((span) => span.text).join(""))
      .join("\n");
    const sanitized = sanitizeText(draft ?? "");
    const llmReply = `I drafted a follow-up to [EMAIL_1].
Keep SSN [SSN_1] off the shared thread.
Confirm the details by calling [PHONE_1].`;
    const restored = rehydrateText(llmReply, sanitized.vault);

    expect(html).toContain("Before → After → Rehydrated");
    expect(html).toContain("Before (Raw draft)");
    expect(html).toContain("After (Sanitized Markdown)");
    expect(html).toContain("Rehydrated (Restored LLM reply)");
    expect(html).toContain('class="roundtrip-grid"');
    expect(html).toContain("jane@acme.com");
    expect(html).toContain("999-00-1111");
    expect(html).toContain("[EMAIL_1]");
    expect(html).toContain("[SSN_1]");
    expect(html).toContain('class="mark-pii"');
    expect(html).toContain('class="mark-token"');
    expect(html).toContain('class="mark-restored"');
    expect(html).not.toMatch(/<script[^>]+src=/i);

    expect(sanitized.sanitized).toContain("[EMAIL_1]");
    expect(sanitized.sanitized).toContain("[SSN_1]");
    expect(sanitized.vault["[EMAIL_1]"]).toBe("jane@acme.com");
    expect(sanitized.vault["[SSN_1]"]).toBe("999-00-1111");
    expect(restored).toContain("jane@acme.com");
    expect(restored).toContain("999-00-1111");
    expect(html).toContain("I drafted a follow-up to ");
    expect(html).toContain("Keep SSN ");

    for (const page of SEO_PAGES.filter((entry) => entry.path !== "/")) {
      expect(renderSeoPage(page)).not.toContain('class="roundtrip-grid"');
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

  it("emits valid FAQPage JSON-LD that matches the rendered homepage FAQs verbatim", () => {
    const page = homepagePage();
    const html = renderSeoPage(page);
    const blocks = extractJsonLdBlocks(html);
    const faqBlock = faqPageBlock(html);
    const renderedFaqs = extractRenderedFaqs(html);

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
    expect(sitemapLocs(sitemap)).toEqual(SITEMAP_PATHS.map((path) => absoluteUrl(path)));
    expect(sitemap).toContain(`<loc>${DEFAULT_SITE_URL}/</loc>`);
    expect(sitemap).toContain(`<loc>${DEFAULT_SITE_URL}/sanitize-pdf-for-chatgpt</loc>`);
    expect(sitemap).toContain(`<loc>${DEFAULT_SITE_URL}/redact-csv-docx-for-ai</loc>`);
    expect(sitemap).toContain(`<loc>${DEFAULT_SITE_URL}/app</loc>`);
    for (const path of GUIDE_PATHS) {
      expect(sitemap).toContain(`<loc>${DEFAULT_SITE_URL}${path}</loc>`);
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

    for (const path of GUIDE_PATHS) {
      const page = pageByPath(path);
      const html = renderSeoPage(page);
      titles.add(page.title);
      descriptions.add(page.description);

      expect(html).toContain(`<title>${page.title}</title>`);
      expect(html).toContain(`<meta name="description" content="${page.description}" />`);
      expect(html).toContain(`<link rel="canonical" href="${DEFAULT_SITE_URL}${path}" />`);
      expect(headingTags(html, "h1")).toEqual([page.heading]);
      expect(headingTags(html, "h2").length).toBeGreaterThan(1);
      expect(headingTags(html, "h3").length).toBeGreaterThan(0);
      expect(html).not.toMatch(/<h1[\s\S]*<h1/);
      expect(faqPageBlock(html)).toEqual(faqPageJsonLd(page));
      expect(extractRenderedFaqs(html)).toEqual(page.faqs);
      expect(html).not.toMatch(/<script[^>]+src=/i);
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

  it("links every static page from the shared footer and guides nav so no page is orphaned", () => {
    const staticPaths = [...SEO_PAGES.map((page) => page.path), "/app"];

    for (const page of SEO_PAGES) {
      const html = renderSeoPage(page);
      const footer = html.match(/<footer>[\s\S]*?<\/footer>/)?.[0] ?? "";
      const guidesNav = html.match(/<nav class="nav nav-guides"[\s\S]*?<\/nav>/)?.[0] ?? "";

      expect(footer).toBeTruthy();
      for (const link of FOOTER_NAV_LINKS) {
        expect(footer).toContain(`href="${link.href}"`);
      }
      for (const path of GUIDE_PATHS) {
        expect(guidesNav).toContain(`href="${path}"`);
        expect(html).toContain(`href="${path}"`);
      }
      expect(html).toContain('href="/"');
    }

    const homepage = renderSeoPage(homepagePage());
    for (const path of GUIDE_PATHS) {
      expect(homepage).toContain(`href="${path}"`);
    }

    expect(staticPaths).toEqual(expect.arrayContaining([...GUIDE_PATHS, "/", "/app"]));
  });
});
