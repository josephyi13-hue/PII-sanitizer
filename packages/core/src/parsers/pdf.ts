import { getDocument } from "pdfjs-dist/legacy/build/pdf.mjs";
import type { PdfParseResult } from "../types.js";

let pdfWorkerModule: Promise<void> | undefined;

async function ensurePdfJsMainThreadHandler(): Promise<void> {
  const scope = globalThis as typeof globalThis & {
    pdfjsWorker?: { WorkerMessageHandler?: unknown };
  };
  if (scope.pdfjsWorker?.WorkerMessageHandler) {
    return;
  }

  pdfWorkerModule ??= import("pdfjs-dist/legacy/build/pdf.worker.mjs").then((workerModule) => {
    scope.pdfjsWorker = workerModule;
  });
  await pdfWorkerModule;
}

interface PdfTextItem {
  str: string;
  transform: Array<number>;
  width: number;
  height: number;
}

interface PdfTextMarkedContent {
  type: string;
}

type PdfTextContentItem = PdfTextItem | PdfTextMarkedContent;

interface PositionedText {
  str: string;
  x: number;
  y: number;
  width: number;
  height: number;
}

interface Line {
  y: number;
  height: number;
  text: string;
}

const Y_TOLERANCE = 2.5;

function isTextItem(item: PdfTextContentItem): item is PdfTextItem {
  return "str" in item;
}

function copyBuffer(buffer: ArrayBuffer): Uint8Array {
  const source = new Uint8Array(buffer);
  const copy = new Uint8Array(source.byteLength);
  copy.set(source);
  return copy;
}

function wipeTypedArray(view: Uint8Array): void {
  try {
    view.fill(0);
  } catch {
    // pdfjs may detach the temporary copy after transferring it internally.
  }
}

function collectPositionedText(items: PdfTextContentItem[]): PositionedText[] {
  const positioned: PositionedText[] = [];

  for (const item of items) {
    if (!isTextItem(item)) {
      continue;
    }
    if (item.str.length === 0) {
      continue;
    }

    const transform = item.transform;
    const x = typeof transform[4] === "number" ? transform[4] : 0;
    const y = typeof transform[5] === "number" ? transform[5] : 0;
    positioned.push({
      str: item.str,
      x,
      y,
      width: item.width,
      height: item.height || 0,
    });
  }

  return positioned;
}

function joinLineItems(items: PositionedText[]): string {
  const sorted = [...items].sort((a, b) => a.x - b.x);
  let line = "";
  let previous: PositionedText | undefined;

  for (const item of sorted) {
    if (previous) {
      const gap = item.x - (previous.x + previous.width);
      const needsSpace =
        gap > Math.max(1, previous.height * 0.15) &&
        !line.endsWith(" ") &&
        !item.str.startsWith(" ");
      if (needsSpace) {
        line += " ";
      }
    }
    line += item.str;
    previous = item;
  }

  return line.replace(/[ \t]+/g, " ").trim();
}

function groupItemsIntoLines(items: PositionedText[]): Line[] {
  if (items.length === 0) {
    return [];
  }

  const sorted = [...items].sort((a, b) => {
    if (Math.abs(b.y - a.y) > Y_TOLERANCE) {
      return b.y - a.y;
    }
    return a.x - b.x;
  });

  const clusters: PositionedText[][] = [];

  for (const item of sorted) {
    const current = clusters[clusters.length - 1];
    if (!current) {
      clusters.push([item]);
      continue;
    }

    const clusterY =
      current.reduce((sum, entry) => sum + entry.y, 0) / current.length;
    if (Math.abs(item.y - clusterY) <= Y_TOLERANCE) {
      current.push(item);
    } else {
      clusters.push([item]);
    }
  }

  return clusters
    .map((cluster) => {
      const y = cluster.reduce((sum, entry) => sum + entry.y, 0) / cluster.length;
      const height = Math.max(...cluster.map((entry) => entry.height), 1);
      return {
        y,
        height,
        text: joinLineItems(cluster),
      };
    })
    .filter((line) => line.text.length > 0);
}

function linesToMarkdown(lines: Line[]): string {
  if (lines.length === 0) {
    return "";
  }

  const parts: string[] = [];
  let previous: Line | undefined;

  for (const line of lines) {
    if (previous) {
      const gap = previous.y - line.y;
      const paragraphGap = Math.max(previous.height, line.height) * 1.7;
      parts.push(gap > paragraphGap ? "\n\n" : "\n");
    }
    parts.push(line.text);
    previous = line;
  }

  return parts.join("");
}

function countNonWhitespace(text: string): number {
  return text.replace(/\s+/g, "").length;
}

/**
 * Extract text from a PDF ArrayBuffer and convert it to Markdown-like plain text.
 * Text items are grouped by Y-coordinate into lines and paragraphs.
 * Per-page and document resources are released before the temporary byte copy is wiped.
 */
export async function parsePdfToMarkdown(buffer: ArrayBuffer): Promise<PdfParseResult> {
  await ensurePdfJsMainThreadHandler();
  const data = copyBuffer(buffer);
  const loadingTask = getDocument({
    data,
    verbosity: 0,
    isEvalSupported: false,
    useSystemFonts: true,
    disableFontFace: true,
    useWorkerFetch: false,
  });

  let pdf: Awaited<typeof loadingTask.promise> | undefined;

  try {
    pdf = await loadingTask.promise;
    const pageCount = pdf.numPages;
    const pageMarkdown: string[] = [];
    let nonWhitespaceCount = 0;

    for (let pageNumber = 1; pageNumber <= pageCount; pageNumber += 1) {
      const page = await pdf.getPage(pageNumber);
      try {
        const textContent = await page.getTextContent();
        const lines = groupItemsIntoLines(collectPositionedText(textContent.items));
        const markdown = linesToMarkdown(lines);
        nonWhitespaceCount += countNonWhitespace(markdown);
        if (markdown.length > 0) {
          pageMarkdown.push(markdown);
        }
      } finally {
        page.cleanup();
      }
    }

    if (nonWhitespaceCount === 0) {
      return {
        markdown: "",
        pageCount,
        isScannedWarning: true,
      };
    }

    return {
      markdown: pageMarkdown.join("\n\n"),
      pageCount,
      isScannedWarning: false,
    };
  } finally {
    try {
      if (pdf) {
        await pdf.destroy();
      }
    } finally {
      try {
        await loadingTask.destroy();
      } finally {
        wipeTypedArray(data);
      }
    }
  }
}
