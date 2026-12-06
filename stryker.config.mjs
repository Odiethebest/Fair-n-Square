// @ts-check
/**
 * Mutation testing of the domain rules (#66): `npm run test:mutation`.
 * Stryker changes src/domain one small edit at a time (a mutant) and runs the
 * unit tests against each; a mutant the tests don't fail on "survives".
 * The HTML report is in reports/mutation/ (gitignored).
 *
 * @type {import('@stryker-mutator/api/core').PartialStrykerOptions}
 */
const config = {
  testRunner: "vitest",
  vitest: { configFile: "vitest.config.mts" },
  mutate: ["src/domain/**/*.ts", "!src/domain/**/*.test.ts"],
  coverageAnalysis: "perTest",
  reporters: ["clear-text", "progress", "html"],
  htmlReporter: { fileName: "reports/mutation/index.html" },
  // The target is 80% (docs/claude/testing-strategy.md); below it the run fails.
  thresholds: { high: 90, low: 80, break: 80 },
  // Stryker copies the project into a sandbox and doesn't read .gitignore, so
  // by default the copy would include .env, .vercel/, .claude/, and
  // .playwright-mcp/. Copy only what the unit tests need (src/ includes the
  // generated Prisma client). node_modules is linked, not copied.
  ignorePatterns: [
    "/*",
    "!/src",
    "!/package.json",
    "!/tsconfig.json",
    "!/vitest.config.mts",
  ],
  // Remove the sandbox after a failed run too (Stryker keeps it by default).
  // An interrupted run can still leave it, so .gitignore, ESLint, and
  // tsconfig.json ignore it.
  cleanTempDir: "always",
  tempDirName: ".stryker-tmp",
};

export default config;
