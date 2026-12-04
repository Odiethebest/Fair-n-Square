/**
 * Pure helpers for the integration test schema. Every identifier that goes
 * into generated SQL passes through quoteIdent, and the run's schema name
 * must also match the test pattern, so nothing outside a test schema is named.
 */

const IDENTIFIER = /^[A-Za-z_][A-Za-z0-9_]{0,62}$/;
const TEST_SCHEMA = /^it_\d{14}_[0-9a-f]{8}$/;

/** Reads only TEST_DATABASE_URL; the app's own URLs never stand in for it. */
export function requireTestDatabaseUrl(
  env: Record<string, string | undefined>,
): string {
  const url = env.TEST_DATABASE_URL;
  if (!url) {
    throw new Error(
      "TEST_DATABASE_URL is not set. Point it at a plain Postgres used only for tests; see .env.example.",
    );
  }
  return url;
}

/** it_<yyyymmddhhmmss>_<8 hex>, from a UTC time and 8 random hex digits. */
export function newSchemaName(now: Date, randomHex: string): string {
  const stamp = now
    .toISOString()
    .replace(/\.\d{3}Z$/, "")
    .replace(/\D/g, "");
  return assertTestSchemaName(`it_${stamp}_${randomHex}`);
}

export function assertTestSchemaName(name: string): string {
  if (!TEST_SCHEMA.test(name)) {
    throw new Error(`Not an integration test schema name: ${name}`);
  }
  return name;
}

/** Double-quotes a plain identifier; anything else is refused. */
export function quoteIdent(name: string): string {
  if (!IDENTIFIER.test(name)) {
    throw new Error(`Refusing unsafe SQL identifier: ${name}`);
  }
  return `"${name}"`;
}

/** The URL with its `schema` search parameter set, for the Prisma CLI. */
export function withSchema(url: string, schema: string): string {
  const parsed = new URL(url);
  parsed.searchParams.set("schema", assertTestSchemaName(schema));
  return parsed.toString();
}
