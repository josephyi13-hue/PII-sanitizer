import { describe, expect, it } from "vitest";
import {
  buildOfflineSnapshot,
  formatNetworkStatus,
  formatServiceWorkerReadiness,
  readNetworkStatus,
  readServiceWorkerReadiness,
} from "../src/lib/offline.js";
import {
  buildServiceWorkerSource,
  collectPrecacheUrls,
} from "../src/lib/serviceWorkerSource.js";
import {
  documentEnforcesConnectSrcNone,
  probeConnectSrcNone,
  verifyZeroEgress,
  ZERO_EGRESS_PROBE_PATH,
} from "../src/lib/zeroEgress.js";

describe("offline and airplane mode helpers", () => {
  it("labels live online and airplane-mode states", () => {
    expect(readNetworkStatus(true)).toBe("online");
    expect(readNetworkStatus(false)).toBe("offline");
    expect(formatNetworkStatus("online")).toBe("Online");
    expect(formatNetworkStatus("offline")).toBe("Offline — Airplane Mode Active");
  });

  it("reports service worker offline-cache readiness", () => {
    expect(
      readServiceWorkerReadiness({
        supported: true,
        registered: true,
        controlling: true,
        cachedAppShell: true,
      }),
    ).toBe("ready");
    expect(formatServiceWorkerReadiness("ready")).toBe(
      "Offline cache ready for Airplane Mode",
    );

    const snapshot = buildOfflineSnapshot({
      online: false,
      supported: true,
      registered: true,
      controlling: true,
      cachedAppShell: true,
    });
    expect(snapshot.airplaneMode).toBe(true);
    expect(snapshot.networkLabel).toBe("Offline — Airplane Mode Active");
    expect(snapshot.serviceWorker).toBe("ready");
  });

  it("builds a cache-only service worker from the static manifest", () => {
    const urls = collectPrecacheUrls([
      "index.html",
      "app/index.html",
      "assets/app.js",
      "sw.js",
      "_headers",
    ]);
    expect(urls).toEqual(["/app/index.html", "/assets/app.js", "/index.html"]);

    const source = buildServiceWorkerSource(urls);
    expect(source).toContain("cache.addAll(PRECACHE_URLS)");
    expect(source).toContain("/app/index.html");
    expect(source).not.toMatch(/\bfetch\s*\(/);
    expect(source).not.toMatch(/https?:\/\//);
  });
});

describe("zero-egress verification logic", () => {
  it("treats a blocked probe as success and a completed probe as failure", async () => {
    const blocked = await probeConnectSrcNone(async (path) => {
      expect(path).toBe(ZERO_EGRESS_PROBE_PATH);
      throw new Error("Failed to fetch");
    });
    expect(blocked.blocked).toBe(true);

    const open = await probeConnectSrcNone(async () => ({ ok: true }));
    expect(open.blocked).toBe(false);
  });

  it("passes only when CSP blocks the probe and the local worker round-trip succeeds", async () => {
    const passed = await verifyZeroEgress({
      probe: async () => ({ blocked: true, detail: "blocked" }),
      localRoundTrip: async () => ({ ok: true, detail: "round-trip ok" }),
    });
    expect(passed.passed).toBe(true);
    expect(passed.summary).toMatch(/Zero-egress verified/);

    const failed = await verifyZeroEgress({
      probe: async () => ({ blocked: false, detail: "probe succeeded" }),
      localRoundTrip: async () => ({ ok: true, detail: "round-trip ok" }),
    });
    expect(failed.passed).toBe(false);

    expect(documentEnforcesConnectSrcNone("default-src 'self'; connect-src 'none'")).toBe(
      true,
    );
    const missingCsp = await verifyZeroEgress({
      probe: async () => ({ blocked: true, detail: "blocked" }),
      localRoundTrip: async () => ({ ok: true, detail: "round-trip ok" }),
      activeCsp: "default-src 'self'",
    });
    expect(missingCsp.passed).toBe(false);
  });
});
