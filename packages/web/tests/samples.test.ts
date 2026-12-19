import { readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it, vi } from "vitest";
import {
  parseCsvToMarkdown,
  parsePdfToMarkdown,
  rehydrateText,
  sanitizeText,
} from "@pii-sanitizer/core";
import {
  createSampleWorkerRequest,
  getSampleById,
  getSamplePdfBuffer,
  parseSampleQuery,
  processSampleWithClient,
  SAMPLE_CSV_TEXT,
  SAMPLE_PROMPT_TEXT,
  sessionOptionsForSample,
  WORKSPACE_SAMPLES,
} from "../src/lib/samples.js";
import { createSanitizerController } from "../src/worker/controller.js";
import type { WorkerResponse } from "../src/worker/protocol.js";

const webRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");

function expectResult(response: WorkerResponse) {
  expect(response.type).toBe("result");
  if (response.type !== "result") {
    throw new Error("Expected a sanitized worker result.");
  }
  return response.payload;
}

describe("synthetic workspace samples", () => {
  it("exposes the three labeled zero-upload sample buttons", () => {
    expect(WORKSPACE_SAMPLES.map((sample) => [sample.id, sample.label])).toEqual([
      ["pdf", "Try Sample PDF"],
      ["csv", "Try Sample CSV"],
      ["prompt", "Try Sample Prompt"],
    ]);
  });

  it("parses the sample PDF with extractable text and deterministic tokens", async () => {
    const parsed = await parsePdfToMarkdown(getSamplePdfBuffer());
    expect(parsed.isScannedWarning).toBe(false);
    expect(parsed.markdown).toContain("Dr. Jane Doe");
    expect(parsed.markdown).toContain("Jane Doe");
    expect(parsed.markdown).toContain("jane@acme.com");
    expect(parsed.markdown).toContain("999-00-1111");
    expect(parsed.markdown).toContain("555-010-2299");
    expect(parsed.markdown).toContain("2026-03-14");

    const sample = getSampleById("pdf");
    const sanitized = sanitizeText(parsed.markdown, {
      customDenyList: sample.customDenyList,
    });

    expect(sanitized.sanitized).toContain("[EMAIL_1]");
    expect(sanitized.sanitized).toContain("[SSN_1]");
    expect(sanitized.sanitized).toContain("[PHONE_1]");
    expect(sanitized.sanitized).toContain("[DATE_1]");
    expect(sanitized.sanitized).toContain("[CUSTOM_1]");
    expect(sanitized.sanitized).not.toContain("jane@acme.com");
    expect(sanitized.sanitized).not.toContain("999-00-1111");
    expect(sanitized.sanitized).not.toContain("555-010-2299");
    expect(sanitized.sanitized).not.toContain("Jane Doe");
    expect(sanitized.vault["[EMAIL_1]"]).toBe("jane@acme.com");
    expect(sanitized.vault["[SSN_1]"]).toBe("999-00-1111");
    expect(rehydrateText(sanitized.sanitized, sanitized.vault)).toBe(parsed.markdown);
  });

  it("parses the sample CSV with three rows, preserved amounts, and scrubbed PII", () => {
    const parsed = parseCsvToMarkdown(SAMPLE_CSV_TEXT);
    expect(parsed.rowCount).toBe(3);
    expect(parsed.headers).toEqual([
      "Name",
      "Email",
      "Phone",
      "SSN",
      "Department",
      "Amount",
    ]);
    expect(parsed.markdown).toContain("1250.00");
    expect(parsed.markdown).toContain("980.50");
    expect(parsed.markdown).toContain("1425");

    const sample = getSampleById("csv");
    const sanitized = sanitizeText(parsed.markdown, {
      customDenyList: sample.customDenyList,
    });

    expect(sanitized.sanitized).toContain("1250.00");
    expect(sanitized.sanitized).toContain("980.50");
    expect(sanitized.sanitized).toContain("1425");
    expect(sanitized.sanitized).toContain("[EMAIL_1]");
    expect(sanitized.sanitized).toContain("[SSN_1]");
    expect(sanitized.sanitized).toContain("[PHONE_1]");
    expect(sanitized.sanitized).not.toContain("jane@acme.com");
    expect(sanitized.sanitized).not.toContain("john@acme.com");
    expect(sanitized.sanitized).not.toContain("amina@acme.com");
    expect(sanitized.sanitized).not.toContain("999-00-1111");
    expect(sanitized.sanitized).not.toContain("Jane Doe");
    expect(sanitized.sanitized).not.toContain("John Smith");
    expect(sanitized.sanitized).not.toContain("Amina Cole");
  });

  it("sanitizes the sample prompt and round-trips through rehydrateText", () => {
    const sample = getSampleById("prompt");
    const sanitized = sanitizeText(SAMPLE_PROMPT_TEXT, {
      customDenyList: sample.customDenyList,
    });

    expect(sanitized.sanitized).toContain("[EMAIL_1]");
    expect(sanitized.sanitized).toContain("[SSN_1]");
    expect(sanitized.sanitized).toContain("[PHONE_1]");
    expect(sanitized.sanitized).toContain("[DATE_1]");
    expect(sanitized.sanitized).toMatch(/\[CUSTOM_\d+\]/);
    expect(sanitized.sanitized).not.toContain("jane@acme.com");
    expect(sanitized.sanitized).not.toContain("999-00-1111");
    expect(sanitized.sanitized).not.toContain("Jane Doe");
    expect(rehydrateText(sanitized.sanitized, sanitized.vault)).toBe(SAMPLE_PROMPT_TEXT);
  });
});

describe("sample query parsing", () => {
  it("maps pdf, csv, and prompt and ignores unknown values", () => {
    expect(parseSampleQuery("?sample=pdf")).toBe("pdf");
    expect(parseSampleQuery("sample=csv")).toBe("csv");
    expect(parseSampleQuery("?foo=1&sample=prompt")).toBe("prompt");
    expect(parseSampleQuery("?sample=docx")).toBeNull();
    expect(parseSampleQuery("?sample=")).toBeNull();
    expect(parseSampleQuery("?sample=PDF")).toBeNull();
    expect(parseSampleQuery("")).toBeNull();
    expect(parseSampleQuery("?other=pdf")).toBeNull();
  });
});

describe("controller sample-loading path", () => {
  it("runs each sample through the worker controller with zero network calls", async () => {
    const fetchSpy = vi.fn(() => {
      throw new Error("Sample loading must not make network requests.");
    });
    vi.stubGlobal("fetch", fetchSpy);

    try {
      const controller = createSanitizerController();

      for (const sample of WORKSPACE_SAMPLES) {
        const options = sessionOptionsForSample(sample);
        const request = createSampleWorkerRequest(sample, options, `sample-${sample.id}`);
        const payload = expectResult(await controller.handle(request));

        expect(payload.sanitized).toContain("[EMAIL_1]");
        expect(payload.sanitized).not.toContain("jane@acme.com");
        expect(payload.isScannedWarning).toBe(false);

        if (sample.kind === "pdf") {
          expect(payload.sourceKind).toBe("pdf");
          expect(payload.fileName).toBe("sample-clinical-note.pdf");
          expect(payload.sanitized).toContain("[SSN_1]");
        }
        if (sample.kind === "csv") {
          expect(payload.sourceKind).toBe("csv");
          expect(payload.rowCount).toBe(3);
          expect(payload.sanitized).toContain("1250.00");
        }
        if (sample.kind === "prompt") {
          expect(payload.sourceKind).toBe("text");
          const restored = await controller.handle({
            id: "rehydrate-prompt",
            type: "rehydrate",
            llmOutput: payload.sanitized,
            fuzzyMatch: false,
          });
          expect(restored).toEqual({
            id: "rehydrate-prompt",
            type: "rehydrated",
            text: SAMPLE_PROMPT_TEXT,
          });
        }
      }

      expect(fetchSpy).not.toHaveBeenCalled();
    } finally {
      vi.unstubAllGlobals();
    }
  });

  it("loads samples through the worker client helpers without fetch", async () => {
    const fetchSpy = vi.fn(() => {
      throw new Error("Sample loading must not make network requests.");
    });
    vi.stubGlobal("fetch", fetchSpy);

    const calls: string[] = [];
    const client = {
      async processFile(fileName: string, buffer: ArrayBuffer) {
        calls.push(`file:${fileName}:${buffer.byteLength}`);
        return { type: "result" };
      },
      async processText(text: string) {
        calls.push(`text:${text.length}`);
        return { type: "result" };
      },
    };

    try {
      for (const sample of WORKSPACE_SAMPLES) {
        await processSampleWithClient(client, sample, sessionOptionsForSample(sample));
      }

      expect(calls[0]).toMatch(/^file:sample-clinical-note\.pdf:\d+$/);
      expect(calls[1]).toMatch(/^file:sample-roster\.csv:\d+$/);
      expect(calls[2]).toBe(`text:${SAMPLE_PROMPT_TEXT.length}`);
      expect(fetchSpy).not.toHaveBeenCalled();
    } finally {
      vi.unstubAllGlobals();
    }
  });

  it("keeps sample fixtures inline and free of network loaders", () => {
    const source = readFileSync(path.join(webRoot, "src", "lib", "samples.ts"), "utf8");
    expect(source).not.toMatch(/\bfetch\s*\(/);
    expect(source).not.toMatch(/\bXMLHttpRequest\b/);
    expect(source).not.toMatch(/https?:\/\//);
    expect(source).toContain("jane@acme.com");
    expect(source).toContain("999-00-1111");
    expect(source).toContain("555-010-2299");
  });
});
