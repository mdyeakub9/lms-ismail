import type { NextConfig } from "next";

// REQ-LND-015: headers for every answer. The Content-Security-Policy has a new
// nonce for each page view, so it is set in src/proxy.ts.
const securityHeaders = [
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "X-Frame-Options", value: "DENY" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  { key: "Strict-Transport-Security", value: "max-age=63072000; includeSubDomains; preload" },
  { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=()" },
  { key: "Cross-Origin-Opener-Policy", value: "same-origin" },
];

const nextConfig: NextConfig = {
  // Only in the production image (docker/Dockerfile): a server with just the files it needs.
  ...(process.env.NEXT_OUTPUT === "standalone" ? { output: "standalone" as const } : {}),
  poweredByHeader: false,
  transpilePackages: ["@lms/ui"],
  // `next dev` would write an AGENTS.md here; the rules of this repo live in CLAUDE.md.
  agentRules: false,
  experimental: { agentUpgrade: false },
  productionBrowserSourceMaps: false,
  async headers() {
    return [{ source: "/:path*", headers: securityHeaders }];
  },
};

export default nextConfig;
