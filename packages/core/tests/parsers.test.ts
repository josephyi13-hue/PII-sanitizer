import { describe, expect, it } from "vitest";
import { parseCsvToMarkdown } from "../src/parsers/csv.js";
import { parseDocxToMarkdown } from "../src/parsers/docx.js";
import { parsePdfToMarkdown } from "../src/parsers/pdf.js";
import { buildStructuredDocx } from "./helpers/docx.js";
import { buildSyntheticPdf } from "./helpers/pdf.js";

const CANARY_EMAIL = "jane.canary@example.com";
const CANARY_SSN = "999-00-1111";
const CANARY_PHONE = "415-555-0199";

describe("Milestone 1 parsers", () => {
  it("extracts a synthetic 2-page PDF with headings and canary PII", async () => {
    const buffer = buildSyntheticPdf([
      [
        { text: "CONFIDENTIAL REPORT", x: 72, y: 740, fontSize: 18 },
        { text: `Contact ${CANARY_EMAIL}`, x: 72, y: 700 },
        { text: `SSN ${CANARY_SSN}`, x: 72, y: 680 },
      ],
      [
        { text: "APPENDIX", x: 72, y: 740, fontSize: 18 },
        { text: `Phone ${CANARY_PHONE}`, x: 72, y: 700 },
      ],
    ]);

    const result = await parsePdfToMarkdown(buffer);

    expect(result.markdown.length).toBeGreaterThan(0);
    expect(result.pageCount).toBe(2);
    expect(result.isScannedWarning).toBe(false);
    expect(result.markdown).toContain("CONFIDENTIAL REPORT");
    expect(result.markdown).toContain("APPENDIX");
    expect(result.markdown).toContain(CANARY_EMAIL);
    expect(result.markdown).toContain(CANARY_SSN);
    expect(result.markdown).toContain(CANARY_PHONE);
  });

  it("returns a scanned warning for a blank/image-only PDF without throwing", async () => {
    const buffer = buildSyntheticPdf([[]]);

    await expect(parsePdfToMarkdown(buffer)).resolves.toEqual({
      markdown: "",
      pageCount: 1,
      isScannedWarning: true,
    });
  });

  it("converts a synthetic DOCX with H1, bullet list, and bold text to Markdown", async () => {
    const buffer = buildStructuredDocx({
      heading: "Heading",
      bullet: "item",
      bold: "bold",
    });

    const result = await parseDocxToMarkdown(buffer);

    expect(result.markdown).toContain("# Heading");
    expect(result.markdown).toMatch(/^- item$/m);
    expect(result.markdown).toContain("**bold**");
    expect(result.markdown).not.toMatch(/<\/?[a-zA-Z][^>]*>/);
  });

  it("formats a 3-row CSV as a Markdown pipe table", () => {
    const csv = [
      "Name,Email,Amount",
      "Ada Lovelace,ada@example.com,10",
      "Alan Turing,alan@example.com,20",
      "Grace Hopper,grace@example.com,30",
    ].join("\n");

    const result = parseCsvToMarkdown(csv);

    expect(result.rowCount).toBe(3);
    expect(result.markdown).toContain("| Name | Email | Amount |");
    expect(result.markdown).toMatch(/^\| --- \| --- \| --- \|$/m);
    expect(result.markdown).toContain("| Ada Lovelace | ada@example.com | 10 |");
    expect(result.markdown).toContain("| Alan Turing | alan@example.com | 20 |");
    expect(result.markdown).toContain("| Grace Hopper | grace@example.com | 30 |");
  });

  it("masks scrubColumns values while leaving other columns intact", () => {
    const csv = [
      "Name,Email,Amount",
      "Ada Lovelace,ada@example.com,10",
      "Alan Turing,alan@example.com,20",
      "Grace Hopper,grace@example.com,30",
    ].join("\n");

    const result = parseCsvToMarkdown(csv, { scrubColumns: ["Name"] });

    expect(result.rowCount).toBe(3);
    expect(result.markdown).toContain("| Name | Email | Amount |");
    expect(result.markdown).not.toContain("Ada Lovelace");
    expect(result.markdown).not.toContain("Alan Turing");
    expect(result.markdown).not.toContain("Grace Hopper");
    expect(result.markdown).toContain("| 10 |");
    expect(result.markdown).toContain("| 20 |");
    expect(result.markdown).toContain("| 30 |");
    expect(result.markdown).toContain("ada@example.com");
  });
});
