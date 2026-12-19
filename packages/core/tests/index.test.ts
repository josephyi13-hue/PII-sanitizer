import { describe, expect, it } from "vitest";
import {
  parseCsvToMarkdown,
  parseDocxToMarkdown,
  parsePdfToMarkdown,
  rehydrateText,
  sanitizeText,
} from "../src/index.js";

describe("public exports", () => {
  it("re-exports parser, sanitizer, and rehydrator functions", () => {
    expect(typeof parsePdfToMarkdown).toBe("function");
    expect(typeof parseDocxToMarkdown).toBe("function");
    expect(typeof parseCsvToMarkdown).toBe("function");
    expect(typeof sanitizeText).toBe("function");
    expect(typeof rehydrateText).toBe("function");
  });
});
