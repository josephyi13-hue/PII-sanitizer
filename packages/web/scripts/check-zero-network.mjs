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

for (const file of walk(srcDir)) {
  if (!/\.(ts|tsx|css|html)$/.test(file)) {
    continue;
  }
  const contents = readFileSync(file, "utf8");
  for (const pattern of FORBIDDEN_SOURCE) {
    if (pattern.test(contents)) {
      fail(`Zero-network violation in ${path.relative(rootDir, file)}: ${pattern}`);
    }
  }
}

const htmlPath = path.join(rootDir, "index.html");
const html = readFileSync(htmlPath, "utf8");
for (const pattern of FORBIDDEN_SOURCE) {
  if (pattern.test(html)) {
    fail(`Zero-network violation in index.html: ${pattern}`);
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
  const contents = readFileSync(file, "utf8");
  for (const pattern of FORBIDDEN_BUNDLE_ASSETS) {
    if (pattern.test(contents)) {
      fail(`External asset URL found in ${path.relative(rootDir, file)}: ${pattern}`);
    }
  }
}

const distHtml = distFiles.find((file) => file.endsWith("index.html"));
if (!distHtml) {
  fail("Production index.html is missing.");
}

const builtHtml = readFileSync(distHtml, "utf8");
if (!builtHtml.includes("Content-Security-Policy") || !builtHtml.includes("connect-src 'none'")) {
  fail("Production HTML is missing the zero-network Content-Security-Policy.");
}

console.log(`Zero-network check passed for ${distFiles.length} bundle files.`);
