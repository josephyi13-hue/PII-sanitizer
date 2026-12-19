export interface FaqItem {
  question: string;
  answer: string;
}

export interface RichTextSpan {
  text: string;
  href?: string;
  code?: boolean;
  strong?: boolean;
}

export interface VerifyZeroUploadCallout {
  id: string;
  linkLabel: string;
  heading: string;
  intro: string;
  steps: RichTextSpan[][];
}

export interface SeoSection {
  heading: string;
  summary?: string;
  body: string[];
}

export interface ComparisonRow {
  criterion: string;
  redaction: string;
  pseudonymization: string;
}

export interface ComparisonTable {
  heading: string;
  caption: string;
  criterionLabel: string;
  redactionLabel: string;
  pseudonymizationLabel: string;
  rows: ComparisonRow[];
}

export interface DecisionGuideItem {
  heading: string;
  body: string;
}

export interface DecisionGuide {
  heading: string;
  intro: string;
  items: DecisionGuideItem[];
}

export interface SeoNavLink {
  href: string;
  label: string;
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
  sections: SeoSection[];
  faqs: FaqItem[];
  ctaLabel: string;
  ctaHref: string;
  homeLinkLabel?: string;
  quickVerdict?: string;
  comparison?: ComparisonTable;
  decisionGuide?: DecisionGuide;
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
    heading: "Sanitize PII for ChatGPT & Claude without uploading a file.",
    eyebrow: "100% Client-Side · Zero Upload",
    lede:
      "Replace names, emails, and SSNs with stable tokens in this browser, then rehydrate the model reply locally. No account, no upload, and no remote fonts.",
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
    ctaLabel: "Open Local Workspace",
    ctaHref: "/app",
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
    ctaHref: "/app",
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
    ctaHref: "/app",
  },
  {
    path: "/guides/redaction-vs-pseudonymization",
    title: "Redaction vs Pseudonymization for ChatGPT and Claude",
    description:
      "Compare destructive PII redaction with consistent pseudonymization and local rehydration before you paste a prompt into ChatGPT or Claude.",
    canonicalPath: "/guides/redaction-vs-pseudonymization",
    ogTitle: "Redaction vs pseudonymization for LLM prompts",
    ogDescription:
      "See when black-box redaction is enough and when stable tokens plus local rehydration keep ChatGPT or Claude replies usable.",
    heading: "Redaction vs pseudonymization for ChatGPT and Claude prompts",
    eyebrow: "Guide · comparison · local rehydration",
    lede:
      "Destructive redaction hides values for good. Consistent pseudonymization keeps the prompt readable for an LLM, then restores the original values on this device after the model replies.",
    quickVerdict:
      "Choose destructive redaction when the prompt must stay unrestorable, such as a one-way vendor share. Choose consistent pseudonymization when ChatGPT or Claude still needs to track the same person, email, or account. PII Sanitizer keeps a local vault so you can rehydrate the model reply on this device without uploading the original file.",
    comparison: {
      heading: "Side-by-side comparison",
      caption: "Destructive redaction compared with consistent pseudonymization and local rehydration.",
      criterionLabel: "Criterion",
      redactionLabel: "Destructive redaction (e.g. CleanForAI)",
      pseudonymizationLabel: "Pseudonymization + local rehydration",
      rows: [
        {
          criterion: "What the model sees",
          redaction: "Black boxes or generic masks such as [REDACTED], with original values removed.",
          pseudonymization: "Stable tokens such as [EMAIL_1] and [SSN_1] that keep each mention distinct.",
        },
        {
          criterion: "Can you restore the reply?",
          redaction: "No. The original values are gone, so the model answer cannot be mapped back.",
          pseudonymization: "Yes. Keep the workspace open and rehydrate the reply from the local vault.",
        },
        {
          criterion: "Same value, same replacement",
          redaction: "Often no. Repeated names or emails may collapse into identical masks.",
          pseudonymization: "Yes. The same original value always maps to the same token in that session.",
        },
        {
          criterion: "Best workflow",
          redaction: "One-way sharing where nobody should recover the hidden fields.",
          pseudonymization: "Drafting, summarizing, or analyzing with ChatGPT or Claude, then restoring details locally.",
        },
        {
          criterion: "Upload risk",
          redaction: "Depends on the tool. Many redactors send the file to a remote service.",
          pseudonymization: "None in this workspace. Parsing and token replacement stay in the browser.",
        },
      ],
    },
    decisionGuide: {
      heading: "Decision Guide by Workflow",
      intro:
        "Pick the method from the job you need ChatGPT or Claude to finish, not from a generic privacy slogan.",
      items: [
        {
          heading: "One-way share with no restore step",
          body: "Use destructive redaction when a vendor, ticket, or archive must never see the original values and you will not paste the model reply back into a local vault.",
        },
        {
          heading: "Draft a reply that still needs real names and emails",
          body: "Use consistent pseudonymization. The model can write to [EMAIL_1], and local rehydration puts the real address back before you send the message.",
        },
        {
          heading: "Analyze a table without losing the numbers",
          body: "Scrub name, email, and ID columns, leave numeric columns intact, then paste the Markdown table into Claude. Rehydrate only if the answer repeats masked identifiers.",
        },
        {
          heading: "Summarize a PDF contract or statement",
          body: "Sanitize the extracted Markdown first, paste the tokenized text into ChatGPT or Claude, then rehydrate the summary on this device.",
        },
      ],
    },
    sections: [
      {
        heading: "When destructive redaction is the safer default",
        body: [
          "Black-box tools such as CleanForAI are a fit when the only goal is to hide a value. The model cannot tell two people apart if both names become the same mask, and you cannot rebuild the original sentence later.",
          "That tradeoff is acceptable for a screenshot, a public excerpt, or a prompt whose answer never needs the hidden fields restored.",
        ],
      },
      {
        heading: "When consistent pseudonymization keeps the LLM useful",
        body: [
          "ChatGPT and Claude reason better when the same customer, invoice, or inbox stays labeled the same way throughout the prompt. Deterministic tokens preserve that structure without exposing the raw PII.",
          "After the model replies, paste the answer into the workspace. Exact and fuzzy matching restore vault values locally, including tokens the model slightly rewrote.",
        ],
      },
    ],
    faqs: [
      {
        question: "Is redaction or pseudonymization better for ChatGPT?",
        answer:
          "Use redaction when the hidden values must stay gone. Use pseudonymization when ChatGPT still needs consistent placeholders and you want to rehydrate the reply locally.",
      },
      {
        question: "Can I restore values after destructive redaction?",
        answer:
          "No. Destructive redaction removes the original text. Local rehydration only works when the workspace kept a vault of stable tokens.",
      },
      {
        question: "Does this comparison require uploading a file?",
        answer:
          "No. Open the sample prompt in the local workspace, sanitize it in the browser, and keep the vault in memory. The /app route blocks outbound connections.",
      },
    ],
    ctaLabel: "Try Sample Prompt",
    ctaHref: "/app?sample=prompt",
    homeLinkLabel: "Back to home",
  },
  {
    path: "/guides/sanitize-pdf-for-chatgpt",
    title: "How to Sanitize a PDF for ChatGPT Without Uploading",
    description:
      "Sanitize a PDF for ChatGPT or Claude locally: drop the file, copy Markdown with [TOKEN_N] placeholders, paste the prompt, then rehydrate the reply in the browser.",
    canonicalPath: "/guides/sanitize-pdf-for-chatgpt",
    ogTitle: "Sanitize a PDF for ChatGPT locally",
    ogDescription:
      "Drop a PDF, copy tokenized Markdown, paste it into ChatGPT or Claude, and rehydrate the answer without uploading the file.",
    heading: "Sanitize a PDF for ChatGPT and rehydrate the reply locally",
    eyebrow: "Guide · PDF · ChatGPT and Claude",
    lede:
      "Turn a PDF into clean Markdown, replace sensitive values with [TOKEN_N] placeholders, paste that prompt into ChatGPT or Claude, then restore the original details on this device.",
    sections: [
      {
        heading: "How do I sanitize a PDF for ChatGPT?",
        summary:
          "Drop the PDF into the local workspace. The browser extracts reading-order Markdown, replaces sensitive values with stable tokens such as [EMAIL_1], and lets you copy a prompt that is safe to paste into ChatGPT or Claude. The file never uploads, and the vault stays in memory so you can restore the model reply later.",
        body: [
          "Open the sample PDF if you want to see the flow before using a real file. Extraction, sanitization, and copy all stay on this device.",
        ],
      },
      {
        heading: "What is the exact PDF workflow?",
        summary:
          "The workflow is four local steps: drop the PDF, copy clean Markdown with [TOKEN_N] placeholders, paste that Markdown into ChatGPT or Claude, then paste the model reply back into the workspace for local rehydration. Keep the tab open so the in-memory vault can restore emails, IDs, and other original values.",
        body: [
          "Drop the PDF into /app. The parser groups text by Y-coordinate so the Markdown follows visual reading order.",
          "Copy the sanitized Markdown. Emails, SSNs, phones, and other matches appear as [TOKEN_N] placeholders such as [EMAIL_1].",
          "Paste that Markdown into ChatGPT or Claude and ask for the summary, rewrite, or extraction you need.",
          "Paste the model reply back into the workspace and rehydrate. The original values return without another upload.",
        ],
      },
      {
        heading: "What should I paste into ChatGPT or Claude?",
        summary:
          "Paste only the sanitized Markdown, not the original PDF. The prompt should contain [TOKEN_N] placeholders wherever a sensitive value used to be, plus your instruction. ChatGPT or Claude can still follow the document structure, and you keep the mapping needed to restore names, emails, and account details after the model answers.",
        body: [
          "If the PDF is scanned and has no text layer, the workspace shows a warning. Run OCR on your machine first, then sanitize the extracted text.",
        ],
      },
      {
        heading: "How does local rehydration work after the model replies?",
        summary:
          "Keep the sanitizer workspace open, paste the ChatGPT or Claude reply, and run local rehydration. The vault maps each [TOKEN_N] placeholder back to the original PDF value, including fuzzy matches if the model changed brackets or spacing. Nothing is uploaded during restore, so the finished answer can include the real details again.",
        body: [
          "Rehydration is a single local pass. Restored values are not scanned again as if they were new tokens.",
        ],
      },
    ],
    faqs: [
      {
        question: "Can I sanitize a PDF for ChatGPT without uploading it?",
        answer:
          "Yes. Drop the PDF in /app, copy the Markdown with [TOKEN_N] placeholders, and paste that prompt into ChatGPT. Extraction and sanitization stay in the browser.",
      },
      {
        question: "What if ChatGPT rewrites a token?",
        answer:
          "Turn on fuzzy matching when you rehydrate. The workspace can recover slightly altered token spellings and restore the original PDF values locally.",
      },
      {
        question: "Does this PDF guide work with Claude too?",
        answer:
          "Yes. The same sanitized Markdown can be pasted into Claude. Rehydrate Claude's reply in the workspace the same way you would a ChatGPT answer.",
      },
    ],
    ctaLabel: "Try Sample PDF",
    ctaHref: "/app?sample=pdf",
    homeLinkLabel: "Back to home",
  },
  {
    path: "/guides/anonymize-csv-for-claude",
    title: "How to Anonymize a CSV for Claude and Keep Numeric Columns",
    description:
      "Anonymize a CSV for Claude by masking names, emails, and IDs with scrubColumns while leaving numeric columns intact for analysis, then rehydrate locally.",
    canonicalPath: "/guides/anonymize-csv-for-claude",
    ogTitle: "Anonymize a CSV for Claude locally",
    ogDescription:
      "Scrub name, email, and ID columns, keep numeric fields for analysis, paste the Markdown table into Claude, and rehydrate locally.",
    heading: "Anonymize a CSV for Claude without losing the numbers",
    eyebrow: "Guide · CSV · Claude analysis",
    lede:
      "Mask names, emails, and IDs with scrubColumns, keep numeric columns readable, paste the Markdown table into Claude, and restore identifiers locally if the answer needs them.",
    sections: [
      {
        heading: "How do I anonymize a CSV for Claude?",
        summary:
          "Drop the CSV into the local workspace, preview the headers, and choose scrubColumns for names, emails, and IDs. Those cells become [REDACTED] while remaining values still receive stable tokens if they match emails, phones, or other detectors. Copy the Markdown table into Claude so the model can analyze the rows without seeing the masked identifiers.",
        body: [
          "Open the sample CSV to try the column picker before loading a real export. Parsing and sanitization stay in the browser Worker.",
        ],
      },
      {
        heading: "Which columns should scrubColumns mask?",
        summary:
          "Mask columns that identify a person or account even when a detector might miss them: full names, customer IDs, emails, phone numbers, and free-text notes. Leave amount, quantity, score, and other numeric columns unselected so Claude can still sum, compare, and chart the values. scrubColumns replaces every cell in a chosen column with [REDACTED] before entity sanitization runs.",
        body: [
          "A Name column is the usual first choice because personal names are not always caught by email or SSN patterns. Add account-number or notes columns when those cells hold identifiers.",
        ],
      },
      {
        heading: "How do numeric columns stay usable for analysis?",
        summary:
          "Leave numeric columns out of scrubColumns. Amounts, counts, rates, and dates you still need for math stay in the Markdown table, while masked identity columns no longer show original names or emails. Claude can then calculate totals or trends from the numbers, and you can rehydrate any remaining tokens locally if the written answer repeats a placeholder.",
        body: [
          "If a numeric-looking column is actually an account ID, scrub it. The goal is to keep measures, not identifiers that only look like numbers.",
        ],
      },
      {
        heading: "How do I rehydrate Claude's CSV answer?",
        summary:
          "Paste Claude's reply back into the same workspace session and rehydrate locally. Tokens that remain in the answer map back to the original CSV values, and fuzzy matching can recover placeholders the model slightly rewrote. Columns you scrubbed to [REDACTED] stay masked because those cells were removed before the vault stored a token.",
        body: [
          "Keep the tab open until you finish. The vault lives in memory only and is not uploaded with the prompt.",
        ],
      },
    ],
    faqs: [
      {
        question: "Can I keep CSV numbers visible while hiding names for Claude?",
        answer:
          "Yes. Select name, email, and ID headers in scrubColumns and leave numeric columns unchecked. Claude still sees the measures in the Markdown table.",
      },
      {
        question: "What does scrubColumns do to a CSV?",
        answer:
          "Every cell in a selected column is replaced with [REDACTED] before sanitization. Unselected columns stay intact except for values the entity detectors tokenize.",
      },
      {
        question: "Do I need to upload the CSV to Claude's file tool?",
        answer:
          "No. Copy the sanitized Markdown table from the local workspace and paste it into Claude. The original CSV never leaves this browser.",
      },
    ],
    ctaLabel: "Try Sample CSV",
    ctaHref: "/app?sample=csv",
    homeLinkLabel: "Back to home",
  },
];

export const SEO_PATHS = SEO_PAGES.map((page) => page.path);

export const GUIDE_PATHS = [
  "/guides/redaction-vs-pseudonymization",
  "/guides/sanitize-pdf-for-chatgpt",
  "/guides/anonymize-csv-for-claude",
] as const;

export const SITEMAP_PATHS = [...SEO_PATHS, "/app"] as const;

export const PRIMARY_NAV_LINKS: readonly SeoNavLink[] = [
  { href: "/sanitize-pdf-for-chatgpt", label: "Sanitize PDFs" },
  { href: "/redact-csv-docx-for-ai", label: "Redact CSV & DOCX" },
  { href: "/guides/redaction-vs-pseudonymization", label: "Guides" },
];

export const GUIDE_NAV_LINKS: readonly SeoNavLink[] = [
  { href: "/guides/redaction-vs-pseudonymization", label: "Redaction vs pseudonymization" },
  { href: "/guides/sanitize-pdf-for-chatgpt", label: "Sanitize a PDF for ChatGPT" },
  { href: "/guides/anonymize-csv-for-claude", label: "Anonymize a CSV for Claude" },
];

export const FOOTER_NAV_LINKS: readonly SeoNavLink[] = [
  { href: "/", label: "Home" },
  { href: "/sanitize-pdf-for-chatgpt", label: "Sanitize PDFs" },
  { href: "/redact-csv-docx-for-ai", label: "Redact CSV & DOCX" },
  ...GUIDE_NAV_LINKS,
  { href: "/app", label: "Workspace" },
];

export const HOMEPAGE_META_ITEMS = [
  "No account or sign-up",
  "PDF, DOCX, CSV & TXT",
  "Airplane Mode ready",
] as const;

export interface PreviewSpan {
  text: string;
  entity?: "person" | "email" | "ssn";
}

export interface HomepagePreviewPanel {
  id: "before" | "sanitized" | "rehydrated";
  label: string;
  lines: PreviewSpan[][];
}

export const HOMEPAGE_PREVIEW: {
  heading: string;
  panels: HomepagePreviewPanel[];
  footerNote: string;
  footerMeta: string;
} = {
  heading: "Local sanitizer preview",
  panels: [
    {
      id: "before",
      label: "Before",
      lines: [
        [
          { text: "Please review the intake note for " },
          { text: "Jane Doe", entity: "person" },
          { text: "." },
        ],
        [
          { text: "Email " },
          { text: "jane.doe@example.com", entity: "email" },
          { text: " with the signed form." },
        ],
        [
          { text: "SSN on file: " },
          { text: "123-45-6789", entity: "ssn" },
          { text: "." },
        ],
      ],
    },
    {
      id: "sanitized",
      label: "Sanitized",
      lines: [
        [
          { text: "Please review the intake note for " },
          { text: "[PERSON_1]", entity: "person" },
          { text: "." },
        ],
        [
          { text: "Email " },
          { text: "[EMAIL_1]", entity: "email" },
          { text: " with the signed form." },
        ],
        [
          { text: "SSN on file: " },
          { text: "[SSN_1]", entity: "ssn" },
          { text: "." },
        ],
      ],
    },
    {
      id: "rehydrated",
      label: "Rehydrated",
      lines: [
        [
          { text: "I restored the note for " },
          { text: "Jane Doe", entity: "person" },
          { text: "." },
        ],
        [
          { text: "Reply to " },
          { text: "jane.doe@example.com", entity: "email" },
          { text: " after review." },
        ],
        [
          { text: "Keep SSN " },
          { text: "123-45-6789", entity: "ssn" },
          { text: " off the shared thread." },
        ],
      ],
    },
  ],
  footerNote: "Consistent token map stays in RAM only",
  footerMeta: "3 entities · 0 KB uploaded",
};

export const HOMEPAGE_TRUST_CARDS = [
  {
    title: "Strict zero-egress CSP",
    detail: "connect-src 'none'",
    body: "The /app workspace is served with a Content Security Policy that blocks outbound connections.",
    icon: "shield",
  },
  {
    title: "Isolated Web Worker vault",
    detail: "RAM-only vault",
    body: "Parsing and sanitization run off the UI thread. The token map stays in memory and is never written to disk.",
    icon: "vault",
  },
  {
    title: "Airplane Mode verified",
    detail: "Works offline",
    body: "After the first load, the workspace can keep sanitizing from a same-origin cache with the network turned off.",
    icon: "offline",
  },
] as const;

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
