import { describe, expect, it } from "vitest";
import { parsePdfToMarkdown } from "../../src/parsers/pdf.js";
import { buildSyntheticPdf } from "../helpers/pdf.js";

describe("parsePdfToMarkdown", () => {
  it("extracts text from a synthetic PDF and groups items by Y-coordinate", async () => {
    const buffer = buildSyntheticPdf([
      [
        { text: "Hello", x: 72, y: 720 },
        { text: "World", x: 120, y: 720 },
        { text: "Second line", x: 72, y: 700 },
        { text: "New paragraph", x: 72, y: 660 },
      ],
    ]);

    const result = await parsePdfToMarkdown(buffer);

    expect(result.pageCount).toBe(1);
    expect(result.isScannedWarning).toBe(false);
    expect(result.markdown).toContain("Hello World");
    expect(result.markdown).toContain("Second line");
    expect(result.markdown).toContain("New paragraph");
    expect(result.markdown.indexOf("Hello World")).toBeLessThan(
      result.markdown.indexOf("Second line"),
    );
    expect(result.markdown.indexOf("Second line")).toBeLessThan(
      result.markdown.indexOf("New paragraph"),
    );
  });

  it("extracts text across multiple pages", async () => {
    const buffer = buildSyntheticPdf([
      [{ text: "Page one content", x: 72, y: 720 }],
      [{ text: "Page two content", x: 72, y: 720 }],
    ]);

    const result = await parsePdfToMarkdown(buffer);

    expect(result.pageCount).toBe(2);
    expect(result.isScannedWarning).toBe(false);
    expect(result.markdown).toContain("Page one content");
    expect(result.markdown).toContain("Page two content");
  });

  it("returns a scanned warning when a PDF has no extractable text", async () => {
    const buffer = buildSyntheticPdf([[]]);
    const result = await parsePdfToMarkdown(buffer);

    expect(result.pageCount).toBe(1);
    expect(result.isScannedWarning).toBe(true);
    expect(result.markdown).toBe("");
  });

  it("returns a scanned warning when extracted text is only whitespace", async () => {
    const buffer = buildSyntheticPdf([[{ text: "   ", x: 72, y: 720 }]]);
    const result = await parsePdfToMarkdown(buffer);

    expect(result.isScannedWarning).toBe(true);
    expect(result.markdown).toBe("");
  });
});
