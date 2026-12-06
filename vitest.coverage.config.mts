import { defineConfig } from "vitest/config";

// Unit and integration tests in one run, with coverage of the code they
// test. Each project keeps its own config (the integration one needs
// TEST_DATABASE_URL). The UI in src/app is left to the E2E tests, and the
// generated Prisma client is outside the measured folders.
export default defineConfig({
  test: {
    projects: [
      { extends: "./vitest.config.mts", test: { name: "unit" } },
      {
        extends: "./vitest.integration.config.mts",
        test: { name: "integration" },
      },
    ],
    coverage: {
      provider: "v8",
      include: ["src/domain/**/*.ts", "src/server/**/*.ts", "src/lib/**/*.ts"],
      exclude: ["**/*.test.ts"],
      reporter: ["text", "html", "json-summary"],
      reportsDirectory: "coverage",
      thresholds: { lines: 70 },
    },
  },
});
