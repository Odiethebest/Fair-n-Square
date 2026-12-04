import { describe, expect, it } from "vitest";
import { db } from "@/server/db";
import { qualifiedTable, testDb, testSchema } from "./test-db";

const APP_TABLES = [
  "Event",
  "Criterion",
  "EventMember",
  "Team",
  "Invite",
  "Conflict",
  "Assignment",
  "Score",
];

async function rowCount(table: string): Promise<number> {
  const [row] = await testDb.$queryRaw<{ count: bigint }[]>`
    SELECT count(*) AS count FROM ${qualifiedTable(table)}`;
  return Number(row?.count);
}

async function appRowCounts(): Promise<Record<string, number>> {
  const counts: Record<string, number> = {};
  for (const table of APP_TABLES) {
    counts[table] = await rowCount(table);
  }
  return counts;
}

const allZero = Object.fromEntries(APP_TABLES.map((t) => [t, 0]));

describe("integration harness", () => {
  it("starts from an empty schema", async () => {
    expect(await appRowCounts()).toEqual(allZero);
  });

  it("serves @/server/db from the test client", () => {
    expect(db).toBe(testDb);
  });

  it("writes through the ORM into the run's schema", async () => {
    const event = await db.event.create({
      data: {
        name: "Harness write",
        judgesPerTeam: 3,
        scaleMin: 1,
        scaleMax: 10,
      },
    });
    const [row] = await testDb.$queryRaw<{ count: bigint }[]>`
      SELECT count(*) AS count FROM ${qualifiedTable("Event")}
      WHERE id = ${event.id}`;
    expect(Number(row?.count)).toBe(1);
  });

  it("reads through the ORM from the run's schema", async () => {
    await testDb.$executeRaw`
      INSERT INTO ${qualifiedTable("Event")}
        (id, name, "judgesPerTeam", "scaleMin", "scaleMax", "updatedAt")
      VALUES ('harness-read', 'Harness read', 3, 1, 10, now())`;
    const event = await db.event.findUnique({ where: { id: "harness-read" } });
    expect(event?.name).toBe("Harness read");
  });

  it("gives each test a clean database after earlier writes", async () => {
    expect(await appRowCounts()).toEqual(allZero);
  });

  it("keeps the migration history through resets", async () => {
    expect(await rowCount("_prisma_migrations")).toBe(2);
    expect(testSchema).toMatch(/^it_\d{14}_[0-9a-f]{8}$/);
  });
});
