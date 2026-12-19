import { readdirSync, readFileSync, statSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";

const webRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");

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
      path.join(webRoot, "index.html"),
    ];

    for (const file of files) {
      const contents = readFileSync(file, "utf8");
      expect(contents, file).not.toMatch(/\blocalStorage\b/);
      expect(contents, file).not.toMatch(/\bsessionStorage\b/);
      expect(contents, file).not.toMatch(/\bindexedDB\b/);
      expect(contents, file).not.toMatch(/\bfetch\s*\(/);
      expect(contents, file).not.toMatch(/\bXMLHttpRequest\b/);
      expect(contents, file).not.toMatch(/https?:\/\//);
    }
  });
});
