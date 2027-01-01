// REQ-LND-015: scripts run only with this page view's nonce.
// `filesUrl` is the address of our uploaded pictures on the API; empty without uploads.
export function contentSecurityPolicy(nonce: string, dev: boolean, filesUrl?: string): string {
  // With its path: nothing else of the API can be loaded as a picture (REQ-LND-070).
  const files = filesUrl ? ` ${new URL(filesUrl.endsWith("/") ? filesUrl : `${filesUrl}/`).href}` : "";
  return [
    "default-src 'self'",
    // The development server needs eval and inline styles; production allows neither.
    `script-src 'self' 'nonce-${nonce}' 'strict-dynamic'${dev ? " 'unsafe-eval'" : ""}`,
    `style-src 'self'${dev ? " 'unsafe-inline'" : ""}`,
    `img-src 'self' data:${files}`,
    "font-src 'self'",
    `connect-src 'self'${dev ? " ws:" : ""}`,
    "object-src 'none'",
    // The only frame allowed: YouTube's privacy-enhanced player for review videos (REQ-LND-018).
    "frame-src https://www.youtube-nocookie.com",
    "base-uri 'none'",
    "form-action 'self'",
    "frame-ancestors 'none'",
  ].join("; ");
}
