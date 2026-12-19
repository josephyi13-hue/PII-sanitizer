import { readdirSync, readFileSync, statSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";

const webRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const fetchAllowlist = new Set([path.join(webRoot, "src", "lib", "zeroEgress.ts")]);

function walk(dir: string): string[] {
  const files: string[] = [];
  for (const name of readdirSync(dir)) {
    const fullPath = path.join(dir, name);
    if (statSync(fullPath).isDirectory()) {
      files.push(...walk(fullPath));
    } else {
      files.push(fullPath);
    }
  }
  return files;
}

describe("zero-persistence and zero-network discipline", () => {
  it("never writes session data to browser storage APIs or issues network requests", () => {
    const files = [
      ...walk(path.join(webRoot, "src")),
      path.join(webRoot, "app", "index.html"),
    ];

    for (const file of files) {
      const contents = readFileSync(file, "utf8")
        .replaceAll("https://schema.org", "schema.org")
        .replaceAll("http://www.sitemaps.org/schemas/sitemap/0.9", "sitemap-schema")
        .replaceAll("https://pii-sanitizer-one.vercel.app", "pii-sanitizer-one.vercel.app");
      expect(contents, file).not.toMatch(/\blocalStorage\b/);
      expect(contents, file).not.toMatch(/\bsessionStorage\b/);
      expect(contents, file).not.toMatch(/\bindexedDB\b/);
      if (!fetchAllowlist.has(file)) {
        expect(contents, file).not.toMatch(/\bfetch\s*\(/);
      }
      expect(contents, file).not.toMatch(/\bXMLHttpRequest\b/);
      expect(contents, file).not.toMatch(/https?:\/\//);
    }
  });
});
