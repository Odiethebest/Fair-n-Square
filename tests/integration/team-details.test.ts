import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { EventStatus } from "@/domain/rubric";
import { MAX_DESCRIPTION_LENGTH } from "@/domain/team-details";
import { updateTeamDetails } from "@/server/actions/team";
import type { UpdateTeamDetailsState } from "@/server/validation/team-details-form";
import { createEvent, createMember, createTeam } from "../factories";
import { signInAs } from "./clerk-stub";
import { testDb } from "./test-db";

vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));

const INITIAL_STATE: UpdateTeamDetailsState = { errors: [] };

/** What Next's real notFound() throws. */
const NOT_FOUND = { digest: "NEXT_HTTP_ERROR_FALLBACK;404" };

const ALPHA_BEFORE = {
  name: "Alpha",
  description: "Alpha's project",
  tableNumber: "A1",
  demoUrl: "https://alpha.example/",
};

const NEW_DETAILS = {
  description: "A scoring tool.\nNow with charts.",
  tableNumber: "B4",
  demoUrl: "https://alpha.example/v2",
};

/**
 * Event A in `status`: Alpha (with details) and Bravo, a member of each, a
 * judge, and an organizer. Event B with its own team and member.
 */
async function seed(status: EventStatus = "JUDGING") {
  const event = await createEvent(testDb, { name: "Event A", status });
  const alpha = await createTeam(testDb, {
    eventId: event.id,
    ...ALPHA_BEFORE,
  });
  const bravo = await createTeam(testDb, { eventId: event.id, name: "Bravo" });
  const alphaMember = await createMember(testDb, {
    eventId: event.id,
    role: "TEAM",
    teamId: alpha.id,
  });
  const bravoMember = await createMember(testDb, {
    eventId: event.id,
    role: "TEAM",
    teamId: bravo.id,
  });
  const judge = await createMember(testDb, {
    eventId: event.id,
    role: "JUDGE",
  });
  const organizer = await createMember(testDb, {
    eventId: event.id,
    role: "ORGANIZER",
  });

  const otherEvent = await createEvent(testDb, {
    name: "Event B",
    status: "JUDGING",
  });
  const otherTeam = await createTeam(testDb, { eventId: otherEvent.id });
  const otherTeamMember = await createMember(testDb, {
    eventId: otherEvent.id,
    role: "TEAM",
    teamId: otherTeam.id,
  });

  return {
    event,
    alpha,
    bravo,
    alphaMember,
    bravoMember,
    judge,
    organizer,
    otherTeam,
    otherTeamMember,
  };
}

type Seeded = Awaited<ReturnType<typeof seed>>;

function detailsForm(
  eventId: string,
  fields: Record<string, string> = NEW_DETAILS,
): FormData {
  const data = new FormData();
  data.set("eventId", eventId);
  for (const [name, value] of Object.entries(fields)) {
    data.set(name, value);
  }
  return data;
}

async function teamDetails(teamId: string) {
  return testDb.team.findUniqueOrThrow({
    where: { id: teamId },
    select: { name: true, description: true, tableNumber: true, demoUrl: true },
  });
}

let warn: ReturnType<typeof vi.spyOn>;

beforeEach(() => {
  warn = vi.spyOn(console, "warn").mockImplementation(() => {});
});

afterEach(() => {
  warn.mockRestore();
});

describe("updateTeamDetails", () => {
  it.each(["DRAFT", "JUDGING"] as const)(
    "saves the caller's own team's details while the event is %s",
    async (status) => {
      const s = await seed(status);
      signInAs(s.alphaMember.userId);

      const state = await updateTeamDetails(
        INITIAL_STATE,
        detailsForm(s.event.id),
      );

      expect(state).toEqual({ errors: [], saved: true });
      expect(await teamDetails(s.alpha.id)).toEqual({
        name: "Alpha",
        ...NEW_DETAILS,
      });
      expect(await teamDetails(s.bravo.id)).toEqual({
        name: "Bravo",
        description: null,
        tableNumber: null,
        demoUrl: null,
      });
    },
  );

  it("takes the team from the membership: a client teamId and name are ignored", async () => {
    const s = await seed();
    signInAs(s.alphaMember.userId);

    await updateTeamDetails(
      INITIAL_STATE,
      detailsForm(s.event.id, {
        ...NEW_DETAILS,
        teamId: s.bravo.id,
        name: "Renamed",
      }),
    );

    expect(await teamDetails(s.alpha.id)).toEqual({
      name: "Alpha",
      ...NEW_DETAILS,
    });
    expect((await teamDetails(s.bravo.id)).description).toBeNull();
  });

  it("lets another team's member change only their own team", async () => {
    const s = await seed();
    signInAs(s.bravoMember.userId);

    await updateTeamDetails(INITIAL_STATE, detailsForm(s.event.id));

    expect(await teamDetails(s.bravo.id)).toEqual({
      name: "Bravo",
      ...NEW_DETAILS,
    });
    expect(await teamDetails(s.alpha.id)).toEqual(ALPHA_BEFORE);
  });

  it("clears the fields left blank", async () => {
    const s = await seed();
    signInAs(s.alphaMember.userId);

    const state = await updateTeamDetails(
      INITIAL_STATE,
      detailsForm(s.event.id, {
        description: " ",
        tableNumber: "",
        demoUrl: "",
      }),
    );

    expect(state).toEqual({ errors: [], saved: true });
    expect(await teamDetails(s.alpha.id)).toEqual({
      name: "Alpha",
      description: null,
      tableNumber: null,
      demoUrl: null,
    });
  });

  it("stores markup in the description as the plain text typed", async () => {
    const s = await seed();
    signInAs(s.alphaMember.userId);
    const description = "<script>alert(1)</script><img src=x onerror=alert(1)>";

    await updateTeamDetails(
      INITIAL_STATE,
      detailsForm(s.event.id, { ...NEW_DETAILS, description }),
    );

    expect((await teamDetails(s.alpha.id)).description).toBe(description);
  });

  it.each(["CLOSED", "RELEASED"] as const)(
    "refuses a save once the event is %s, keeps what was typed, and logs it",
    async (status) => {
      const s = await seed(status);
      signInAs(s.alphaMember.userId);

      const state = await updateTeamDetails(
        INITIAL_STATE,
        detailsForm(s.event.id),
      );

      expect(state).toEqual({
        errors: [{ code: "details_locked", path: [] }],
        entered: NEW_DETAILS,
      });
      expect(await teamDetails(s.alpha.id)).toEqual(ALPHA_BEFORE);
      expect(warn).toHaveBeenCalledWith(
        JSON.stringify({
          msg: "team_details_locked",
          eventId: s.event.id,
          status,
        }),
      );
    },
  );

  it("waits for a close that is in progress and then refuses, so no details change after judging closes", async () => {
    const s = await seed();
    signInAs(s.alphaMember.userId);

    // The organizer's close: the event row is updated but not committed yet.
    let commitClose!: () => void;
    const closeMayCommit = new Promise<void>((resolve) => {
      commitClose = resolve;
    });
    let closeStarted!: () => void;
    const closeHoldsRow = new Promise<void>((resolve) => {
      closeStarted = resolve;
    });
    const closing = testDb.$transaction(
      async (tx) => {
        await tx.event.update({
          where: { id: s.event.id },
          data: { status: "CLOSED" },
        });
        closeStarted();
        await closeMayCommit;
      },
      { timeout: 10_000 },
    );
    await closeHoldsRow;

    const saving = updateTeamDetails(
      INITIAL_STATE,
      detailsForm(s.event.id),
    ).then(
      (state) => ({ state }),
      (error: unknown) => ({ error }),
    );
    const early = await Promise.race([
      saving.then(() => "finished" as const),
      new Promise<"waiting">((resolve) =>
        setTimeout(() => resolve("waiting"), 1_000),
      ),
    ]);
    commitClose();
    await closing;
    const outcome = await saving;

    expect(early).toBe("waiting");
    expect(outcome).toEqual({
      state: {
        errors: [{ code: "details_locked", path: [] }],
        entered: NEW_DETAILS,
      },
    });
    expect(await teamDetails(s.alpha.id)).toEqual(ALPHA_BEFORE);
    expect(warn).toHaveBeenCalledWith(
      JSON.stringify({
        msg: "team_details_locked",
        eventId: s.event.id,
        status: "CLOSED",
      }),
    );
  });

  it("refuses a non-http demo URL, saves nothing, and keeps what was typed", async () => {
    const s = await seed();
    signInAs(s.alphaMember.userId);
    const typed = { ...NEW_DETAILS, demoUrl: "javascript:alert(1)" };

    const state = await updateTeamDetails(
      INITIAL_STATE,
      detailsForm(s.event.id, typed),
    );

    expect(state).toEqual({
      errors: [{ code: "demo_url_not_http", path: ["demoUrl"] }],
      entered: typed,
    });
    expect(await teamDetails(s.alpha.id)).toEqual(ALPHA_BEFORE);
  });

  it("refuses a description over the limit, saves nothing, and keeps what was typed", async () => {
    const s = await seed();
    signInAs(s.alphaMember.userId);
    const typed = {
      ...NEW_DETAILS,
      description: "x".repeat(MAX_DESCRIPTION_LENGTH + 1),
    };

    const state = await updateTeamDetails(
      INITIAL_STATE,
      detailsForm(s.event.id, typed),
    );

    expect(state).toEqual({
      errors: [{ code: "description_too_long", path: ["description"] }],
      entered: typed,
    });
    expect(await teamDetails(s.alpha.id)).toEqual(ALPHA_BEFORE);
  });

  it("refuses a malformed payload with invalid_request and saves nothing", async () => {
    const s = await seed();
    signInAs(s.alphaMember.userId);
    const data = detailsForm(s.event.id);
    data.set("description", new Blob(["x"]));

    const state = await updateTeamDetails(INITIAL_STATE, data);

    expect(state).toEqual({ errors: [{ code: "invalid_request", path: [] }] });
    expect(await teamDetails(s.alpha.id)).toEqual(ALPHA_BEFORE);
  });
});

describe("updateTeamDetails authorization", () => {
  const REJECTED: [string, (s: Seeded) => string][] = [
    ["a judge of the event", (s) => s.judge.userId],
    ["an organizer of the event", (s) => s.organizer.userId],
    ["a signed-in user who isn't a member", () => "user_not_a_member"],
    ["a team member of another event", (s) => s.otherTeamMember.userId],
  ];

  it.each(REJECTED)(
    "rejects %s with the 404 and changes no team",
    async (_label, who) => {
      const s = await seed();
      signInAs(who(s));

      await expect(
        updateTeamDetails(INITIAL_STATE, detailsForm(s.event.id)),
      ).rejects.toMatchObject(NOT_FOUND);
      expect(await teamDetails(s.alpha.id)).toEqual(ALPHA_BEFORE);
      expect((await teamDetails(s.otherTeam.id)).description).toBeNull();
    },
  );

  it("rejects a malformed event ID with the same 404", async () => {
    const s = await seed();
    signInAs(s.alphaMember.userId);

    await expect(
      updateTeamDetails(INITIAL_STATE, detailsForm("not-a-cuid")),
    ).rejects.toMatchObject(NOT_FOUND);
    expect(await teamDetails(s.alpha.id)).toEqual(ALPHA_BEFORE);
  });

  it("rejects a signed-out caller and changes nothing", async () => {
    const s = await seed();

    await expect(
      updateTeamDetails(INITIAL_STATE, detailsForm(s.event.id)),
    ).rejects.toThrow("test stub: signed out");
    expect(await teamDetails(s.alpha.id)).toEqual(ALPHA_BEFORE);
  });
});
