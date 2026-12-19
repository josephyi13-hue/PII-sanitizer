import { useCallback, useEffect, useState } from "react";
import {
  buildOfflineSnapshot,
  type OfflineSnapshot,
} from "./lib/offline.js";
import {
  readOfflineCacheReady,
  registerAppServiceWorker,
} from "./lib/registerServiceWorker.js";
import { SanitizerWorkerClient } from "./lib/workerClient.js";
import {
  probeConnectSrcNone,
  readDocumentCsp,
  verifyZeroEgress,
  type ZeroEgressReport,
} from "./lib/zeroEgress.js";
import { DEFAULT_SESSION_OPTIONS } from "./worker/protocol.js";

const CANARY_EMAIL = "jane.canary@example.com";

async function runLocalWorkerRoundTrip(): Promise<{ ok: boolean; detail: string }> {
  const client = new SanitizerWorkerClient();
  try {
    const sanitized = await client.processText(
      `Contact ${CANARY_EMAIL} before Friday.`,
      DEFAULT_SESSION_OPTIONS,
    );
    if (sanitized.type !== "result") {
      return { ok: false, detail: "Local Worker sanitization did not return a result." };
    }
    if (
      !sanitized.payload.sanitized.includes("[EMAIL_1]") ||
      sanitized.payload.sanitized.includes(CANARY_EMAIL)
    ) {
      return { ok: false, detail: "Local Worker sanitization did not replace the canary email." };
    }

    const rehydrated = await client.rehydrate(sanitized.payload.sanitized, false);
    if (rehydrated.type !== "rehydrated" || !rehydrated.text.includes(CANARY_EMAIL)) {
      return { ok: false, detail: "Local Worker rehydration did not restore the canary email." };
    }

    return {
      ok: true,
      detail: "Local Worker sanitization and rehydration succeeded with no network traffic.",
    };
  } catch (caught) {
    return {
      ok: false,
      detail: caught instanceof Error ? caught.message : "Local Worker round-trip failed.",
    };
  } finally {
    client.dispose();
  }
}

export function OfflinePanel() {
  const [snapshot, setSnapshot] = useState<OfflineSnapshot>(() =>
    buildOfflineSnapshot({
      online: typeof navigator === "undefined" ? true : navigator.onLine,
      supported: typeof navigator !== "undefined" && "serviceWorker" in navigator,
      registered: false,
      controlling: false,
      cachedAppShell: false,
    }),
  );
  const [checking, setChecking] = useState(false);
  const [report, setReport] = useState<ZeroEgressReport | null>(null);

  const refreshStatus = useCallback(async () => {
    const supported = "serviceWorker" in navigator;
    const registration = supported ? await navigator.serviceWorker.getRegistration("/") : undefined;
    const cachedAppShell = await readOfflineCacheReady();
    setSnapshot(
      buildOfflineSnapshot({
        online: navigator.onLine,
        supported,
        registered: Boolean(registration),
        controlling: Boolean(navigator.serviceWorker?.controller),
        cachedAppShell,
      }),
    );
  }, []);

  useEffect(() => {
    void registerAppServiceWorker().then(() => refreshStatus());

    const onNetworkChange = () => {
      void refreshStatus();
    };
    window.addEventListener("online", onNetworkChange);
    window.addEventListener("offline", onNetworkChange);
    navigator.serviceWorker?.addEventListener("controllerchange", onNetworkChange);

    return () => {
      window.removeEventListener("online", onNetworkChange);
      window.removeEventListener("offline", onNetworkChange);
      navigator.serviceWorker?.removeEventListener("controllerchange", onNetworkChange);
    };
  }, [refreshStatus]);

  const testZeroEgress = async () => {
    setChecking(true);
    try {
      const result = await verifyZeroEgress({
        probe: () => probeConnectSrcNone(),
        localRoundTrip: runLocalWorkerRoundTrip,
        activeCsp: readDocumentCsp(document),
      });
      setReport(result);
    } finally {
      setChecking(false);
      void refreshStatus();
    }
  };

  return (
    <section className="panel offline-panel">
      <div className="row spread">
        <h2>Offline / Airplane Mode</h2>
        <span className={`status-pill${snapshot.airplaneMode ? " is-offline" : ""}`}>
          {snapshot.networkLabel}
        </span>
      </div>
      <p className="muted">{snapshot.serviceWorkerLabel}</p>

      <div className="verify-panel">
        <h3>Verify Zero-Egress</h3>
        <p className="muted">
          Confirms the workspace CSP blocks an outbound probe and that local Worker
          sanitization plus rehydration still succeed.
        </p>
        <button type="button" onClick={() => void testZeroEgress()} disabled={checking}>
          {checking ? "Testing Zero-Egress…" : "Test Zero-Egress"}
        </button>
        {report ? (
          <div className={report.passed ? "status" : "error"} role="status">
            <p>{report.summary}</p>
            <ul>
              {report.details.map((detail) => (
                <li key={detail}>{detail}</li>
              ))}
            </ul>
          </div>
        ) : null}
      </div>
    </section>
  );
}
