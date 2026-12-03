import fc from "fast-check";
import { describe, expect, it } from "vitest";
import type { EventRole } from "@/domain/event-access";
import { buildEventList, type EventListMembership } from "@/domain/event-list";
import type { EventStatus } from "@/domain/rubric";

type ListedEvent = EventListMembership["event"];

const ROLE_ORDER: readonly EventRole[] = ["ORGANIZER", "JUDGE", "TEAM"];
const STATUSES: readonly EventStatus[] = [
  "DRAFT",
  "JUDGING",
  "CLOSED",
  "RELEASED",
];
// Few distinct dates, so generated events often share a createdAt.
const CREATED_AT_CHOICES: readonly Date[] = [0, 1, 2, 3].map(
  (day) => new Date(Date.UTC(2026, 10, 1 + day)),
);

function event(
  id: string,
  createdAt: string,
  overrides: Partial<ListedEvent> = {},
): ListedEvent {
  return {
    id,
    name: `Event ${id}`,
    status: "DRAFT",
    createdAt: new Date(createdAt),
    ...overrides,
  };
}

function row(listedEvent: ListedEvent, role: EventRole): EventListMembership {
  return { role, event: listedEvent };
}

const eventsArb = fc.uniqueArray(
  fc.record({
    id: fc.string({ minLength: 1, maxLength: 6 }),
    name: fc.string({ maxLength: 20 }),
    status: fc.constantFrom(...STATUSES),
    createdAt: fc.constantFrom(...CREATED_AT_CHOICES),
  }),
  { selector: (generated) => generated.id, maxLength: 6 },
);

const membershipsArb: fc.Arbitrary<EventListMembership[]> = eventsArb.chain(
  (events) =>
    events.length === 0
      ? fc.constant([])
      : fc.array(
          fc.record({
            role: fc.constantFrom(...ROLE_ORDER),
            event: fc.constantFrom(...events),
          }),
          { maxLength: 20 },
        ),
);

describe("buildEventList (AC1)", () => {
  it("gives one entry per event with the event's details and every role", () => {
    const hackathon = event("evt-a", "2026-11-01T10:00:00Z", {
      name: "Spring Hackathon",
      status: "JUDGING",
    });

    expect(
      buildEventList([row(hackathon, "ORGANIZER"), row(hackathon, "JUDGE")]),
    ).toMatchObject([
      {
        id: "evt-a",
        name: "Spring Hackathon",
        status: "JUDGING",
        roles: ["ORGANIZER", "JUDGE"],
      },
    ]);
  });

  it("lists roles as organizer, judge, team whatever the input order", () => {
    const showcase = event("evt-a", "2026-11-01T10:00:00Z");

    const list = buildEventList([
      row(showcase, "TEAM"),
      row(showcase, "ORGANIZER"),
      row(showcase, "JUDGE"),
    ]);

    expect(list.map((entry) => entry.roles)).toEqual([
      ["ORGANIZER", "JUDGE", "TEAM"],
    ]);
  });

  it("orders events newest first by creation time", () => {
    const older = event("evt-old", "2026-10-01T00:00:00Z");
    const middle = event("evt-mid", "2026-10-15T00:00:00Z");
    const newer = event("evt-new", "2026-11-01T00:00:00Z");

    const list = buildEventList([
      row(middle, "JUDGE"),
      row(newer, "ORGANIZER"),
      row(older, "TEAM"),
    ]);

    expect(list.map((entry) => entry.id)).toEqual([
      "evt-new",
      "evt-mid",
      "evt-old",
    ]);
  });

  it("breaks a creation-time tie by ascending event ID", () => {
    const second = event("evt-b", "2026-11-01T00:00:00Z");
    const first = event("evt-a", "2026-11-01T00:00:00Z");

    const list = buildEventList([row(second, "JUDGE"), row(first, "JUDGE")]);

    expect(list.map((entry) => entry.id)).toEqual(["evt-a", "evt-b"]);
  });

  it("gives an empty list for a user with no memberships", () => {
    expect(buildEventList([])).toEqual([]);
  });

  it("lists every event once, newest first, with its distinct roles in order", () => {
    fc.assert(
      fc.property(membershipsArb, (memberships) => {
        const list = buildEventList(memberships);

        const createdAtById = new Map(
          memberships.map((m) => [m.event.id, m.event.createdAt.getTime()]),
        );
        expect(list.map((entry) => entry.id).sort()).toEqual(
          [...createdAtById.keys()].sort(),
        );

        for (let i = 1; i < list.length; i++) {
          const previous = list[i - 1];
          const current = list[i];
          const previousTime = createdAtById.get(previous.id)!;
          const currentTime = createdAtById.get(current.id)!;
          expect(
            previousTime > currentTime ||
              (previousTime === currentTime && previous.id < current.id),
          ).toBe(true);
        }

        for (const entry of list) {
          expect(entry.roles).toEqual(
            ROLE_ORDER.filter((role) =>
              memberships.some(
                (m) => m.event.id === entry.id && m.role === role,
              ),
            ),
          );
        }
      }),
    );
  });
});

describe("buildEventList (AC2)", () => {
  it.each<[string, boolean, EventRole[]]>([
    ["an organizer", true, ["ORGANIZER"]],
    ["an organizer and a judge", true, ["ORGANIZER", "JUDGE"]],
    ["a team member and an organizer", true, ["TEAM", "ORGANIZER"]],
    ["only a judge", false, ["JUDGE"]],
    ["only a team member", false, ["TEAM"]],
    ["a judge and a team member", false, ["JUDGE", "TEAM"]],
  ])(
    "for a user who is %s, sets canManage to %s",
    (_label, expected, roles) => {
      const listed = event("evt-a", "2026-11-01T10:00:00Z");

      expect(
        buildEventList(roles.map((role) => row(listed, role))),
      ).toMatchObject([{ canManage: expected }]);
    },
  );

  it("lets the user manage exactly the events where they are an organizer", () => {
    fc.assert(
      fc.property(membershipsArb, (memberships) => {
        for (const entry of buildEventList(memberships)) {
          expect(entry.canManage).toBe(
            memberships.some(
              (m) => m.event.id === entry.id && m.role === "ORGANIZER",
            ),
          );
        }
      }),
    );
  });
});
