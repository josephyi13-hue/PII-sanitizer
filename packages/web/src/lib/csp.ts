export const APP_CSP_DIRECTIVES = [
  "default-src 'self'",
  "script-src 'self'",
  "style-src 'self'",
  "img-src 'self' data: blob:",
  "font-src 'self'",
  "connect-src 'none'",
  "worker-src 'self' blob:",
  "object-src 'none'",
  "base-uri 'none'",
  "form-action 'none'",
] as const;

export const APP_CSP_META = APP_CSP_DIRECTIVES.join("; ");

export const APP_CSP_HEADER = [...APP_CSP_DIRECTIVES, "frame-ancestors 'none'"].join("; ");

export const REQUIRED_APP_CSP_DIRECTIVES = [
  "default-src 'self'",
  "connect-src 'none'",
  "script-src 'self'",
  "worker-src 'self' blob:",
  "img-src 'self' data: blob:",
  "object-src 'none'",
  "base-uri 'none'",
  "form-action 'none'",
] as const;

export function injectAppMetaCsp(html: string): string {
  if (html.includes('http-equiv="Content-Security-Policy"')) {
    return html;
  }

  return html.replace(
    "<head>",
    `<head>\n    <meta http-equiv="Content-Security-Policy" content="${APP_CSP_META}" />`,
  );
}

export function metaCspHasFrameAncestorsWarning(html: string): boolean {
  const match = html.match(
    /<meta\s+http-equiv=["']Content-Security-Policy["']\s+content=["']([^"']+)["']/i,
  );
  if (!match?.[1]) {
    return false;
  }
  return /(?:^|;)\s*frame-ancestors\b/i.test(match[1]);
}

export function policyIncludesDirective(policy: string, directive: string): boolean {
  return policy
    .split(";")
    .map((part) => part.trim())
    .includes(directive);
}
