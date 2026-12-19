import { describe, expect, it } from "vitest";
import { sanitizeText } from "../../core/src/sanitizer/index.js";
import { rehydrateText } from "../../core/src/rehydrator/index.js";
import {
  HOMEPAGE_ROUNDTRIP,
  HOMEPAGE_VERIFY_ZERO_UPLOAD,
  SEO_PAGES,
  SITEMAP_PATHS,
} from "../src/seo/pages.js";
import {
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

describe("pre-rendered SEO landing pages", () => {
  it("gives each landing page unique titles, descriptions, JSON-LD, and /app CTAs", () => {
    const rendered = SEO_PAGES.map((page) => ({
      page,
      html: renderSeoPage(page),
    }));

    const titles = rendered.map((entry) => entry.page.title);
    const descriptions = rendered.map((entry) => entry.page.description);
    expect(new Set(titles).size).toBe(3);
    expect(new Set(descriptions).size).toBe(3);

    for (const { page, html } of rendered) {
      expect(html).toContain(`<title>${page.title}</title>`);
      expect(html).toContain(`<meta name="description" content="${page.description}" />`);
      expect(html).toContain(`<link rel="canonical" href="${page.canonicalPath}" />`);
      expect(html).toContain('property="og:title"');
      expect(html).toContain('property="og:description"');
      expect(html).toContain('"@type":"SoftwareApplication"');
      expect(html).toContain('"@type":"FAQPage"');
      expect(html).toContain('href="/app"');
      expect(html).not.toMatch(/<script[^>]+src=/i);
      expect(html).not.toMatch(/fonts\.googleapis\.com/);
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
    const faqBlock = blocks.find(
      (block): block is { "@type": string; mainEntity: Array<{ name: string; acceptedAnswer: { text: string } }> } =>
        typeof block === "object" &&
        block !== null &&
        "@type" in block &&
        (block as { "@type": string })["@type"] === "FAQPage",
    );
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
    ]);
    expect(robots).toContain("Sitemap: /sitemap.xml");
    expect(sitemap.startsWith('<?xml version="1.0" encoding="UTF-8"?>')).toBe(true);
    expect(sitemap).toContain('<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">');
    expect(sitemap.trimEnd().endsWith("</urlset>")).toBe(true);
    expect(sitemapLocs(sitemap)).toEqual([...SITEMAP_PATHS]);
    expect(sitemap).toContain("<loc>/</loc>");
    expect(sitemap).toContain("<loc>/sanitize-pdf-for-chatgpt</loc>");
    expect(sitemap).toContain("<loc>/redact-csv-docx-for-ai</loc>");
    expect(sitemap).toContain("<loc>/app</loc>");
  });

  it("overrides sitemap and robots base URLs from SITE_URL or VITE_SITE_URL", () => {
    expect(resolveSiteUrl({})).toBeUndefined();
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
      "https://pii.example.test/app",
    ]);
    expect(robots).toContain("Sitemap: https://pii.example.test/sitemap.xml");
    expect(renderSitemapXml()).toContain("<loc>/</loc>");
  });
});
