import { execFileSync } from "node:child_process";
import { randomBytes } from "node:crypto";
import { createRequire } from "node:module";
import path from "node:path";
import { fileURLToPath } from "node:url";
import type { TestProject } from "vitest/node";
import { adminClient, createSchema, dropSchema } from "./admin-db";
import {
  newSchemaName,
  requireTestDatabaseUrl,
  withSchema,
} from "./test-schema";

/**
 * Creates one disposable schema for the run, applies the real migrations to
 * it with the locally installed Prisma CLI, and drops it afterwards. Only a
 * schema this run created is ever dropped.
 */
export default async function setup(project: TestProject) {
  const url = requireTestDatabaseUrl(process.env);
  const schema = newSchemaName(new Date(), randomBytes(4).toString("hex"));

  let created = false;
  const admin = adminClient(url);
  try {
    await createSchema(admin, schema);
    created = true;
    migrate(url, schema);
  } catch (error) {
    if (created) {
      await dropSchema(admin, schema);
    }
    throw error;
  } finally {
    await admin.$disconnect();
  }

  project.provide("testDatabaseUrl", url);
  project.provide("testSchema", schema);

  return async () => {
    const client = adminClient(url);
    try {
      await dropSchema(client, schema);
    } finally {
      await client.$disconnect();
    }
  };
}

/** Runs `prisma migrate deploy` with only the variables it needs. */
function migrate(url: string, schema: string): void {
  const require = createRequire(import.meta.url);
  const cli = path.join(
    path.dirname(require.resolve("prisma/package.json")),
    "build/index.js",
  );
  execFileSync(process.execPath, [cli, "migrate", "deploy"], {
    // The project root, where prisma.config.ts lives, whatever the caller's cwd.
    cwd: path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../.."),
    stdio: ["ignore", "ignore", "inherit"],
    env: {
      PATH: process.env.PATH,
      HOME: process.env.HOME,
      NODE_ENV: "test",
      PRISMA_HIDE_UPDATE_MESSAGE: "1",
      DATABASE_URL_UNPOOLED: withSchema(url, schema),
    },
  });
}
