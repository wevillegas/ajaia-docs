import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    include: ["test/**/*.test.ts"],
    // Tests hit the real (remote) database, so allow for network latency.
    testTimeout: 30_000,
    hookTimeout: 120_000,
    reporters: ["verbose"],
  },
});
