import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";

const eslintConfig = defineConfig([
  ...nextVitals,
  ...nextTs,
  // Override default ignores of eslint-config-next.
  globalIgnores([
    // Default ignores of eslint-config-next:
    ".next/**",
    "out/**",
    "build/**",
    "next-env.d.ts",
    "src/generated/**",
    // The HTML report from npm run test:coverage (#63).
    "coverage/**",
    // Playwright's E2E output (#61).
    "playwright-report/**",
    "test-results/**",
    "blob-report/**",
    // Stryker's report and sandbox (#66).
    "reports/**",
    ".stryker-tmp/**",
  ]),
]);

export default eslintConfig;
