import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "@/generated/prisma";
import { readE2eEnv } from "./env";

/**
 * A Prisma client on the E2E database, for setting up and cleaning up test
 * data. The app under test reaches the same database on its own.
 */
export function createE2eDb(): PrismaClient {
  return new PrismaClient({
    adapter: new PrismaPg({ connectionString: readE2eEnv().E2E_DATABASE_URL }),
  });
}
