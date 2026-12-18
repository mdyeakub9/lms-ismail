import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    // Integration tests share one test database and Redis; run files one at a time.
    fileParallelism: false,
    globalSetup: ["./src/test/global-setup.ts"],
    testTimeout: 20_000,
    hookTimeout: 60_000,
  },
});
