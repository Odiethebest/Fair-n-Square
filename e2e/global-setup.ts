import { execFileSync } from "node:child_process";
import path from "node:path";
import { clerkSetup } from "@clerk/testing/playwright";
import type { FullConfig } from "@playwright/test";
import { readE2eEnv } from "./support/env";

/**
 * Runs once before the tests (#61). Playwright starts the web server first;
 * the app connects to the database only when a page asks for data, so
 * migrating here is in time.
 */
export default async function globalSetup(config: FullConfig): Promise<void> {
  const env = readE2eEnv();
  const root = path.dirname(config.configFile ?? "playwright.config.ts");

  migrate(root, env.E2E_DATABASE_URL);

  // Fetches a Testing Token, so Clerk's bot protection lets the browser
  // through, and puts it in process.env, which the test workers inherit.
  await clerkSetup({
    publishableKey: env.E2E_CLERK_PUBLISHABLE_KEY,
    secretKey: env.E2E_CLERK_SECRET_KEY,
    dotenv: false,
  });
}

/**
 * `prisma migrate deploy` on the E2E database with the local Prisma CLI and
 * only the variables it needs, as tests/integration/global-setup.ts does.
 * Applied migrations are skipped, so a second run changes nothing.
 */
function migrate(root: string, databaseUrl: string): void {
  const cli = path.join(root, "node_modules", "prisma", "build", "index.js");
  execFileSync(process.execPath, [cli, "migrate", "deploy"], {
    cwd: root,
    stdio: ["ignore", "ignore", "inherit"],
    env: {
      PATH: process.env.PATH,
      HOME: process.env.HOME,
      NODE_ENV: "test",
      PRISMA_HIDE_UPDATE_MESSAGE: "1",
      DATABASE_URL_UNPOOLED: databaseUrl,
    },
  });
}
