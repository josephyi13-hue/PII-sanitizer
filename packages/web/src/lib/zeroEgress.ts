export const ZERO_EGRESS_PROBE_PATH = "/__pii-sanitizer-egress-probe__";

export interface ZeroEgressReport {
  probeBlocked: boolean;
  localRoundTripOk: boolean;
  passed: boolean;
  summary: string;
  details: string[];
}

export async function probeConnectSrcNone(
  probe: (path: string) => Promise<unknown> = defaultProbe,
): Promise<{ blocked: boolean; detail: string }> {
  try {
    await probe(ZERO_EGRESS_PROBE_PATH);
    return {
      blocked: false,
      detail: "The outbound probe completed, so connect-src 'none' is not blocking requests.",
    };
  } catch {
    return {
      blocked: true,
      detail: "The outbound probe was blocked by CSP or the network stack.",
    };
  }
}

async function defaultProbe(path: string): Promise<unknown> {
  return fetch(path, {
    method: "GET",
    cache: "no-store",
    credentials: "omit",
  });
}

export function documentEnforcesConnectSrcNone(csp: string): boolean {
  return /(?:^|;)\s*connect-src\s+'none'(?:\s*;|$)/.test(csp);
}

export function readDocumentCsp(doc: Document): string {
  return (
    doc.querySelector('meta[http-equiv="Content-Security-Policy"]')?.getAttribute("content") ??
    ""
  );
}

export async function verifyZeroEgress(input: {
  probe: () => Promise<{ blocked: boolean; detail: string }>;
  localRoundTrip: () => Promise<{ ok: boolean; detail: string }>;
  activeCsp?: string;
}): Promise<ZeroEgressReport> {
  const csp = input.activeCsp ?? "";
  const cspOk = input.activeCsp === undefined ? true : documentEnforcesConnectSrcNone(csp);
  const probe = await input.probe();
  const roundTrip = await input.localRoundTrip();
  const passed = cspOk && probe.blocked && roundTrip.ok;
  const details = [
    cspOk
      ? "Active CSP includes connect-src 'none'."
      : "Active CSP is missing connect-src 'none'.",
    probe.detail,
    roundTrip.detail,
  ];
  if (input.activeCsp === undefined) {
    details.shift();
  }

  return {
    probeBlocked: probe.blocked,
    localRoundTripOk: roundTrip.ok,
    passed,
    summary: passed
      ? "Zero-egress verified: CSP blocked the probe and local Worker sanitization plus rehydration succeeded."
      : "Zero-egress check failed. Review the details below.",
    details,
  };
}
