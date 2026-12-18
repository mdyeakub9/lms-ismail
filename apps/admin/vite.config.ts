import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";

export default defineConfig({
  plugins: [react()],
  build: {
    // Never ship source maps to the public (they expose source code).
    sourcemap: false,
  },
});
