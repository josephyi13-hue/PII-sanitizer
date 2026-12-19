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

interface ListNode {
  nodeName?: string;
  parentNode?: ListNode | null;
  children?: ArrayLike<ListNode>;
  getAttribute?: (name: string) => string | null;
}

function listItemPrefix(node: ListNode): string {
  const parent = node.parentNode;
  if (!parent || parent.nodeName !== "OL") {
    return "- ";
  }

  const start = Number(parent.getAttribute?.("start") ?? "1");
  const children = parent.children ? Array.from(parent.children) : [];
  const index = children.indexOf(node);
  return `${start + Math.max(index, 0)}. `;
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
  turndown.addRule("markdownListItem", {
    filter: "li",
    replacement: (content, node) => {
      const normalized = content.replace(/^\n+|\n+$/g, "").replace(/\n/gm, "\n  ");
      return `${listItemPrefix(node)}${normalized}\n`;
    },
  });
  const markdown = turndown.turndown(result.value).trim();
  return { markdown };
}
