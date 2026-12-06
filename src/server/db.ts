import { PrismaClient } from "@/generated/prisma";
import { databaseAdapter } from "@/server/db-adapter";

const globalForPrisma = globalThis as unknown as { prisma?: PrismaClient };

function createPrismaClient(): PrismaClient {
  return new PrismaClient({ adapter: databaseAdapter(process.env) });
}

/**
 * The shared Prisma client, using Neon's pooled connection over WebSockets
 * (or plain Postgres over TCP when DATABASE_ADAPTER=pg, for E2E tests; see
 * db-adapter.ts). Only code in src/server may import it. Outside production
 * the client is cached on globalThis so hot reloads don't open a new pool
 * each time.
 */
export const db = globalForPrisma.prisma ?? createPrismaClient();

if (process.env.NODE_ENV !== "production") {
  globalForPrisma.prisma = db;
}
