import { describe, expect, it } from "vitest";
import { SEO_PAGES } from "../src/seo/pages.js";
import {
  renderAllSeoPages,
  renderRobotsTxt,
  renderSeoPage,
  renderSitemapXml,
} from "../src/seo/render.js";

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

  it("renders robots.txt and a sitemap covering the landing pages and /app", () => {
    const robots = renderRobotsTxt();
    const sitemap = renderSitemapXml();
    const files = renderAllSeoPages().map((page) => page.filePath);

    expect(files).toEqual([
      "index.html",
      "sanitize-pdf-for-chatgpt/index.html",
      "redact-csv-docx-for-ai/index.html",
    ]);
    expect(robots).toContain("Sitemap: /sitemap.xml");
    expect(sitemap).toContain("<loc>/</loc>");
    expect(sitemap).toContain("<loc>/sanitize-pdf-for-chatgpt</loc>");
    expect(sitemap).toContain("<loc>/redact-csv-docx-for-ai</loc>");
    expect(sitemap).toContain("<loc>/app</loc>");
  });
});
