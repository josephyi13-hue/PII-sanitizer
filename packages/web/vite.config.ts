import { mkdirSync, readdirSync, statSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import react from "@vitejs/plugin-react";
import { defineConfig, loadEnv, type Plugin } from "vite";
import { APP_CSP_HEADER, injectAppMetaCsp } from "./src/lib/csp.js";
import {
  buildServiceWorkerSource,
  collectPrecacheUrls,
} from "./src/lib/serviceWorkerSource.js";
import {
  findSeoPage,
  renderAllSeoPages,
  renderRobotsTxt,
  renderSitemapXml,
  resolveSiteUrl,
} from "./src/seo/render.js";

const rootDir = path.dirname(fileURLToPath(import.meta.url));
const distDir = path.join(rootDir, "dist");

function walk(dir: string): string[] {
  const entries: string[] = [];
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

function writeSeoArtifacts(targetDir: string, siteUrl: string | undefined): void {
  for (const page of renderAllSeoPages()) {
    const fullPath = path.join(targetDir, page.filePath);
    mkdirSync(path.dirname(fullPath), { recursive: true });
    writeFileSync(fullPath, page.html);
  }
  writeFileSync(path.join(targetDir, "robots.txt"), renderRobotsTxt(siteUrl));
  writeFileSync(path.join(targetDir, "sitemap.xml"), renderSitemapXml(siteUrl));
}

function seoAndOfflinePlugin(siteUrl: string | undefined): Plugin {
  return {
    name: "pii-sanitizer-seo-offline",
    configureServer(server) {
      server.middlewares.use((req, res, next) => {
        const url = req.url?.split("?")[0] ?? "/";
        if (url === "/app") {
          req.url = "/app/index.html";
          next();
          return;
        }

        const page = findSeoPage(url);
        if (!page) {
          next();
          return;
        }

        res.statusCode = 200;
        res.setHeader("Content-Type", "text/html; charset=utf-8");
        res.end(renderAllSeoPages().find((entry) => entry.path === page.path)?.html ?? "");
      });
    },
    configurePreviewServer(server) {
      server.middlewares.use((req, res, next) => {
        const url = req.url?.split("?")[0] ?? "/";
        if (url === "/app" || url.startsWith("/app/")) {
          res.setHeader("Content-Security-Policy", APP_CSP_HEADER);
        }
        if (url === "/app") {
          req.url = "/app/index.html";
        } else if (url === "/sanitize-pdf-for-chatgpt") {
          req.url = "/sanitize-pdf-for-chatgpt/index.html";
        } else if (url === "/redact-csv-docx-for-ai") {
          req.url = "/redact-csv-docx-for-ai/index.html";
        }
        next();
      });
    },
    transformIndexHtml: {
      order: "pre",
      handler(html, context) {
        if (context.server) {
          return html;
        }
        if (context.filename.endsWith(`${path.sep}app${path.sep}index.html`)) {
          return injectAppMetaCsp(html);
        }
        return html;
      },
    },
    closeBundle() {
      writeSeoArtifacts(distDir, siteUrl);
      const relativeFiles = walk(distDir).map((file) => path.relative(distDir, file));
      const swSource = buildServiceWorkerSource(collectPrecacheUrls(relativeFiles));
      writeFileSync(path.join(distDir, "sw.js"), swSource);
    },
  };
}

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, rootDir, "");
  const siteUrl = resolveSiteUrl({
    SITE_URL: process.env.SITE_URL ?? env.SITE_URL,
    VITE_SITE_URL: process.env.VITE_SITE_URL ?? env.VITE_SITE_URL,
  });

  return {
    plugins: [react(), seoAndOfflinePlugin(siteUrl)],
    appType: "mpa",
    resolve: {
      alias: {
        "@pii-sanitizer/core": path.resolve(rootDir, "../core/src/index.ts"),
      },
    },
    worker: {
      format: "es",
    },
    build: {
      sourcemap: false,
      assetsInlineLimit: 0,
      rollupOptions: {
        input: {
          app: path.resolve(rootDir, "app/index.html"),
        },
      },
    },
  };
});
