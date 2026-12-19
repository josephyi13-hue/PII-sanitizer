# PII-sanitizer

100% client-side, zero-upload PII sanitizer. `packages/core` converts documents into pseudonymized LLM-ready Markdown and rehydrates tokens locally. `packages/web` ships the `/app` workspace plus pre-rendered landing pages.

## `packages/core`

Milestone 1 parsers (`pdf`, `docx`, `csv`) and Milestone 2 sanitizer/rehydrator.

## `packages/web`

Milestone 3 workspace and Milestone 4 CSP / SEO surface.

- `/app` is the Web Worker sanitizer. It is served with a zero-egress CSP (`connect-src 'none'`), a local precache Service Worker, and an Airplane Mode / Verify Zero-Egress panel.
- `/`, `/sanitize-pdf-for-chatgpt`, and `/redact-csv-docx-for-ai` are static HTML landing pages with unique metadata, JSON-LD, `robots.txt`, and `sitemap.xml`.

```bash
npm install
npx tsc --noEmit
npx vitest run
npm run build
npm run dev
```
