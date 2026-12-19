import type { SourceKind } from "../worker/protocol.js";

const EXTENSION_KIND: Record<string, SourceKind> = {
  pdf: "pdf",
  docx: "docx",
  csv: "csv",
  txt: "text",
  md: "text",
  markdown: "text",
};

export const ACCEPTED_FILE_TYPES =
  ".pdf,.docx,.csv,.txt,.md,application/pdf,text/plain,text/markdown,text/csv,application/vnd.openxmlformats-officedocument.wordprocessingml.document";

export function extensionOf(fileName: string): string {
  const parts = fileName.toLowerCase().split(".");
  return parts.length > 1 ? (parts[parts.length - 1] ?? "") : "";
}

export function sourceKindFromFileName(fileName: string): SourceKind | undefined {
  return EXTENSION_KIND[extensionOf(fileName)];
}

export function decodeUtf8(buffer: ArrayBuffer): string {
  return new TextDecoder("utf-8", { fatal: false }).decode(buffer);
}
