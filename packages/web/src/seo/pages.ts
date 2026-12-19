export interface FaqItem {
  question: string;
  answer: string;
}

export type ExampleMark = "pii" | "token" | "restored";

export interface ExampleSpan {
  text: string;
  mark?: ExampleMark;
}

export interface RoundTripColumn {
  title: string;
  lines: ExampleSpan[][];
}

export interface RichTextSpan {
  text: string;
  href?: string;
  code?: boolean;
  strong?: boolean;
}

export interface HomepageRoundTrip {
  heading: string;
  intro: string;
  columns: RoundTripColumn[];
}

export interface VerifyZeroUploadCallout {
  id: string;
  linkLabel: string;
  heading: string;
  intro: string;
  steps: RichTextSpan[][];
}

export interface SeoPage {
  path: string;
  title: string;
  description: string;
  canonicalPath: string;
  ogTitle: string;
  ogDescription: string;
  heading: string;
  eyebrow: string;
  lede: string;
  sections: Array<{ heading: string; body: string[] }>;
  faqs: FaqItem[];
  ctaLabel: string;
}

export const SEO_PAGES: readonly SeoPage[] = [
  {
    path: "/",
    title: "Client-Side PII Sanitizer for ChatGPT, Claude, and LLMs",
    description:
      "Sanitize PII in the browser before ChatGPT, Claude, or any LLM sees it. Deterministic pseudonymization, zero upload, and local rehydration of model output.",
    canonicalPath: "/",
    ogTitle: "Zero-upload PII sanitizer for ChatGPT, Claude, and LLMs",
    ogDescription:
      "Replace emails, SSNs, phone numbers, and custom terms with stable tokens in your browser, then rehydrate the LLM reply locally.",
    heading: "Sanitize PII for ChatGPT and Claude without uploading a file",
    eyebrow: "100% client-side · zero upload",
    lede:
      "PII Sanitizer turns sensitive notes, PDFs, CSV tables, and Word documents into LLM-ready Markdown in this browser. Deterministic tokens keep the prompt usable, and the vault never leaves local memory.",
    sections: [
      {
        heading: "Built for ChatGPT, Claude, and other LLM prompts",
        body: [
          "Paste a draft or drop a document, then copy sanitized Markdown into ChatGPT, Claude, or another model. Emails become [EMAIL_1], SSNs become [SSN_1], and the same original value always maps to the same token.",
          "When the model replies, paste the answer back into the workspace. Local rehydration restores the original values, including fuzzy token matches if the model rewrote brackets or spacing.",
        ],
      },
      {
        heading: "What stays on this device",
        body: [
          "Parsing and sanitization run in a dedicated Web Worker. The session vault stays in memory only. The workspace is served with a zero-egress Content Security Policy, so the app cannot open outbound connections.",
          "There are no accounts, analytics, CDNs, or remote fonts. After the first load, the workspace can keep running in Airplane Mode from a same-origin offline cache.",
        ],
      },
    ],
    faqs: [
      {
        question: "Does this PII sanitizer upload documents to a server?",
        answer:
          "No. Files are read in the browser, processed in a Web Worker, and never sent to a backend. The /app workspace uses connect-src 'none' so outbound requests are blocked.",
      },
      {
        question: "Can I rehydrate ChatGPT or Claude output after sanitizing?",
        answer:
          "Yes. Keep the workspace open, paste the model response, and rehydrate locally. Exact and fuzzy matching restore vault values without another upload.",
      },
      {
        question: "Which files can I sanitize for an LLM?",
        answer:
          "The workspace accepts PDF, DOCX, CSV, TXT, and Markdown files, plus pasted text. PDF extraction uses Y-coordinate layout, and scanned PDFs raise a local warning.",
      },
    ],
    ctaLabel: "Open the local sanitizer workspace",
  },
  {
    path: "/sanitize-pdf-for-chatgpt",
    title: "Sanitize PDFs for ChatGPT and Claude Locally",
    description:
      "Sanitize a PDF for ChatGPT or Claude in the browser. Y-coordinate Markdown extraction, scanned-PDF warnings, Web Worker processing, and zero upload.",
    canonicalPath: "/sanitize-pdf-for-chatgpt",
    ogTitle: "Sanitize PDFs for ChatGPT locally",
    ogDescription:
      "Extract PDF text by Y-coordinate, warn on scanned pages, and pseudonymize PII in a Web Worker before you paste into ChatGPT or Claude.",
    heading: "Sanitize PDFs for ChatGPT and Claude on this device",
    eyebrow: "PDF · local Markdown · zero upload",
    lede:
      "Drop a PDF into the workspace to extract reading-order Markdown, replace sensitive values with stable tokens, and copy a prompt that is safe to paste into ChatGPT or Claude.",
    sections: [
      {
        heading: "Y-coordinate Markdown extraction",
        body: [
          "The PDF parser groups text items by Y-coordinate so lines stay in visual reading order instead of a jumbled content stream. That produces cleaner Markdown for LLM prompts.",
          "Each page is processed locally. After extraction, page resources are cleaned up and the in-memory file buffer is wiped.",
        ],
      },
      {
        heading: "Scanned-PDF warning guard",
        body: [
          "If a PDF is image-only or scanned, the workspace shows a clear warning because there is no extractable text to sanitize. Run OCR locally first, then retry.",
          "The guard keeps you from pasting an empty or misleading prompt into ChatGPT or Claude.",
        ],
      },
      {
        heading: "Web Worker processing and zero upload",
        body: [
          "PDF parsing and sanitization run off the UI thread in a dedicated Web Worker. The document never leaves the browser, and the /app route enforces a zero-egress CSP.",
        ],
      },
    ],
    faqs: [
      {
        question: "How do I sanitize a PDF for ChatGPT without uploading it?",
        answer:
          "Open /app, drop the PDF, and copy the sanitized Markdown. Extraction and token replacement happen in a local Web Worker.",
      },
      {
        question: "What happens if the PDF is scanned?",
        answer:
          "The workspace raises a scanned-PDF warning when no extractable text is found. OCR the file on your machine, then sanitize the text layer.",
      },
      {
        question: "Does PDF sanitization work in Airplane Mode?",
        answer:
          "After the workspace and its static assets are cached, /app can load offline. PDF parsing still runs locally in the Worker with no network calls.",
      },
    ],
    ctaLabel: "Sanitize a PDF in the workspace",
  },
  {
    path: "/redact-csv-docx-for-ai",
    title: "Redact PII from CSV and DOCX Files for AI Prompts",
    description:
      "Redact PII from CSV tables and Word DOCX files for AI prompts. Column scrubbing, clean Markdown tables, DOCX-to-Markdown conversion, and local fuzzy rehydration.",
    canonicalPath: "/redact-csv-docx-for-ai",
    ogTitle: "Redact CSV and DOCX PII for AI prompts",
    ogDescription:
      "Scrub CSV columns, convert DOCX files to Markdown, and rehydrate AI output locally with single-pass fuzzy matching.",
    heading: "Redact CSV tables and Word DOCX files before an AI prompt",
    eyebrow: "CSV · DOCX · local rehydration",
    lede:
      "Prepare spreadsheets and Word documents for ChatGPT, Claude, or another model without uploading them. CSV columns can be scrubbed, DOCX files become Markdown, and tokens rehydrate in one local pass.",
    sections: [
      {
        heading: "CSV scrubColumns and clean Markdown tables",
        body: [
          "Load a CSV to preview headers and choose scrubColumns. Selected columns are replaced with [REDACTED] before entity sanitization, which is useful for names, account numbers, or free-text notes.",
          "The remaining table is emitted as clean Markdown so an LLM can read rows without seeing the original sensitive cells.",
        ],
      },
      {
        heading: "DOCX-to-Markdown conversion",
        body: [
          "Word documents are converted to Markdown in the browser, including headings, lists, and tables. Sanitization then replaces emails, phones, SSNs, cards, IPs, dates, and custom deny-list terms.",
        ],
      },
      {
        heading: "Single-pass fuzzy rehydration",
        body: [
          "After the model replies, paste the output back into the workspace. Rehydration walks the text once, restores vault values, and can fuzzy-match tokens the model slightly rewrote.",
          "Because the scan is single-pass, restored values are not processed again as if they were new tokens.",
        ],
      },
    ],
    faqs: [
      {
        question: "How do I redact a CSV before pasting it into ChatGPT?",
        answer:
          "Open /app, drop the CSV, select the columns to scrub, and copy the Markdown table. Column scrubbing and sanitization stay in the local Worker.",
      },
      {
        question: "Can I convert a DOCX file to a sanitized AI prompt?",
        answer:
          "Yes. The workspace converts DOCX to Markdown, replaces PII with deterministic tokens, and keeps the vault in memory for later rehydration.",
      },
      {
        question: "What is single-pass fuzzy rehydration?",
        answer:
          "Rehydration restores tokens in one scan and can recover slightly altered token spellings. Restored original values are not scanned again.",
      },
    ],
    ctaLabel: "Redact a CSV or DOCX locally",
  },
];

export const SEO_PATHS = SEO_PAGES.map((page) => page.path);

export const SITEMAP_PATHS = [...SEO_PATHS, "/app"] as const;

export const HOMEPAGE_ROUNDTRIP: HomepageRoundTrip = {
  heading: "Before → After → Rehydrated",
  intro:
    "A three-line draft stays on this device: raw PII is replaced with stable tokens, then restored locally after the model replies.",
  columns: [
    {
      title: "Before (Raw draft)",
      lines: [
        [
          { text: "Please email Jane Doe at " },
          { text: "jane@acme.com", mark: "pii" },
        ],
        [
          { text: "Her SSN on file is " },
          { text: "999-00-1111", mark: "pii" },
        ],
        [
          { text: "Call the desk at " },
          { text: "555-010-2299", mark: "pii" },
          { text: " if needed" },
        ],
      ],
    },
    {
      title: "After (Sanitized Markdown)",
      lines: [
        [
          { text: "Please email Jane Doe at " },
          { text: "[EMAIL_1]", mark: "token" },
        ],
        [
          { text: "Her SSN on file is " },
          { text: "[SSN_1]", mark: "token" },
        ],
        [
          { text: "Call the desk at " },
          { text: "[PHONE_1]", mark: "token" },
          { text: " if needed" },
        ],
      ],
    },
    {
      title: "Rehydrated (Restored LLM reply)",
      lines: [
        [
          { text: "I drafted a follow-up to " },
          { text: "jane@acme.com", mark: "restored" },
          { text: "." },
        ],
        [
          { text: "Keep SSN " },
          { text: "999-00-1111", mark: "restored" },
          { text: " off the shared thread." },
        ],
        [
          { text: "Confirm the details by calling " },
          { text: "555-010-2299", mark: "restored" },
          { text: "." },
        ],
      ],
    },
  ],
};

export const HOMEPAGE_VERIFY_ZERO_UPLOAD: VerifyZeroUploadCallout = {
  id: "verify-zero-upload",
  linkLabel: "How to verify zero upload yourself",
  heading: "How to verify zero upload yourself",
  intro:
    "You can confirm the workspace never uploads a file. Parsing, sanitizing, and rehydrating all finish with no outbound requests.",
  steps: [
    [
      { text: "Open " },
      { text: "/app", href: "/app" },
      { text: ", open DevTools (" },
      { text: "F12", code: true },
      { text: " / " },
      { text: "Cmd+Option+I", code: true },
      { text: ") → " },
      { text: "Network", strong: true },
      { text: " tab, and clear existing entries." },
    ],
    [
      { text: "Drop a sample PDF, DOCX, or CSV — or flip on " },
      { text: "Airplane Mode", strong: true },
      { text: " / disconnect Wi-Fi first." },
    ],
    [
      { text: "Confirm " },
      { text: "0 network requests", strong: true },
      { text: " fire while parsing, sanitizing, and rehydrating complete (enforced by " },
      { text: "/app", href: "/app" },
      { text: "'s " },
      { text: "connect-src 'none'", code: true },
      { text: " CSP header)." },
    ],
  ],
};
