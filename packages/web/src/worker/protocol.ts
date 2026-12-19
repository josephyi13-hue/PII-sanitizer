import type { EntityCategory } from "@pii-sanitizer/core";

export type SourceKind = "pdf" | "docx" | "csv" | "text";

export interface SessionOptions {
  disabledCategories: EntityCategory[];
  customDenyList: string[];
  scrubColumns: string[];
}

export interface ProcessFileRequest {
  id: string;
  type: "processFile";
  fileName: string;
  buffer: ArrayBuffer;
  options: SessionOptions;
}

export interface ProcessTextRequest {
  id: string;
  type: "processText";
  text: string;
  fileName?: string;
  options: SessionOptions;
}

export interface ResanitizeRequest {
  id: string;
  type: "resanitize";
  options: SessionOptions;
}

export interface RehydrateRequest {
  id: string;
  type: "rehydrate";
  llmOutput: string;
  fuzzyMatch: boolean;
}

export interface ClearRequest {
  id: string;
  type: "clear";
}

export type WorkerRequest =
  | ProcessFileRequest
  | ProcessTextRequest
  | ResanitizeRequest
  | RehydrateRequest
  | ClearRequest;

export interface SanitizedPayload {
  sourceKind: SourceKind;
  fileName: string | null;
  sanitized: string;
  counts: Record<string, number>;
  vaultSize: number;
  isScannedWarning: boolean;
  pageCount: number | null;
  csvHeaders: string[];
  rowCount: number | null;
}

export interface ResultResponse {
  id: string;
  type: "result";
  payload: SanitizedPayload;
}

export interface RehydratedResponse {
  id: string;
  type: "rehydrated";
  text: string;
}

export interface ClearedResponse {
  id: string;
  type: "cleared";
}

export interface ErrorResponse {
  id: string;
  type: "error";
  message: string;
}

export type WorkerResponse =
  | ResultResponse
  | RehydratedResponse
  | ClearedResponse
  | ErrorResponse;

export const DEFAULT_SESSION_OPTIONS: SessionOptions = {
  disabledCategories: [],
  customDenyList: [],
  scrubColumns: [],
};
