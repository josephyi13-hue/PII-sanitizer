import mammoth from "mammoth";
import TurndownService from "turndown";
import type { DocxParseResult } from "../types.js";

function isNodeRuntime(): boolean {
  // Vite browser/worker bundles must take mammoth's arrayBuffer path even if a
  // process shim is present. Node Vitest keeps the Buffer/Uint8Array path.
  const hasNodeVersion =
    typeof process !== "undefined" && typeof process.versions?.node === "string";
  const inWorker =
    typeof (globalThis as { WorkerGlobalScope?: unknown }).WorkerGlobalScope !==
    "undefined";
  const inBrowserWindow = typeof (globalThis as { window?: unknown }).window !== "undefined";
  return hasNodeVersion && !inWorker && !inBrowserWindow;
}

function toMammothInput(
  buffer: ArrayBuffer,
): { arrayBuffer: ArrayBuffer } | { buffer: Buffer } {
  // mammoth's Node build reads `buffer`; the browser build reads `arrayBuffer`.
  if (isNodeRuntime()) {
    return { buffer: Buffer.from(buffer) };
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
  const input = toMammothInput(buffer);
  try {
    const result = await mammoth.convertToHtml(input);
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
  } finally {
    if ("buffer" in input) {
      input.buffer.fill(0);
    }
  }
}
