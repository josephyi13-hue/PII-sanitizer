import type { SessionOptions, WorkerRequest } from "../worker/protocol.js";

export const SAMPLE_IDS = ["pdf", "csv", "prompt"] as const;

export type SampleId = (typeof SAMPLE_IDS)[number];

export interface PdfSample {
  id: "pdf";
  label: "Try Sample PDF";
  kind: "pdf";
  fileName: string;
  customDenyList: string[];
  getBuffer: () => ArrayBuffer;
}

export interface CsvSample {
  id: "csv";
  label: "Try Sample CSV";
  kind: "csv";
  fileName: string;
  customDenyList: string[];
  text: string;
  getBuffer: () => ArrayBuffer;
}

export interface PromptSample {
  id: "prompt";
  label: "Try Sample Prompt";
  kind: "prompt";
  customDenyList: string[];
  text: string;
}

export type WorkspaceSample = PdfSample | CsvSample | PromptSample;

interface PdfTextPlacement {
  text: string;
  x: number;
  y: number;
  fontSize?: number;
}

const SAMPLE_PDF_LINES = [
  "SYNTHETIC CLINICAL NOTE",
  "Visit date: 2026-03-14",
  "Attending: Dr. Jane Doe",
  "Patient: Jane Doe",
  "Email: jane@acme.com",
  "Phone: 555-010-2299",
  "SSN: 999-00-1111",
  "Dr. Jane Doe will email jane@acme.com after the visit.",
  "Jane Doe confirmed the appointment by phone at 555-010-2299.",
] as const;

export const SAMPLE_CSV_TEXT = [
  "Name,Email,Phone,SSN,Department,Amount",
  "Jane Doe,jane@acme.com,555-010-2299,999-00-1111,Cardiology,1250.00",
  "John Smith,john@acme.com,555-010-7744,999-00-2222,Oncology,980.50",
  "Amina Cole,amina@acme.com,555-010-3388,999-00-3333,Radiology,1425",
].join("\n");

export const SAMPLE_PROMPT_TEXT = [
  "Draft for the Chartwell intake follow-up.",
  "",
  "Please email Jane Doe at jane@acme.com or call 555-010-2299.",
  "Her SSN on file is 999-00-1111. The visit is scheduled for 2026-03-14.",
  "Dr. Jane Doe asked Jane Doe to confirm the appointment.",
].join("\n");

const SAMPLE_NAME_DENY_LIST = ["Dr. Jane Doe", "Jane Doe"] as const;

const SAMPLE_CSV_DENY_LIST = ["Jane Doe", "John Smith", "Amina Cole"] as const;

const SAMPLE_PROMPT_DENY_LIST = ["Dr. Jane Doe", "Jane Doe", "Chartwell"] as const;

let cachedPdfBytes: Uint8Array | undefined;

function encodeUtf8(text: string): Uint8Array {
  return new TextEncoder().encode(text);
}

function copyBytes(bytes: Uint8Array): ArrayBuffer {
  const copy = new Uint8Array(bytes.byteLength);
  copy.set(bytes);
  return copy.buffer;
}

function escapePdfText(text: string): string {
  return text.replace(/\\/g, "\\\\").replace(/\(/g, "\\(").replace(/\)/g, "\\)");
}

function buildPageContent(placements: PdfTextPlacement[]): string {
  return placements
    .map((placement) => {
      const fontSize = placement.fontSize ?? 12;
      return `BT /F1 ${fontSize} Tf ${placement.x} ${placement.y} Td (${escapePdfText(placement.text)}) Tj ET`;
    })
    .join("\n");
}

function buildMinimalPdf(placements: PdfTextPlacement[]): Uint8Array {
  const content = buildPageContent(placements);
  const objects = [
    "1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj\n",
    "2 0 obj\n<< /Type /Pages /Kids [3 0 R] /Count 1 >>\nendobj\n",
    "3 0 obj\n<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Contents 4 0 R /Resources << /Font << /F1 5 0 R >> >> >>\nendobj\n",
    `4 0 obj\n<< /Length ${content.length} >>\nstream\n${content}\nendstream\nendobj\n`,
    "5 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>\nendobj\n",
  ];

  let pdf = "%PDF-1.4\n";
  const offsets = [0];
  for (const object of objects) {
    offsets.push(pdf.length);
    pdf += object;
  }

  const xrefOffset = pdf.length;
  pdf += `xref\n0 ${objects.length + 1}\n`;
  pdf += "0000000000 65535 f \n";
  for (let index = 1; index <= objects.length; index += 1) {
    pdf += `${String(offsets[index] ?? 0).padStart(10, "0")} 00000 n \n`;
  }
  pdf += `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xrefOffset}\n%%EOF\n`;

  return encodeUtf8(pdf);
}

function samplePdfPlacements(): PdfTextPlacement[] {
  return SAMPLE_PDF_LINES.map((text, index) => ({
    text,
    x: 72,
    y: 720 - index * 18,
    fontSize: index === 0 ? 16 : 12,
  }));
}

export function getSamplePdfBytes(): Uint8Array {
  cachedPdfBytes ??= buildMinimalPdf(samplePdfPlacements());
  return cachedPdfBytes;
}

export function getSamplePdfBuffer(): ArrayBuffer {
  return copyBytes(getSamplePdfBytes());
}

export function getSampleCsvBuffer(): ArrayBuffer {
  return copyBytes(encodeUtf8(SAMPLE_CSV_TEXT));
}

export const WORKSPACE_SAMPLES: readonly WorkspaceSample[] = [
  {
    id: "pdf",
    label: "Try Sample PDF",
    kind: "pdf",
    fileName: "sample-clinical-note.pdf",
    customDenyList: [...SAMPLE_NAME_DENY_LIST],
    getBuffer: getSamplePdfBuffer,
  },
  {
    id: "csv",
    label: "Try Sample CSV",
    kind: "csv",
    fileName: "sample-roster.csv",
    customDenyList: [...SAMPLE_CSV_DENY_LIST],
    text: SAMPLE_CSV_TEXT,
    getBuffer: getSampleCsvBuffer,
  },
  {
    id: "prompt",
    label: "Try Sample Prompt",
    kind: "prompt",
    customDenyList: [...SAMPLE_PROMPT_DENY_LIST],
    text: SAMPLE_PROMPT_TEXT,
  },
];

export function isSampleId(value: string | null | undefined): value is SampleId {
  return value === "pdf" || value === "csv" || value === "prompt";
}

export function parseSampleQuery(search: string): SampleId | null {
  try {
    const query = search.startsWith("?") ? search.slice(1) : search;
    const value = new URLSearchParams(query).get("sample");
    return isSampleId(value) ? value : null;
  } catch {
    return null;
  }
}

export function getSampleById(id: SampleId): WorkspaceSample {
  const sample = WORKSPACE_SAMPLES.find((entry) => entry.id === id);
  if (!sample) {
    throw new Error(`Unknown sample: ${id}`);
  }
  return sample;
}

export function sessionOptionsForSample(sample: WorkspaceSample): SessionOptions {
  return {
    disabledCategories: [],
    customDenyList: [...sample.customDenyList],
    scrubColumns: [],
  };
}

export function createSampleWorkerRequest(
  sample: WorkspaceSample,
  options: SessionOptions,
  id: string,
): WorkerRequest {
  if (sample.kind === "prompt") {
    return {
      id,
      type: "processText",
      text: sample.text,
      options,
    };
  }

  return {
    id,
    type: "processFile",
    fileName: sample.fileName,
    buffer: sample.getBuffer(),
    options,
  };
}

export interface SampleWorkerClient {
  processFile(
    fileName: string,
    buffer: ArrayBuffer,
    options: SessionOptions,
  ): Promise<unknown>;
  processText(
    text: string,
    options: SessionOptions,
    fileName?: string,
  ): Promise<unknown>;
}

export async function processSampleWithClient<T>(
  client: SampleWorkerClient,
  sample: WorkspaceSample,
  options: SessionOptions,
): Promise<T> {
  if (sample.kind === "prompt") {
    return (await client.processText(sample.text, options)) as T;
  }

  const buffer = sample.getBuffer();
  try {
    return (await client.processFile(sample.fileName, buffer, options)) as T;
  } finally {
    new Uint8Array(buffer).fill(0);
  }
}
