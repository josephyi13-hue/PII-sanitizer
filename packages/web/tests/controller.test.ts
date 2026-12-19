import { describe, expect, it } from "vitest";
import { ENTITY_CATEGORIES } from "@pii-sanitizer/core";
import { buildStructuredDocx } from "../../core/tests/helpers/docx.js";
import { buildSyntheticPdf } from "../../core/tests/helpers/pdf.js";
import {
  createSanitizerController,
  handleWorkerMessage,
} from "../src/worker/controller.js";
import {
  DEFAULT_SESSION_OPTIONS,
  type WorkerRequest,
  type WorkerResponse,
} from "../src/worker/protocol.js";
import { isWiped } from "../src/worker/wipe.js";

function encode(text: string): ArrayBuffer {
  return new TextEncoder().encode(text).buffer.slice(0);
}

async function post(
  controller: ReturnType<typeof createSanitizerController>,
  request: WorkerRequest,
): Promise<WorkerResponse> {
  let posted: WorkerResponse | undefined;
  await handleWorkerMessage(controller, request, (response) => {
    posted = response;
  });
  if (!posted) {
    throw new Error("Worker handler did not post a response.");
  }
  return posted;
}

describe("worker message handler", () => {
  it("sanitizes pasted text and returns per-category counts", async () => {
    const controller = createSanitizerController();
    const response = await post(controller, {
      id: "1",
      type: "processText",
      text: "Email jane.canary@example.com on 2024-03-15.",
      options: DEFAULT_SESSION_OPTIONS,
    });

    expect(response.type).toBe("result");
    if (response.type !== "result") {
      return;
    }
    expect(response.payload.sanitized).toContain("[EMAIL_1]");
    expect(response.payload.sanitized).toContain("[DATE_1]");
    expect(response.payload.sanitized).not.toContain("jane.canary@example.com");
    expect(response.payload.counts.EMAIL).toBe(1);
    expect(response.payload.counts.DATE).toBe(1);
    expect(response.payload.vaultSize).toBe(2);
  });

  it("parses PDF, DOCX, CSV, and text files through transferable buffers", async () => {
    const controller = createSanitizerController();

    const pdf = await post(controller, {
      id: "pdf",
      type: "processFile",
      fileName: "report.pdf",
      buffer: buildSyntheticPdf([
        [{ text: "Contact jane.canary@example.com", x: 72, y: 700 }],
      ]),
      options: DEFAULT_SESSION_OPTIONS,
    });
    expect(pdf.type).toBe("result");
    if (pdf.type === "result") {
      expect(pdf.payload.sourceKind).toBe("pdf");
      expect(pdf.payload.isScannedWarning).toBe(false);
      expect(pdf.payload.sanitized).toContain("[EMAIL_1]");
    }

    const scanned = await post(controller, {
      id: "scanned",
      type: "processFile",
      fileName: "scan.pdf",
      buffer: buildSyntheticPdf([[]]),
      options: DEFAULT_SESSION_OPTIONS,
    });
    expect(scanned.type).toBe("result");
    if (scanned.type === "result") {
      expect(scanned.payload.isScannedWarning).toBe(true);
      expect(scanned.payload.sanitized).toBe("");
    }

    const docx = await post(controller, {
      id: "docx",
      type: "processFile",
      fileName: "notes.docx",
      buffer: buildStructuredDocx({
        heading: "Heading",
        bullet: "item",
        bold: "bold",
      }),
      options: DEFAULT_SESSION_OPTIONS,
    });
    expect(docx.type).toBe("result");
    if (docx.type === "result") {
      expect(docx.payload.sourceKind).toBe("docx");
      expect(docx.payload.sanitized).toContain("# Heading");
    }

    const csv = await post(controller, {
      id: "csv",
      type: "processFile",
      fileName: "people.csv",
      buffer: encode("Name,Email\nAda Lovelace,ada@example.com\n"),
      options: DEFAULT_SESSION_OPTIONS,
    });
    expect(csv.type).toBe("result");
    if (csv.type === "result") {
      expect(csv.payload.csvHeaders).toEqual(["Name", "Email"]);
      expect(csv.payload.sanitized).toContain("[EMAIL_1]");
    }

    const text = await post(controller, {
      id: "txt",
      type: "processFile",
      fileName: "note.md",
      buffer: encode("Call 415-555-0199"),
      options: DEFAULT_SESSION_OPTIONS,
    });
    expect(text.type).toBe("result");
    if (text.type === "result") {
      expect(text.payload.sourceKind).toBe("text");
      expect(text.payload.sanitized).toContain("[PHONE_1]");
    }
  });

  it("rehydrates LLM output against the in-memory vault", async () => {
    const controller = createSanitizerController();
    await post(controller, {
      id: "load",
      type: "processText",
      text: "Contact jane.canary@example.com",
      options: DEFAULT_SESSION_OPTIONS,
    });

    const exact = await post(controller, {
      id: "exact",
      type: "rehydrate",
      llmOutput: "Reply to [EMAIL_1]",
      fuzzyMatch: false,
    });
    expect(exact).toEqual({
      id: "exact",
      type: "rehydrated",
      text: "Reply to jane.canary@example.com",
    });

    const fuzzy = await post(controller, {
      id: "fuzzy",
      type: "rehydrate",
      llmOutput: "Reply to EMAIL_1",
      fuzzyMatch: true,
    });
    expect(fuzzy).toEqual({
      id: "fuzzy",
      type: "rehydrated",
      text: "Reply to jane.canary@example.com",
    });
  });
});

describe("entity toggling", () => {
  it("re-runs sanitization when a category chip is disabled", async () => {
    const controller = createSanitizerController();
    const input = "Email jane.canary@example.com on 2024-03-15 with SSN 999-00-1111.";

    const initial = await post(controller, {
      id: "load",
      type: "processText",
      text: input,
      options: DEFAULT_SESSION_OPTIONS,
    });
    expect(initial.type).toBe("result");
    if (initial.type === "result") {
      expect(initial.payload.sanitized).toContain("[DATE_1]");
    }

    const toggled = await post(controller, {
      id: "toggle",
      type: "resanitize",
      options: {
        ...DEFAULT_SESSION_OPTIONS,
        disabledCategories: ["DATE"],
      },
    });
    expect(toggled.type).toBe("result");
    if (toggled.type === "result") {
      expect(toggled.payload.sanitized).toContain("2024-03-15");
      expect(toggled.payload.sanitized).toContain("[EMAIL_1]");
      expect(toggled.payload.sanitized).toContain("[SSN_1]");
      expect(toggled.payload.counts.DATE).toBe(0);
      expect(toggled.payload.counts.EMAIL).toBe(1);
    }

    const restored = await post(controller, {
      id: "restore",
      type: "resanitize",
      options: DEFAULT_SESSION_OPTIONS,
    });
    expect(restored.type).toBe("result");
    if (restored.type === "result") {
      expect(restored.payload.sanitized).toContain("[DATE_1]");
      expect(restored.payload.counts.DATE).toBe(1);
    }
  });

  it("exposes a chip category for every EntityCategory", () => {
    expect(ENTITY_CATEGORIES).toEqual([
      "EMAIL",
      "SSN",
      "PHONE",
      "CREDIT_CARD",
      "IP_ADDRESS",
      "DATE",
      "CUSTOM",
    ]);
  });
});

describe("custom deny-list", () => {
  it("adds and removes deny-list terms and re-sanitizes in the worker controller", async () => {
    const controller = createSanitizerController();
    await post(controller, {
      id: "load",
      type: "processText",
      text: "Project Nightingale starts Monday.",
      options: DEFAULT_SESSION_OPTIONS,
    });

    const added = await post(controller, {
      id: "add",
      type: "resanitize",
      options: {
        ...DEFAULT_SESSION_OPTIONS,
        customDenyList: ["Project Nightingale"],
      },
    });
    expect(added.type).toBe("result");
    if (added.type === "result") {
      expect(added.payload.sanitized).toContain("[CUSTOM_1]");
      expect(added.payload.sanitized).not.toContain("Project Nightingale");
      expect(added.payload.counts.CUSTOM).toBe(1);
    }

    const removed = await post(controller, {
      id: "remove",
      type: "resanitize",
      options: DEFAULT_SESSION_OPTIONS,
    });
    expect(removed.type).toBe("result");
    if (removed.type === "result") {
      expect(removed.payload.sanitized).toContain("Project Nightingale");
      expect(removed.payload.counts.CUSTOM).toBe(0);
    }
  });
});

describe("CSV scrubColumns", () => {
  it("re-parses a loaded CSV when scrubColumns change", async () => {
    const controller = createSanitizerController();
    await post(controller, {
      id: "csv",
      type: "processFile",
      fileName: "people.csv",
      buffer: encode("Name,Email\nAda Lovelace,ada@example.com\n"),
      options: DEFAULT_SESSION_OPTIONS,
    });

    const scrubbed = await post(controller, {
      id: "scrub",
      type: "resanitize",
      options: {
        ...DEFAULT_SESSION_OPTIONS,
        scrubColumns: ["Name"],
      },
    });
    expect(scrubbed.type).toBe("result");
    if (scrubbed.type === "result") {
      expect(scrubbed.payload.sanitized).toContain("[REDACTED]");
      expect(scrubbed.payload.sanitized).not.toContain("Ada Lovelace");
      expect(scrubbed.payload.sanitized).toContain("[EMAIL_1]");
    }
  });
});

describe("buffer and session cleanup", () => {
  it("zeros transferred file buffers after worker processing", async () => {
    const controller = createSanitizerController();
    const buffer = encode("Secret jane.canary@example.com");

    await post(controller, {
      id: "wipe",
      type: "processFile",
      fileName: "secret.txt",
      buffer,
      options: DEFAULT_SESSION_OPTIONS,
    });

    expect(isWiped(buffer)).toBe(true);
    expect(controller.lastBufferWasWiped()).toBe(true);
  });

  it("clears the in-memory vault, sanitized output, and source state", async () => {
    const controller = createSanitizerController();
    await post(controller, {
      id: "load",
      type: "processText",
      text: "Email jane.canary@example.com",
      options: DEFAULT_SESSION_OPTIONS,
    });
    expect(controller.inspectSession().vaultSize).toBeGreaterThan(0);

    const cleared = await post(controller, { id: "clear", type: "clear" });
    expect(cleared).toEqual({ id: "clear", type: "cleared" });
    expect(controller.inspectSession()).toEqual({
      hasSource: false,
      sourceKind: null,
      vaultSize: 0,
      sanitizedLength: 0,
      markdownLength: 0,
      csvTextLength: 0,
    });

    const resanitize = await post(controller, {
      id: "after-clear",
      type: "resanitize",
      options: DEFAULT_SESSION_OPTIONS,
    });
    expect(resanitize.type).toBe("error");
  });
});
