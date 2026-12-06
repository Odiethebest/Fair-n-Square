import { PrismaNeon } from "@prisma/adapter-neon";

type Env = Record<string, string | undefined>;

/** Stub for the RED step (#61): always Neon. */
export function databaseAdapter(env: Env): PrismaNeon {
  return new PrismaNeon({ connectionString: env.DATABASE_URL });
}
