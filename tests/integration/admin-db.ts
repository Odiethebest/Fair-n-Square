import { PrismaPg } from "@prisma/adapter-pg";
import { Prisma, PrismaClient } from "@/generated/prisma";
import { assertTestSchemaName, quoteIdent } from "./test-schema";

/** A client on the test database's default schema, for schema DDL and catalog reads. */
export function adminClient(url: string): PrismaClient {
  return new PrismaClient({
    adapter: new PrismaPg({ connectionString: url }),
  });
}

export async function createSchema(
  client: PrismaClient,
  schema: string,
): Promise<void> {
  const name = quoteIdent(assertTestSchemaName(schema));
  await client.$executeRaw`CREATE SCHEMA ${Prisma.raw(name)}`;
}

/**
 * Drops the run's schema without CASCADE: its tables (in one statement, so
 * their foreign keys don't need it), then its enum types, then the schema.
 * Anything outside the schema that depended on them makes this fail rather
 * than be dropped.
 */
export async function dropSchema(
  client: PrismaClient,
  schema: string,
): Promise<void> {
  const name = quoteIdent(assertTestSchemaName(schema));
  const tables = await client.$queryRaw<{ name: string }[]>`
    SELECT tablename AS name FROM pg_tables WHERE schemaname = ${schema}`;
  const types = await client.$queryRaw<{ name: string }[]>`
    SELECT t.typname AS name FROM pg_type t
    JOIN pg_namespace n ON n.oid = t.typnamespace
    WHERE n.nspname = ${schema} AND t.typtype = 'e'`;

  const qualified = (rows: { name: string }[]) =>
    rows.map((row) => `${name}.${quoteIdent(row.name)}`).join(", ");

  const statements: Prisma.PrismaPromise<number>[] = [];
  if (tables.length > 0) {
    statements.push(
      client.$executeRaw`DROP TABLE ${Prisma.raw(qualified(tables))} RESTRICT`,
    );
  }
  if (types.length > 0) {
    statements.push(
      client.$executeRaw`DROP TYPE ${Prisma.raw(qualified(types))} RESTRICT`,
    );
  }
  statements.push(client.$executeRaw`DROP SCHEMA ${Prisma.raw(name)} RESTRICT`);
  await client.$transaction(statements);
}
