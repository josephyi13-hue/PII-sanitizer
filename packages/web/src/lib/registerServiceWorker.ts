export const APP_SERVICE_WORKER_URL = "/sw.js";
export const APP_SHELL_CACHE_URL = "/app/index.html";

export async function registerAppServiceWorker(): Promise<ServiceWorkerRegistration | null> {
  if (!("serviceWorker" in navigator)) {
    return null;
  }

  try {
    return await navigator.serviceWorker.register(APP_SERVICE_WORKER_URL, {
      scope: "/",
    });
  } catch {
    return null;
  }
}

export async function readOfflineCacheReady(): Promise<boolean> {
  if (!("caches" in window)) {
    return false;
  }

  try {
    const cached = await caches.match(APP_SHELL_CACHE_URL);
    return Boolean(cached);
  } catch {
    return false;
  }
}
