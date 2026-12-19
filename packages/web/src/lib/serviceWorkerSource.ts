export const SERVICE_WORKER_CACHE_NAME = "pii-sanitizer-static-v1";

export function buildServiceWorkerSource(precacheUrls: readonly string[]): string {
  const urls = [...new Set(precacheUrls)].sort();

  return `/* Local-only precache worker. Caches same-origin static assets and never opens a network fallback. */
const CACHE_NAME = ${JSON.stringify(SERVICE_WORKER_CACHE_NAME)};
const PRECACHE_URLS = ${JSON.stringify(urls, null, 2)};

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => cache.addAll(PRECACHE_URLS)).then(() => self.skipWaiting()),
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(keys.filter((key) => key !== CACHE_NAME).map((key) => caches.delete(key))),
    ).then(() => self.clients.claim()),
  );
});

self.addEventListener("fetch", (event) => {
  const request = event.request;
  if (request.method !== "GET") {
    return;
  }

  const url = new URL(request.url);
  if (url.origin !== self.location.origin) {
    return;
  }

  event.respondWith(respondFromCache(request, url));
});

function candidatePaths(url) {
  const paths = [url.pathname];
  if (url.pathname === "/" || url.pathname === "") {
    paths.push("/index.html");
  }
  if (url.pathname === "/app" || url.pathname === "/app/") {
    paths.push("/app/index.html");
  }
  if (!url.pathname.endsWith("/") && !url.pathname.split("/").pop().includes(".")) {
    paths.push(url.pathname + "/index.html");
    paths.push(url.pathname + "/");
  }
  if (url.pathname.endsWith("/")) {
    paths.push(url.pathname + "index.html");
  }
  return paths;
}

async function respondFromCache(request, url) {
  const cached = await caches.match(request);
  if (cached) {
    return cached;
  }

  for (const candidate of candidatePaths(url)) {
    const match = await caches.match(candidate);
    if (match) {
      return match;
    }
  }

  if (request.mode === "navigate" && (url.pathname === "/app" || url.pathname.startsWith("/app/"))) {
    const appShell = await caches.match("/app/index.html");
    if (appShell) {
      return appShell;
    }
  }

  return Response.error();
}
`;
}

export function collectPrecacheUrls(distRelativePaths: readonly string[]): string[] {
  const urls = new Set<string>();

  for (const relativePath of distRelativePaths) {
    const normalized = relativePath.replaceAll("\\", "/").replace(/^\/+/, "");
    if (
      !normalized ||
      normalized === "sw.js" ||
      normalized === "_headers" ||
      normalized.endsWith(".map")
    ) {
      continue;
    }
    urls.add(`/${normalized}`);
  }

  return [...urls].sort();
}
