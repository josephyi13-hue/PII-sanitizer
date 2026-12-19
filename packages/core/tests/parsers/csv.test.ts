import { describe, expect, it } from "vitest";
import { parseCsvToMarkdown } from "../../src/parsers/csv.js";

const SAMPLE_CSV = `name,email,ssn
Ada Lovelace,ada@example.com,123-45-6789
Alan Turing,alan@example.com,987-65-4321
`;

describe("parseCsvToMarkdown", () => {
  it("formats CSV rows as a Markdown pipe table", () => {
    const result = parseCsvToMarkdown(SAMPLE_CSV);

    expect(result.rowCount).toBe(2);
    expect(result.markdown).toBe(
      [
        "| name | email | ssn |",
        "| --- | --- | --- |",
        "| Ada Lovelace | ada@example.com | 123-45-6789 |",
        "| Alan Turing | alan@example.com | 987-65-4321 |",
      ].join("\n"),
    );
  });

  it("skips empty lines while parsing", () => {
    const result = parseCsvToMarkdown("name,email\nAda,ada@example.com\n\n\nAlan,alan@example.com\n");
    expect(result.rowCount).toBe(2);
  });

  it("replaces every cell in scrubColumns", () => {
    const result = parseCsvToMarkdown(SAMPLE_CSV, {
      scrubColumns: ["email", "ssn"],
    });

    expect(result.rowCount).toBe(2);
    expect(result.markdown).toBe(
      [
        "| name | email | ssn |",
        "| --- | --- | --- |",
        "| Ada Lovelace | [REDACTED] | [REDACTED] |",
        "| Alan Turing | [REDACTED] | [REDACTED] |",
      ].join("\n"),
    );
    expect(result.markdown).not.toContain("ada@example.com");
    expect(result.markdown).not.toContain("123-45-6789");
  });

  it("escapes pipe characters inside cells", () => {
    const result = parseCsvToMarkdown('name,note\nAda,"likes | pipes"\n');
    expect(result.markdown).toContain("likes \\| pipes");
  });
});
