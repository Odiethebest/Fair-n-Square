import { describe, expect, it } from "vitest";
import { createEvent } from "@/server/actions/events";
import type { CreateEventState } from "@/server/validation/create-event-form";
import { signInAs } from "./clerk-stub";
import { testDb } from "./test-db";

const ORGANIZER_ID = "user_creates_event";
const INITIAL_STATE: CreateEventState = { errors: [] };

/** What Next's real redirect() puts in the error it throws. */
const REDIRECT_TO_MANAGE =
  /^NEXT_REDIRECT;[a-z]+;\/events\/([^/;]+)\/manage;307;$/;

type FormFields = {
  name: string;
  judgesPerTeam?: string;
  scaleMin?: string;
  scaleMax?: string;
  criterionNames: string[];
  criterionWeights: string[];
};

/** A FormData with the same field names the create-event form submits. */
function form(fields: FormFields): FormData {
  const data = new FormData();
  data.append("name", fields.name);
  data.append("judgesPerTeam", fields.judgesPerTeam ?? "");
  data.append("scaleMin", fields.scaleMin ?? "");
  data.append("scaleMax", fields.scaleMax ?? "");
  for (const name of fields.criterionNames) {
    data.append("criterionName", name);
  }
  for (const weight of fields.criterionWeights) {
    data.append("criterionWeight", weight);
  }
  return data;
}

/** Asserts the action redirected to a manage page, and returns that event's ID. */
async function expectRedirectToManage(
  result: Promise<CreateEventState>,
): Promise<string> {
  const error: unknown = await result.then(
    () => {
      throw new Error("expected createEvent to redirect");
    },
    (thrown: unknown) => thrown,
  );
  expect(error).toMatchObject({
    digest: expect.stringMatching(REDIRECT_TO_MANAGE),
  });
  const digest = (error as { digest: string }).digest;
  const eventId = REDIRECT_TO_MANAGE.exec(digest)?.[1];
  if (eventId === undefined) {
    throw new Error(`no event ID in ${digest}`);
  }
  return eventId;
}

async function expectNothingSaved() {
  expect(await testDb.event.count()).toBe(0);
  expect(await testDb.criterion.count()).toBe(0);
  expect(await testDb.eventMember.count()).toBe(0);
}

describe("createEvent", () => {
  it("saves a DRAFT event with its rubric and the caller as organizer, then redirects to its manage page", async () => {
    signInAs(ORGANIZER_ID);

    const eventId = await expectRedirectToManage(
      createEvent(
        INITIAL_STATE,
        form({
          name: "  Demo Day  ",
          judgesPerTeam: "2",
          scaleMin: "0",
          scaleMax: "5",
          criterionNames: ["Pitch", "Code", "Design"],
          criterionWeights: ["30", "50", "20"],
        }),
      ),
    );

    expect(await testDb.event.count()).toBe(1);
    const event = await testDb.event.findUniqueOrThrow({
      where: { id: eventId },
      include: {
        criteria: { orderBy: { position: "asc" } },
        members: true,
      },
    });
    expect(event).toMatchObject({
      name: "Demo Day",
      status: "DRAFT",
      judgesPerTeam: 2,
      scaleMin: 0,
      scaleMax: 5,
    });
    expect(
      event.criteria.map(({ name, weight, position }) => ({
        name,
        weight,
        position,
      })),
    ).toEqual([
      { name: "Pitch", weight: 30, position: 0 },
      { name: "Code", weight: 50, position: 1 },
      { name: "Design", weight: 20, position: 2 },
    ]);
    expect(
      event.members.map(({ userId, role, teamId }) => ({
        userId,
        role,
        teamId,
      })),
    ).toEqual([{ userId: ORGANIZER_ID, role: "ORGANIZER", teamId: null }]);
  });

  it("stores the domain defaults when the settings are left blank", async () => {
    signInAs(ORGANIZER_ID);

    const eventId = await expectRedirectToManage(
      createEvent(
        INITIAL_STATE,
        form({
          name: "Defaults",
          criterionNames: ["Overall"],
          criterionWeights: ["100"],
        }),
      ),
    );

    expect(
      await testDb.event.findUniqueOrThrow({
        where: { id: eventId },
        select: { judgesPerTeam: true, scaleMin: true, scaleMax: true },
      }),
    ).toEqual({ judgesPerTeam: 3, scaleMin: 1, scaleMax: 10 });
  });

  it("saves nothing and returns the error with the values as entered when the weights don't sum to 100", async () => {
    signInAs(ORGANIZER_ID);

    const result = await createEvent(
      INITIAL_STATE,
      form({
        name: " Demo Day ",
        judgesPerTeam: "",
        scaleMin: "1",
        scaleMax: "",
        criterionNames: ["Pitch", "Code"],
        criterionWeights: ["40", " 50 "],
      }),
    );

    expect(result).toEqual({
      errors: [{ code: "weights_sum_not_100", path: ["criteria"] }],
      entered: {
        name: " Demo Day ",
        judgesPerTeam: "",
        scaleMin: "1",
        scaleMax: "",
        criteria: [
          { name: "Pitch", weight: "40" },
          { name: "Code", weight: " 50 " },
        ],
      },
    });
    await expectNothingSaved();
  });

  it("saves nothing and returns invalid_request for more criterion names than weights", async () => {
    signInAs(ORGANIZER_ID);

    const result = await createEvent(
      INITIAL_STATE,
      form({
        name: "Demo Day",
        criterionNames: ["Pitch", "Code"],
        criterionWeights: ["100"],
      }),
    );

    expect(result).toEqual({
      errors: [{ code: "invalid_request", path: [] }],
    });
    await expectNothingSaved();
  });

  it("rejects a signed-out caller and saves nothing", async () => {
    await expect(
      createEvent(
        INITIAL_STATE,
        form({
          name: "Demo Day",
          criterionNames: ["Overall"],
          criterionWeights: ["100"],
        }),
      ),
    ).rejects.toThrow("test stub: signed out");
    await expectNothingSaved();
  });
});
