import { fileURLToPath } from "node:url";
import { defineConfig } from "vitest/config";

export default defineConfig({
  resolve: {
    alias: { "@": fileURLToPath(new URL("./src", import.meta.url)) },
  },
  test: {
    environment: "node",
    // e2e/support holds the E2E tests' own helpers; Playwright runs only
    // e2e/**/*.spec.ts (playwright.config.ts).
    include: ["src/**/*.test.ts", "e2e/support/**/*.test.ts"],
  },
});
