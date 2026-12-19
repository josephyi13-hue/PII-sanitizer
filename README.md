# PII-sanitizer

100% client-side, zero-upload PII sanitizer. `packages/core` converts documents into pseudonymized LLM-ready Markdown and rehydrates tokens locally. `packages/web` is the browser workspace: parsing and sanitization run in a dedicated Web Worker.

## `packages/core`

Milestone 1 parsers (`pdf`, `docx`, `csv`) and Milestone 2 sanitizer/rehydrator.

## `packages/web`

Milestone 3 workspace. Drop or paste `.pdf`, `.docx`, `.csv`, `.txt`, or `.md`, toggle entity chips, maintain a custom deny-list, copy sanitized Markdown, and rehydrate LLM output against the in-memory vault. Session data is never written to `localStorage`, `sessionStorage`, or `IndexedDB`.

```bash
npm install
npm test
npm run typecheck
npm run build
npm run dev
```
