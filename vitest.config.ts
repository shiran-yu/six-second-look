import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    include: ["tests/convex/**/*.test.ts"],
    environment: "edge-runtime",
    silent: "passed-only", // the tests make partners fail on purpose, and that reads like a real fault
    testTimeout: 20_000, // one test takes 3 seconds on an idle machine
    server: { deps: { inline: ["convex-test"] } },
  },
});
