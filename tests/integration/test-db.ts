import { PrismaPg } from "@prisma/adapter-pg";
import { inject } from "vitest";
import { Prisma, PrismaClient } from "@/generated/prisma";
import { assertTestSchemaName, quoteIdent } from "./test-schema";

declare module "vitest" {
  export interface ProvidedContext {
    testDatabaseUrl: string;
    testSchema: string;
  }
}

export const testSchema = assertTestSchemaName(inject("testSchema"));

/** A real Prisma client over TCP, on this run's schema. Replaces `@/server/db`. */
export const testDb = new PrismaClient({
  adapter: new PrismaPg(
    { connectionString: inject("testDatabaseUrl") },
    { schema: testSchema },
  ),
});

/** `"<schema>"."<table>"`, for schema-qualified SQL in tests. */
export function qualifiedTable(table: string): Prisma.Sql {
  return Prisma.raw(`${quoteIdent(testSchema)}.${quoteIdent(table)}`);
}

/** Empties every table in the run's schema except `_prisma_migrations`. */
export async function resetDatabase(): Promise<void> {
  const tables = await testDb.$queryRaw<{ name: string }[]>`
    SELECT tablename AS name FROM pg_tables
    WHERE schemaname = ${testSchema} AND tablename <> '_prisma_migrations'`;
  if (tables.length === 0) {
    throw new Error(`No tables in ${testSchema}; did migrations run?`);
  }
  const list = tables
    .map((t) => `${quoteIdent(testSchema)}.${quoteIdent(t.name)}`)
    .join(", ");
  // Every table is listed, so their foreign keys need no CASCADE.
  await testDb.$executeRaw`TRUNCATE TABLE ${Prisma.raw(list)} RESTART IDENTITY`;
}
