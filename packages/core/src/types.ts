export type EntityCategory =
  | "EMAIL"
  | "SSN"
  | "PHONE"
  | "CREDIT_CARD"
  | "IP_ADDRESS"
  | "DATE"
  | "CUSTOM";

export const ENTITY_CATEGORIES: readonly EntityCategory[] = [
  "EMAIL",
  "SSN",
  "PHONE",
  "CREDIT_CARD",
  "IP_ADDRESS",
  "DATE",
  "CUSTOM",
] as const;

export interface SanitizeOptions {
  customDenyList?: string[];
  disabledCategories?: EntityCategory[];
}

export interface SanitizeResult {
  sanitized: string;
  vault: Record<string, string>;
  counts: Record<string, number>;
}

export interface RehydrateOptions {
  fuzzyMatch?: boolean;
}

export interface PdfParseResult {
  markdown: string;
  pageCount: number;
  isScannedWarning: boolean;
}

export interface DocxParseResult {
  markdown: string;
}

export interface CsvParseOptions {
  scrubColumns?: string[];
}

export interface CsvParseResult {
  markdown: string;
  rowCount: number;
  headers: string[];
}
