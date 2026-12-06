import { PrismaNeon } from "@prisma/adapter-neon";
import { PrismaPg } from "@prisma/adapter-pg";

type Env = Record<string, string | undefined>;

/**
 * The Prisma driver adapter for DATABASE_URL. Production and development use
 * Neon's pooled connection over WebSockets, with DATABASE_ADAPTER unset. The
 * E2E tests (#61) set it to `pg` to reach a plain Postgres over TCP, which
 * Neon's adapter can't. Errors name the variable, never the URL: it holds a
 * password.
 */
export function databaseAdapter(env: Env): PrismaNeon | PrismaPg {
  const connectionString = env.DATABASE_URL;
  if (!connectionString) {
    throw new Error(
      "DATABASE_URL is not set. Copy .env.example to .env and fill it in.",
    );
  }
  const adapter = env.DATABASE_ADAPTER;
  if (adapter === undefined) {
    return new PrismaNeon({ connectionString });
  }
  if (adapter === "pg") {
    return new PrismaPg({ connectionString });
  }
  throw new Error(
    'DATABASE_ADAPTER must be unset (Neon) or "pg" (plain Postgres, for E2E tests).',
  );
}
