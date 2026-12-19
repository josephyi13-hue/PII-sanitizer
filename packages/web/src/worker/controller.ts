import {
  parseCsvToMarkdown,
  parseDocxToMarkdown,
  parsePdfToMarkdown,
  rehydrateText,
  sanitizeText,
  type EntityCategory,
} from "@pii-sanitizer/core";
import { decodeUtf8, sourceKindFromFileName } from "../lib/files.js";
import type {
  SanitizedPayload,
  SessionOptions,
  SourceKind,
  WorkerRequest,
  WorkerResponse,
} from "./protocol.js";
import { wipeBytes, wipeVault } from "./wipe.js";

interface SessionState {
  sourceKind: SourceKind | null;
  fileName: string | null;
  markdown: string;
  csvText: string;
  csvHeaders: string[];
  rowCount: number | null;
  pageCount: number | null;
  isScannedWarning: boolean;
  vault: Record<string, string>;
  sanitized: string;
  counts: Record<string, number>;
}

function emptyCounts(): Record<string, number> {
  return {
    EMAIL: 0,
    SSN: 0,
    PHONE: 0,
    CREDIT_CARD: 0,
    IP_ADDRESS: 0,
    DATE: 0,
    CUSTOM: 0,
  };
}

function createEmptySession(): SessionState {
  return {
    sourceKind: null,
    fileName: null,
    markdown: "",
    csvText: "",
    csvHeaders: [],
    rowCount: null,
    pageCount: null,
    isScannedWarning: false,
    vault: {},
    sanitized: "",
    counts: emptyCounts(),
  };
}

function cloneOptions(options: SessionOptions): SessionOptions {
  return {
    disabledCategories: [...options.disabledCategories],
    customDenyList: [...options.customDenyList],
    scrubColumns: [...options.scrubColumns],
  };
}

function toSanitizeOptions(options: SessionOptions): {
  disabledCategories: EntityCategory[];
  customDenyList: string[];
} {
  return {
    disabledCategories: [...options.disabledCategories],
    customDenyList: options.customDenyList
      .map((entry) => entry.trim())
      .filter((entry) => entry.length > 0),
  };
}

export interface SessionInspection {
  hasSource: boolean;
  sourceKind: SourceKind | null;
  vaultSize: number;
  sanitizedLength: number;
  markdownLength: number;
  csvTextLength: number;
}

export class SanitizerController {
  private session: SessionState = createEmptySession();
  private lastWipedBuffer: ArrayBuffer | undefined;

  inspectSession(): SessionInspection {
    return {
      hasSource: this.session.sourceKind !== null,
      sourceKind: this.session.sourceKind,
      vaultSize: Object.keys(this.session.vault).length,
      sanitizedLength: this.session.sanitized.length,
      markdownLength: this.session.markdown.length,
      csvTextLength: this.session.csvText.length,
    };
  }

  lastBufferWasWiped(): boolean {
    if (!this.lastWipedBuffer) {
      return false;
    }
    return new Uint8Array(this.lastWipedBuffer).every((value) => value === 0);
  }

  async handle(request: WorkerRequest): Promise<WorkerResponse> {
    try {
      switch (request.type) {
        case "processFile":
          return await this.processFile(request);
        case "processText":
          return this.processText(request);
        case "resanitize":
          return this.resanitize(request.id, request.options);
        case "rehydrate":
          return this.rehydrate(request);
        case "clear":
          this.clearSession();
          return { id: request.id, type: "cleared" };
        default: {
          const exhaustive: never = request;
          return {
            id: "unknown",
            type: "error",
            message: `Unsupported worker request: ${String(exhaustive)}`,
          };
        }
      }
    } catch (error) {
      const message = error instanceof Error ? error.message : "Worker processing failed.";
      return { id: request.id, type: "error", message };
    }
  }

  private async processFile(
    request: Extract<WorkerRequest, { type: "processFile" }>,
  ): Promise<WorkerResponse> {
    const kind = sourceKindFromFileName(request.fileName);
    if (!kind) {
      wipeBytes(request.buffer);
      this.lastWipedBuffer = request.buffer;
      return {
        id: request.id,
        type: "error",
        message: `Unsupported file type: ${request.fileName}`,
      };
    }

    try {
      if (kind === "pdf") {
        const parsed = await parsePdfToMarkdown(request.buffer);
        this.replaceSource({
          sourceKind: "pdf",
          fileName: request.fileName,
          markdown: parsed.markdown,
          csvText: "",
          csvHeaders: [],
          rowCount: null,
          pageCount: parsed.pageCount,
          isScannedWarning: parsed.isScannedWarning,
        });
      } else if (kind === "docx") {
        const parsed = await parseDocxToMarkdown(request.buffer);
        this.replaceSource({
          sourceKind: "docx",
          fileName: request.fileName,
          markdown: parsed.markdown,
          csvText: "",
          csvHeaders: [],
          rowCount: null,
          pageCount: null,
          isScannedWarning: false,
        });
      } else if (kind === "csv") {
        const csvText = decodeUtf8(request.buffer);
        this.applyCsv(request.fileName, csvText, request.options.scrubColumns);
      } else {
        const text = decodeUtf8(request.buffer);
        this.replaceSource({
          sourceKind: "text",
          fileName: request.fileName,
          markdown: text,
          csvText: "",
          csvHeaders: [],
          rowCount: null,
          pageCount: null,
          isScannedWarning: false,
        });
      }

      return this.resanitize(request.id, request.options);
    } finally {
      wipeBytes(request.buffer);
      this.lastWipedBuffer = request.buffer;
    }
  }

  private processText(
    request: Extract<WorkerRequest, { type: "processText" }>,
  ): WorkerResponse {
    const fileName = request.fileName ?? "pasted-text";
    const kind = request.fileName ? sourceKindFromFileName(request.fileName) : "text";

    if (kind === "csv") {
      this.applyCsv(fileName, request.text, request.options.scrubColumns);
    } else {
      this.replaceSource({
        sourceKind: "text",
        fileName,
        markdown: request.text,
        csvText: "",
        csvHeaders: [],
        rowCount: null,
        pageCount: null,
        isScannedWarning: false,
      });
    }

    return this.resanitize(request.id, request.options);
  }

  private resanitize(id: string, options: SessionOptions): WorkerResponse {
    if (!this.session.sourceKind) {
      return {
        id,
        type: "error",
        message: "No document is loaded in this session.",
      };
    }

    const nextOptions = cloneOptions(options);
    if (this.session.sourceKind === "csv") {
      this.applyCsv(
        this.session.fileName ?? "spreadsheet.csv",
        this.session.csvText,
        nextOptions.scrubColumns,
      );
    }

    wipeVault(this.session.vault);
    const result = sanitizeText(this.session.markdown, toSanitizeOptions(nextOptions));
    this.session.vault = result.vault;
    this.session.sanitized = result.sanitized;
    this.session.counts = { ...emptyCounts(), ...result.counts };

    return {
      id,
      type: "result",
      payload: this.toPayload(),
    };
  }

  private rehydrate(
    request: Extract<WorkerRequest, { type: "rehydrate" }>,
  ): WorkerResponse {
    if (Object.keys(this.session.vault).length === 0) {
      return {
        id: request.id,
        type: "error",
        message: "The in-memory vault is empty. Sanitize a document first.",
      };
    }

    return {
      id: request.id,
      type: "rehydrated",
      text: rehydrateText(request.llmOutput, this.session.vault, {
        fuzzyMatch: request.fuzzyMatch,
      }),
    };
  }

  private applyCsv(fileName: string, csvText: string, scrubColumns: string[]): void {
    const parsed = parseCsvToMarkdown(csvText, { scrubColumns });
    this.replaceSource({
      sourceKind: "csv",
      fileName,
      markdown: parsed.markdown,
      csvText,
      csvHeaders: parsed.headers,
      rowCount: parsed.rowCount,
      pageCount: null,
      isScannedWarning: false,
    });
  }

  private replaceSource(
    next: Pick<
      SessionState,
      | "sourceKind"
      | "fileName"
      | "markdown"
      | "csvText"
      | "csvHeaders"
      | "rowCount"
      | "pageCount"
      | "isScannedWarning"
    >,
  ): void {
    wipeVault(this.session.vault);
    this.session = {
      ...createEmptySession(),
      ...next,
    };
  }

  private clearSession(): void {
    wipeVault(this.session.vault);
    this.session.markdown = "";
    this.session.csvText = "";
    this.session.sanitized = "";
    this.session.csvHeaders = [];
    this.session = createEmptySession();
    if (this.lastWipedBuffer) {
      wipeBytes(this.lastWipedBuffer);
    }
    this.lastWipedBuffer = undefined;
  }

  private toPayload(): SanitizedPayload {
    return {
      sourceKind: this.session.sourceKind ?? "text",
      fileName: this.session.fileName,
      sanitized: this.session.sanitized,
      counts: { ...this.session.counts },
      vaultSize: Object.keys(this.session.vault).length,
      isScannedWarning: this.session.isScannedWarning,
      pageCount: this.session.pageCount,
      csvHeaders: [...this.session.csvHeaders],
      rowCount: this.session.rowCount,
    };
  }
}

export function createSanitizerController(): SanitizerController {
  return new SanitizerController();
}

export async function handleWorkerMessage(
  controller: SanitizerController,
  request: WorkerRequest,
  post: (response: WorkerResponse) => void,
): Promise<void> {
  const response = await controller.handle(request);
  post(response);
}
