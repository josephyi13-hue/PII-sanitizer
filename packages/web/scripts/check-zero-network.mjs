import { readdirSync, readFileSync, statSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const rootDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const distDir = path.join(rootDir, "dist");
const srcDir = path.join(rootDir, "src");

const FORBIDDEN_SOURCE = [
  /\bfetch\s*\(/,
  /\bXMLHttpRequest\b/,
  /\bnavigator\.sendBeacon\b/,
  /\blocalStorage\b/,
  /\bsessionStorage\b/,
  /\bindexedDB\b/,
  /https?:\/\//,
];

const FORBIDDEN_BUNDLE_ASSETS = [
  /fonts\.googleapis\.com/i,
  /fonts\.gstatic\.com/i,
  /cdn\.jsdelivr\.net/i,
  /unpkg\.com/i,
  /cdnjs\.cloudflare\.com/i,
  /<link[^>]+href=["']https?:\/\//i,
  /<script[^>]+src=["']https?:\/\//i,
];

const FETCH_ALLOWLIST = new Set([path.join(srcDir, "lib", "zeroEgress.ts")]);
const SCHEMA_ORG_ALLOWLIST = /https:\/\/schema\.org/g;
const SITEMAP_XMLNS_ALLOWLIST = /http:\/\/www\.sitemaps\.org\/schemas\/sitemap\/0\.9/g;
const DEFAULT_SITE_URL_ALLOWLIST = /https:\/\/pii-sanitizer-one\.vercel\.app/g;
const CANONICAL_LINK_ALLOWLIST = /<link rel="canonical" href="https?:\/\/[^"]+" \/>/g;

function walk(dir) {
  const entries = [];
  for (const name of readdirSync(dir)) {
    const fullPath = path.join(dir, name);
    if (statSync(fullPath).isDirectory()) {
      entries.push(...walk(fullPath));
    } else {
      entries.push(fullPath);
    }
  }
  return entries;
}

function fail(message) {
  console.error(message);
  process.exit(1);
}

function sourceForScan(file, contents) {
  return contents
    .replaceAll(SCHEMA_ORG_ALLOWLIST, "schema.org")
    .replaceAll(SITEMAP_XMLNS_ALLOWLIST, "sitemap-schema")
    .replaceAll(DEFAULT_SITE_URL_ALLOWLIST, "pii-sanitizer-one.vercel.app");
}

for (const file of walk(srcDir)) {
  if (!/\.(ts|tsx|css|html)$/.test(file)) {
    continue;
  }
  const contents = sourceForScan(file, readFileSync(file, "utf8"));
  for (const pattern of FORBIDDEN_SOURCE) {
    if (pattern.source === "\\bfetch\\s*\\(" && FETCH_ALLOWLIST.has(file)) {
      continue;
    }
    if (pattern.test(contents)) {
      fail(`Zero-network violation in ${path.relative(rootDir, file)}: ${pattern}`);
    }
  }
}

const appHtmlPath = path.join(rootDir, "app", "index.html");
const appHtml = readFileSync(appHtmlPath, "utf8");
for (const pattern of FORBIDDEN_SOURCE) {
  if (pattern.test(appHtml)) {
    fail(`Zero-network violation in app/index.html: ${pattern}`);
  }
}

try {
  statSync(distDir);
} catch {
  fail("Production bundle is missing. Run the web build before the zero-network check.");
}

const distFiles = walk(distDir);
if (distFiles.length === 0) {
  fail("Production bundle is empty.");
}

for (const file of distFiles) {
  const contents = readFileSync(file, "utf8").replaceAll(CANONICAL_LINK_ALLOWLIST, "");
  for (const pattern of FORBIDDEN_BUNDLE_ASSETS) {
    if (pattern.test(contents)) {
      fail(`External asset URL found in ${path.relative(rootDir, file)}: ${pattern}`);
    }
  }
}

const distAppHtml = path.join(distDir, "app", "index.html");
let builtHtml;
try {
  builtHtml = readFileSync(distAppHtml, "utf8");
} catch {
  fail("Production /app/index.html is missing.");
}

if (!builtHtml.includes("Content-Security-Policy") || !builtHtml.includes("connect-src 'none'")) {
  fail("Production /app HTML is missing the zero-network Content-Security-Policy.");
}
if (/frame-ancestors/i.test(builtHtml)) {
  fail("Production /app meta CSP must not include frame-ancestors.");
}

for (const required of [
  "index.html",
  path.join("sanitize-pdf-for-chatgpt", "index.html"),
  path.join("redact-csv-docx-for-ai", "index.html"),
  path.join("guides", "redaction-vs-pseudonymization", "index.html"),
  path.join("guides", "sanitize-pdf-for-chatgpt", "index.html"),
  path.join("guides", "anonymize-csv-for-claude", "index.html"),
  "robots.txt",
  "sitemap.xml",
  "seo.css",
  "preview-tabs.js",
  "sw.js",
  "_headers",
]) {
  try {
    statSync(path.join(distDir, required));
  } catch {
    fail(`Production bundle is missing ${required}.`);
  }
}

console.log(`Zero-network check passed for ${distFiles.length} bundle files.`);
