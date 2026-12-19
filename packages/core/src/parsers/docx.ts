import mammoth from "mammoth";
import TurndownService from "turndown";
import type { DocxParseResult } from "../types.js";

function toMammothInput(buffer: ArrayBuffer): { arrayBuffer: ArrayBuffer } | { buffer: Uint8Array } {
  // mammoth's Node build reads `buffer`; the browser build reads `arrayBuffer`.
  if (typeof process !== "undefined" && process.versions?.node) {
    return { buffer: new Uint8Array(buffer) };
  }
  return { arrayBuffer: buffer };
}

/**
 * Convert a DOCX ArrayBuffer to Markdown using mammoth (HTML) and turndown.
 */
export async function parseDocxToMarkdown(buffer: ArrayBuffer): Promise<DocxParseResult> {
  const result = await mammoth.convertToHtml(toMammothInput(buffer));
  const turndown = new TurndownService({
    headingStyle: "atx",
    codeBlockStyle: "fenced",
    bulletListMarker: "-",
  });
  const markdown = turndown.turndown(result.value).trim();
  return { markdown };
}
