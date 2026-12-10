import { defineConfig, devices } from "@playwright/test";
import { config as loadDotenv } from "dotenv";
import { assertTestClerkInstance, readE2eEnv } from "./e2e/support/env";
import {
  installConsoleRedaction,
  installOutputRedaction,
} from "./e2e/support/redact-logs";

// CI logs are public, and @clerk/testing logs request URLs that carry Clerk
// tokens when a test ends with a request in flight. This file loads in the
// runner and in every test worker, so mask them in both before anything logs.
// The reporter prints a failed test's error, which can hold such a URL, with
// process.stdout.write rather than console, so both streams are wrapped too.
installConsoleRedaction();
installOutputRedaction(process.stdout);
installOutputRedaction(process.stderr);

/**
 * E2E tests (#61): `npm run test:e2e`. Playwright builds the app and starts
 * it on its own port against E2E_DATABASE_URL (a plain Postgres, through
 * Prisma's pg adapter), signed in to the E2E Clerk instance. Each test makes
 * and deletes its own data. Design: docs/explore/61-e2e.md.
 */

// Variables already set win over .env, as with Next.js and Prisma.
loadDotenv({ quiet: true });
const env = readE2eEnv();

// @clerk/testing reads Clerk's usual variable names, so the E2E instance's
// keys go under them, replacing any app keys .env loaded. The server below
// gets the same keys. Playwright loads this file again in each test worker,
// which inherits the replaced keys, so the check against the app's own keys
// runs once, in the first load, before they are replaced.
const clerkEnv = {
  NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY: env.E2E_CLERK_PUBLISHABLE_KEY,
  CLERK_SECRET_KEY: env.E2E_CLERK_SECRET_KEY,
};
if (process.env.E2E_CLERK_KEYS_IN_PLACE !== "1") {
  assertTestClerkInstance(env, process.env);
  Object.assign(process.env, clerkEnv, { E2E_CLERK_KEYS_IN_PLACE: "1" });
}

const PORT = 3100;
const BASE_URL = `http://localhost:${PORT}`;

export default defineConfig({
  testDir: "./e2e",
  // Only specs: e2e/support/*.test.ts are Vitest unit tests (`npm test`).
  testMatch: "**/*.spec.ts",
  globalSetup: "./e2e/global-setup.ts",
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  // One app, one database: tests run one at a time.
  workers: 1,
  // No HTML report in CI: it records @clerk/testing's request URLs, tokens
  // included, and e2e.yml would publish it. Local runs keep it.
  reporter: process.env.CI
    ? [["list"]]
    : [["list"], ["html", { open: "never" }]],
  use: {
    baseURL: BASE_URL,
    // No traces or videos: a trace records cookies and network calls,
    // including Clerk's client cookie and the testing token, and any
    // signed-in GitHub user can download a CI artifact.
    trace: "off",
    video: "off",
    screenshot: "only-on-failure",
  },
  projects: [
    {
      name: "chromium",
      use: { ...devices["Desktop Chrome"] },
    },
  ],
  webServer: {
    // A production build on a port of its own, never a running `npm run dev`
    // (which uses the Neon database).
    command: `npm run build && npm run start -- --port ${PORT}`,
    url: BASE_URL,
    reuseExistingServer: false,
    timeout: 300_000,
    env: {
      DATABASE_URL: env.E2E_DATABASE_URL,
      DATABASE_ADAPTER: "pg",
      ...clerkEnv,
    },
  },
});
