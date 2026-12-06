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
  // Stryker's sandbox. It's deleted after a run; .gitignore, ESLint, and
  // tsconfig.json ignore it in case a run is interrupted.
  tempDirName: ".stryker-tmp",
};

export default config;
