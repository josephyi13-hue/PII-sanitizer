import Papa from "papaparse";
import type { CsvParseOptions, CsvParseResult } from "../types.js";

const SCRUBBED_CELL = "[REDACTED]";

function escapeMarkdownCell(value: string): string {
  return value.replace(/\|/g, "\\|").replace(/\r?\n/g, " ").trim();
}

function formatMarkdownTable(headers: string[], rows: string[][]): string {
  if (headers.length === 0) {
    return "";
  }

  const headerLine = `| ${headers.map(escapeMarkdownCell).join(" | ")} |`;
  const separatorLine = `| ${headers.map(() => "---").join(" | ")} |`;
  const body = rows.map((row) => {
    const cells = headers.map((_, index) => escapeMarkdownCell(row[index] ?? ""));
    return `| ${cells.join(" | ")} |`;
  });

  return [headerLine, separatorLine, ...body].join("\n");
}

/**
 * Parse CSV text into a Markdown pipe table.
 * When `scrubColumns` is provided, every cell in those columns is replaced.
 */
export function parseCsvToMarkdown(
  input: string,
  options?: CsvParseOptions,
): CsvParseResult {
  const parsed = Papa.parse<Record<string, string>>(input, {
    header: true,
    skipEmptyLines: true,
  });

  const headers = parsed.meta.fields ?? [];
  const scrubColumns = new Set(options?.scrubColumns ?? []);
  const rows = parsed.data.map((record) =>
    headers.map((header) => {
      if (scrubColumns.has(header)) {
        return SCRUBBED_CELL;
      }
      const value = record[header];
      return value == null ? "" : String(value);
    }),
  );

  return {
    markdown: formatMarkdownTable(headers, rows),
    rowCount: rows.length,
    headers,
  };
}
