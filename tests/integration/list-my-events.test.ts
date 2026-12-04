import { describe, expect, it } from "vitest";
import { listMyEvents } from "@/server/queries/events";
import { createEvent, createMember, createTeam } from "../factories";
import { signInAs } from "./clerk-stub";
import { testDb } from "./test-db";

const USER_ID = "user_lists_events";

/** An event with a fixed creation time, so the list order doesn't depend on insert timing. */
async function eventCreatedAt(
  name: string,
  createdAt: string,
  status: "DRAFT" | "JUDGING" = "DRAFT",
) {
  const event = await createEvent(testDb, { name, status });
  return testDb.event.update({
    where: { id: event.id },
    data: { createdAt: new Date(createdAt) },
  });
}

/**
 * Events A (oldest), B, and C. The user organizes and judges A and is on a
 * team in C. Other users hold roles in all three, so B is someone else's only.
 */
async function seed() {
  const a = await eventCreatedAt("Event A", "2026-11-01T10:00:00Z", "JUDGING");
  const b = await eventCreatedAt("Event B", "2026-11-02T10:00:00Z");
  const c = await eventCreatedAt("Event C", "2026-11-03T10:00:00Z");

  await createMember(testDb, {
    eventId: a.id,
    role: "ORGANIZER",
    userId: USER_ID,
  });
  await createMember(testDb, { eventId: a.id, role: "JUDGE", userId: USER_ID });
  const teamInC = await createTeam(testDb, { eventId: c.id });
  await createMember(testDb, {
    eventId: c.id,
    role: "TEAM",
    teamId: teamInC.id,
    userId: USER_ID,
  });

  await createMember(testDb, { eventId: a.id, role: "ORGANIZER" });
  await createMember(testDb, { eventId: b.id, role: "ORGANIZER" });
  await createMember(testDb, { eventId: b.id, role: "JUDGE" });
  await createMember(testDb, { eventId: c.id, role: "ORGANIZER" });
  await createMember(testDb, {
    eventId: c.id,
    role: "TEAM",
    teamId: teamInC.id,
  });

  return { a, b, c };
}

describe("listMyEvents", () => {
  it("lists exactly the user's events, newest first, with every role and canManage only where they organize", async () => {
    const { a, c } = await seed();
    signInAs(USER_ID);

    expect(await listMyEvents()).toEqual([
      {
        id: c.id,
        name: "Event C",
        status: "DRAFT",
        roles: ["TEAM"],
        canManage: false,
      },
      {
        id: a.id,
        name: "Event A",
        status: "JUDGING",
        roles: ["ORGANIZER", "JUDGE"],
        canManage: true,
      },
    ]);
  });

  it("gives an empty list to a signed-in user with no memberships, even though other events exist", async () => {
    await seed();
    signInAs("user_without_events");

    expect(await listMyEvents()).toEqual([]);
  });

  it("rejects a signed-out caller", async () => {
    await seed();

    await expect(listMyEvents()).rejects.toThrow("test stub: signed out");
  });
});
