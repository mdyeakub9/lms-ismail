// REQ-ADM-013: security headers for the Admin portal. Used by `vite preview`
// here, and the production web server must send the same headers.

export function securityHeaders(apiUrl: string, options: { csp: boolean } = { csp: true }): Record<string, string> {
  const apiOrigin = new URL(apiUrl).origin;
  const csp = [
    "default-src 'self'",
    "script-src 'self'",
    "style-src 'self'",
    "img-src 'self' data:",
    "font-src 'self'",
    `connect-src 'self' ${apiOrigin}`,
    // The only frame allowed: the YouTube privacy-enhanced player for course review (REQ-ADM-021).
    "frame-src https://www.youtube-nocookie.com",
    "object-src 'none'",
    "base-uri 'none'",
    "form-action 'self'",
    "frame-ancestors 'none'",
  ].join("; ");
  return {
    ...(options.csp ? { "Content-Security-Policy": csp } : {}),
    "X-Frame-Options": "DENY",
    "X-Content-Type-Options": "nosniff",
    "Referrer-Policy": "no-referrer",
    "Strict-Transport-Security": "max-age=31536000; includeSubDomains",
    "Permissions-Policy": "camera=(), microphone=(), geolocation=()",
    "Cross-Origin-Opener-Policy": "same-origin",
  };
}
