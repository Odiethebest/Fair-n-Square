import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { getManageEvent } from "@/server/queries/events";
import { createEvent, createMember, createTeam } from "../factories";
import { signInAs } from "./clerk-stub";
import { testDb } from "./test-db";

/** What Next's real notFound() throws. */
const NOT_FOUND = { digest: "NEXT_HTTP_ERROR_FALLBACK;404" };

/**
 * Event A with an organizer, a judge, and a team member; event B with its
 * own organizer. Criteria are entered in an order that is neither
 * alphabetical nor by weight.
 */
async function seed() {
  const event = await createEvent(testDb, {
    name: "Event A",
    criteria: [
      { name: "Pitch", weight: 30 },
      { name: "Code", weight: 50 },
      { name: "Design", weight: 20 },
    ],
  });
  const organizer = await createMember(testDb, {
    eventId: event.id,
    role: "ORGANIZER",
  });
  const judge = await createMember(testDb, {
    eventId: event.id,
    role: "JUDGE",
  });
  const team = await createTeam(testDb, { eventId: event.id });
  const teamMember = await createMember(testDb, {
    eventId: event.id,
    role: "TEAM",
    teamId: team.id,
  });

  const otherEvent = await createEvent(testDb, { name: "Event B" });
  const otherOrganizer = await createMember(testDb, {
    eventId: otherEvent.id,
    role: "ORGANIZER",
  });

  return { event, organizer, judge, teamMember, otherOrganizer };
}

describe("getManageEvent", () => {
  let warn: ReturnType<typeof vi.spyOn>;

  beforeEach(() => {
    // requireEventRole logs each denial; keep the test output quiet.
    warn = vi.spyOn(console, "warn").mockImplementation(() => {});
  });

  afterEach(() => {
    warn.mockRestore();
  });

  /** Signed in as `userId`, the call is a 404 from the role check. */
  async function expectRejected(userId: string, eventId: string) {
    signInAs(userId);
    await expect(getManageEvent(eventId)).rejects.toMatchObject(NOT_FOUND);
    expect(warn).toHaveBeenCalledTimes(1);
    expect(JSON.parse(String(warn.mock.calls[0]?.[0]))).toMatchObject({
      msg: "authz_denied",
      reason: "missing_role",
      eventId,
    });
  }

  it("returns the event to its organizer, with criteria in entered order", async () => {
    const { event, organizer } = await seed();
    signInAs(organizer.userId);

    expect(await getManageEvent(event.id)).toEqual({
      id: event.id,
      name: "Event A",
      status: "DRAFT",
      judgesPerTeam: event.judgesPerTeam,
      scaleMin: event.scaleMin,
      scaleMax: event.scaleMax,
      criteria: [
        { name: "Pitch", weight: 30 },
        { name: "Code", weight: 50 },
        { name: "Design", weight: 20 },
      ],
    });
    expect(warn).not.toHaveBeenCalled();
  });

  it("rejects a judge of the event", async () => {
    const { event, judge } = await seed();
    await expectRejected(judge.userId, event.id);
  });

  it("rejects a team member of the event", async () => {
    const { event, teamMember } = await seed();
    await expectRejected(teamMember.userId, event.id);
  });

  it("rejects a signed-in user who isn't a member", async () => {
    const { event } = await seed();
    await expectRejected("user_not_a_member", event.id);
  });

  it("rejects an organizer of another event", async () => {
    const { event, otherOrganizer } = await seed();
    await expectRejected(otherOrganizer.userId, event.id);
  });
});
