import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { EventStatus } from "@/domain/rubric";
import { changeEventStatus } from "@/server/actions/events";
import type { ChangeEventStatusState } from "@/server/validation/event-status-form";
import { createEvent, createMember, createTeam } from "../factories";
import { signInAs } from "./clerk-stub";
import { testDb } from "./test-db";

const INITIAL_STATE: ChangeEventStatusState = { errors: [] };

/** What Next's real notFound() throws. */
const NOT_FOUND = { digest: "NEXT_HTTP_ERROR_FALLBACK;404" };

/**
 * Event A, in `status`, with an organizer, a judge, and a team member; event
 * B with its own organizer.
 */
async function seed(status: EventStatus = "DRAFT") {
  const event = await createEvent(testDb, { name: "Event A", status });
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

/** A FormData with the fields the manage page's status forms submit. */
function form(eventId: string, to?: string): FormData {
  const data = new FormData();
  data.append("eventId", eventId);
  if (to !== undefined) {
    data.append("to", to);
  }
  return data;
}

async function statusOf(eventId: string): Promise<EventStatus> {
  const event = await testDb.event.findUniqueOrThrow({
    where: { id: eventId },
    select: { status: true },
  });
  return event.status;
}

describe("changeEventStatus", () => {
  let warn: ReturnType<typeof vi.spyOn>;

  beforeEach(() => {
    // requireEventRole logs each denial; keep the test output quiet.
    warn = vi.spyOn(console, "warn").mockImplementation(() => {});
  });

  afterEach(() => {
    warn.mockRestore();
  });

  it.each<[EventStatus, EventStatus]>([
    ["DRAFT", "JUDGING"],
    ["JUDGING", "CLOSED"],
    ["CLOSED", "JUDGING"],
    ["CLOSED", "RELEASED"],
  ])(
    "lets the organizer move the event from %s to %s, then redirects to its manage page",
    async (from, to) => {
      const { event, organizer } = await seed(from);
      signInAs(organizer.userId);

      // What Next's real redirect() puts in the error it throws.
      await expect(
        changeEventStatus(INITIAL_STATE, form(event.id, to)),
      ).rejects.toMatchObject({
        digest: expect.stringMatching(
          new RegExp(`^NEXT_REDIRECT;[a-z]+;/events/${event.id}/manage;307;$`),
        ),
      });
      expect(await statusOf(event.id)).toBe(to);
      expect(warn).not.toHaveBeenCalled();
    },
  );

  it.each<[EventStatus, EventStatus]>([
    ["DRAFT", "RELEASED"],
    ["RELEASED", "JUDGING"],
  ])(
    "refuses to move the event from %s to %s and keeps its status",
    async (from, to) => {
      const { event, organizer } = await seed(from);
      signInAs(organizer.userId);

      expect(
        await changeEventStatus(INITIAL_STATE, form(event.id, to)),
      ).toEqual({
        errors: [{ code: "transition_not_allowed", path: ["status"] }],
      });
      expect(await statusOf(event.id)).toBe(from);
    },
  );

  it.each([
    ["an unknown status", "ARCHIVED"],
    ["no status", undefined],
  ])(
    "returns invalid_request for %s and keeps the status",
    async (_label, to) => {
      const { event, organizer } = await seed("DRAFT");
      signInAs(organizer.userId);

      expect(
        await changeEventStatus(INITIAL_STATE, form(event.id, to)),
      ).toEqual({ errors: [{ code: "invalid_request", path: [] }] });
      expect(await statusOf(event.id)).toBe("DRAFT");
    },
  );

  it("releases from the results page and redirects back to it when returnTo is results", async () => {
    const { event, organizer } = await seed("CLOSED");
    signInAs(organizer.userId);
    const data = form(event.id, "RELEASED");
    data.append("returnTo", "results");

    await expect(changeEventStatus(INITIAL_STATE, data)).rejects.toMatchObject({
      digest: expect.stringMatching(
        new RegExp(
          `^NEXT_REDIRECT;[a-z]+;/events/${event.id}/manage/results;307;$`,
        ),
      ),
    });
    expect(await statusOf(event.id)).toBe("RELEASED");
  });

  it.each(["https://example.com/", "/events", "manage", ""])(
    "returns invalid_request for returnTo %j, so it can't redirect anywhere else, and keeps the status",
    async (returnTo) => {
      const { event, organizer } = await seed("CLOSED");
      signInAs(organizer.userId);
      const data = form(event.id, "RELEASED");
      data.append("returnTo", returnTo);

      await expect(changeEventStatus(INITIAL_STATE, data)).resolves.toEqual({
        errors: [{ code: "invalid_request", path: [] }],
      });
      expect(await statusOf(event.id)).toBe("CLOSED");
    },
  );

  describe("rejects everyone but the event's organizers", () => {
    /**
     * Signed in as `userId`, asking for a move the rule allows (DRAFT →
     * JUDGING), the call is a 404 from the role check and nothing changes.
     */
    async function expectRejected(userId: string, eventId: string) {
      signInAs(userId);
      await expect(
        changeEventStatus(INITIAL_STATE, form(eventId, "JUDGING")),
      ).rejects.toMatchObject(NOT_FOUND);
      expect(warn).toHaveBeenCalledTimes(1);
      expect(JSON.parse(String(warn.mock.calls[0]?.[0]))).toMatchObject({
        msg: "authz_denied",
        reason: "missing_role",
        eventId,
      });
      expect(await statusOf(eventId)).toBe("DRAFT");
    }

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

    it("rejects a signed-out caller", async () => {
      const { event } = await seed();
      await expect(
        changeEventStatus(INITIAL_STATE, form(event.id, "JUDGING")),
      ).rejects.toThrow("test stub: signed out");
      expect(await statusOf(event.id)).toBe("DRAFT");
    });
  });
});
