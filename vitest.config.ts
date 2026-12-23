import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    include: ["tests/convex/**/*.test.ts"],
    environment: "edge-runtime",
    testTimeout: 20_000, // one test takes 3 seconds on an idle machine
    server: { deps: { inline: ["convex-test"] } },
  },
});
