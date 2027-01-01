import react from "@vitejs/plugin-react";
import { defineConfig, loadEnv } from "vite";
import { securityHeaders } from "./security-headers.js";

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), "VITE_");
  const apiUrl = env.VITE_API_URL ?? "http://localhost:4000";
  const filesUrl = env.VITE_FILES_URL ?? "http://127.0.0.1:8333/lms-files/";
  return {
    plugins: [react()],
    // The dev server needs inline scripts for hot reload, so the strict CSP is
    // sent by `vite preview` (the built files) and by production.
    server: { headers: securityHeaders(apiUrl, filesUrl, { csp: false }) },
    preview: { headers: securityHeaders(apiUrl, filesUrl) },
    build: {
      // Never ship source maps to the public (they expose source code).
      sourcemap: false,
    },
  };
});
