import { describe, expect, it } from "vitest";
import { parseDocxToMarkdown } from "../../src/parsers/docx.js";
import { buildSyntheticDocx } from "../helpers/docx.js";

describe("parseDocxToMarkdown", () => {
  it("converts a synthetic DOCX document to Markdown", async () => {
    const buffer = buildSyntheticDocx([
      "Quarterly summary",
      "Contact owner at owner@example.com",
    ]);

    const result = await parseDocxToMarkdown(buffer);

    expect(result.markdown).toContain("Quarterly summary");
    expect(result.markdown).toContain("Contact owner at owner@example.com");
  });

  it("preserves paragraph breaks from the DOCX body", async () => {
    const buffer = buildSyntheticDocx(["First paragraph", "Second paragraph"]);
    const result = await parseDocxToMarkdown(buffer);

    expect(result.markdown).toMatch(/First paragraph\s+Second paragraph/);
  });
});
