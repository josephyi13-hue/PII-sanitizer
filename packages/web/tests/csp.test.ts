import { readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import {
  APP_CSP_HEADER,
  APP_CSP_META,
  injectAppMetaCsp,
  metaCspHasFrameAncestorsWarning,
  policyIncludesDirective,
  REQUIRED_APP_CSP_DIRECTIVES,
} from "../src/lib/csp.js";

const repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../../..");
const webRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");

function read(relativePath: string): string {
  return readFileSync(path.join(repoRoot, relativePath), "utf8");
}

describe("zero-egress CSP", () => {
  it("keeps the required directives in the shared /app policy", () => {
    for (const directive of REQUIRED_APP_CSP_DIRECTIVES) {
      expect(policyIncludesDirective(APP_CSP_META, directive)).toBe(true);
      expect(policyIncludesDirective(APP_CSP_HEADER, directive)).toBe(true);
    }
    expect(APP_CSP_HEADER).toContain("frame-ancestors 'none'");
    expect(APP_CSP_META).not.toContain("frame-ancestors");
  });

  it("publishes the same strict policy in vercel.json and public/_headers", () => {
    const vercel = read("vercel.json");
    const headers = read("packages/web/public/_headers");

    for (const source of [vercel, headers]) {
      expect(source).toContain("connect-src 'none'");
      expect(source).toContain("default-src 'self'");
      expect(source).toContain("script-src 'self'");
      expect(source).toContain("worker-src 'self' blob:");
      expect(source).toContain("img-src 'self' data: blob:");
      expect(source).toContain("object-src 'none'");
      expect(source).toContain("base-uri 'none'");
      expect(source).toContain("form-action 'none'");
      expect(source).toContain("frame-ancestors 'none'");
    }
  });

  it("injects a warning-free meta CSP into /app HTML", () => {
    const sourceHtml = readFileSync(path.join(webRoot, "app", "index.html"), "utf8");
    const html = injectAppMetaCsp(sourceHtml);

    expect(html).toContain('http-equiv="Content-Security-Policy"');
    expect(html).toContain("connect-src 'none'");
    expect(html).toContain(APP_CSP_META);
    expect(metaCspHasFrameAncestorsWarning(html)).toBe(false);
    expect(html).not.toMatch(/frame-ancestors/);
  });
});
