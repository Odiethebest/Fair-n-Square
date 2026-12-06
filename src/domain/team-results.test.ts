import fc from "fast-check";
import { describe, expect, it } from "vitest";
import type { EventStatus } from "@/domain/rubric";
import {
  buildTeamResults,
  canTeamSeeResults,
  safeDemoUrl,
  type TeamResultsInput,
} from "@/domain/team-results";

const ONE_CRITERION = [{ id: "c-all", name: "Overall", weight: 100 }];

function submitted(judgeId: string, teamId: string, value: number) {
  return {
    judgeId,
    teamId,
    submitted: true,
    comment: null,
    scores: [{ criterionId: "c-all", value }],
  };
}

const TEAMS = [
  { id: "t-a", name: "Alpha" },
  { id: "t-b", name: "Bravo" },
  { id: "t-c", name: "Charlie" },
  { id: "t-d", name: "Delta" },
];

describe("canTeamSeeResults", () => {
  it("is true once the event is RELEASED", () => {
    expect(canTeamSeeResults("RELEASED")).toBe(true);
  });

  it.each<EventStatus>(["DRAFT", "JUDGING", "CLOSED"])(
    "is false while the event is %s",
    (status) => {
      expect(canTeamSeeResults(status)).toBe(false);
    },
  );
});

describe("buildTeamResults: ranking", () => {
  it("ranks by normalized score, breaks a score tie by mean weighted score, and lists teams with no submissions as unranked", () => {
    // Judge 1: Alpha 8, Bravo 6 → z 1, -1. Judge 2: Alpha 5, Charlie 3 → z 1, -1.
    // Bravo and Charlie tie at -1; Bravo's mean weighted score (6) is higher.
    const result = buildTeamResults({
      teamId: "t-b",
      teams: TEAMS,
      criteria: ONE_CRITERION,
      assignments: [
        submitted("j-1", "t-a", 8),
        submitted("j-1", "t-b", 6),
        submitted("j-2", "t-a", 5),
        submitted("j-2", "t-c", 3),
      ],
    });

    expect(result.ranking).toEqual([
      { teamId: "t-a", name: "Alpha", rank: 1, isOwnTeam: false },
      { teamId: "t-b", name: "Bravo", rank: 2, isOwnTeam: true },
      { teamId: "t-c", name: "Charlie", rank: 3, isOwnTeam: false },
      { teamId: "t-d", name: "Delta", rank: null, isOwnTeam: false },
    ]);
  });

  it("gives fully tied teams the same rank and lists them by name", () => {
    // One judge: Charlie and Alpha both 7, Bravo 3.
    const result = buildTeamResults({
      teamId: "t-a",
      teams: TEAMS.slice(0, 3),
      criteria: ONE_CRITERION,
      assignments: [
        submitted("j-1", "t-c", 7),
        submitted("j-1", "t-a", 7),
        submitted("j-1", "t-b", 3),
      ],
    });

    expect(result.ranking.map((e) => [e.name, e.rank])).toEqual([
      ["Alpha", 1],
      ["Charlie", 1],
      ["Bravo", 3],
    ]);
  });

  it("ignores assignments that weren't submitted", () => {
    const result = buildTeamResults({
      teamId: "t-a",
      teams: TEAMS.slice(0, 2),
      criteria: ONE_CRITERION,
      assignments: [
        submitted("j-1", "t-a", 4),
        submitted("j-1", "t-b", 6),
        { ...submitted("j-2", "t-a", 10), submitted: false },
        { ...submitted("j-2", "t-b", 1), submitted: false },
      ],
    });

    expect(result.ranking.map((e) => [e.name, e.rank])).toEqual([
      ["Bravo", 1],
      ["Alpha", 2],
    ]);
  });

  it("lists every team as unranked, by name, when nothing is submitted", () => {
    const result = buildTeamResults({
      teamId: "t-b",
      teams: [TEAMS[1], TEAMS[0]],
      criteria: ONE_CRITERION,
      assignments: [],
    });

    expect(result.ranking).toEqual([
      { teamId: "t-a", name: "Alpha", rank: null, isOwnTeam: false },
      { teamId: "t-b", name: "Bravo", rank: null, isOwnTeam: true },
    ]);
  });
});

describe("buildTeamResults: own team's averages and comments", () => {
  const CRITERIA = [
    { id: "c-impact", name: "Impact", weight: 60 },
    { id: "c-demo", name: "Demo", weight: 40 },
  ];

  function scored(
    judgeId: string,
    teamId: string,
    impact: number,
    demo: number,
    comment: string | null,
    isSubmitted = true,
  ) {
    return {
      judgeId,
      teamId,
      submitted: isSubmitted,
      comment,
      scores: [
        { criterionId: "c-impact", value: impact },
        { criterionId: "c-demo", value: demo },
      ],
    };
  }

  const input: TeamResultsInput = {
    teamId: "t-a",
    teams: TEAMS.slice(0, 2),
    criteria: CRITERIA,
    assignments: [
      scored("j-1", "t-a", 8, 5, "Great demo"),
      scored("j-2", "t-a", 6, 9, "   "),
      scored("j-3", "t-a", 1, 1, "Unsent draft", false),
      scored("j-1", "t-b", 2, 2, "For Bravo only"),
      scored("j-2", "t-b", 3, 3, null),
      scored("j-4", "t-a", 4, 7, null),
    ],
  };

  it("averages each criterion over the team's submitted assignments, in rubric order", () => {
    const { averages } = buildTeamResults(input);

    expect(averages.map((a) => [a.criterionId, a.name, a.weight])).toEqual([
      ["c-impact", "Impact", 60],
      ["c-demo", "Demo", 40],
    ]);
    expect(averages[0]?.average).toBeCloseTo(6, 9);
    expect(averages[1]?.average).toBeCloseTo(7, 9);
  });

  it("returns null averages for a team with no submitted assignments", () => {
    const { averages } = buildTeamResults({
      ...input,
      teamId: "t-c",
      teams: TEAMS.slice(0, 3),
    });

    expect(averages).toEqual([
      { criterionId: "c-impact", name: "Impact", weight: 60, average: null },
      { criterionId: "c-demo", name: "Demo", weight: 40, average: null },
    ]);
  });

  it("returns only the team's own non-empty comments from submitted assignments, trimmed, in order", () => {
    expect(buildTeamResults(input).comments).toEqual(["Great demo"]);
  });

  it("never puts a judge ID anywhere in the result", () => {
    const text = JSON.stringify(buildTeamResults(input));

    for (const judgeId of ["j-1", "j-2", "j-3", "j-4"]) {
      expect(text).not.toContain(judgeId);
    }
    expect(text).toContain("Great demo");
  });
});

describe("buildTeamResults: property", () => {
  it("never includes a judge ID, for any event", () => {
    const teamIds = ["t-a", "t-b", "t-c"];
    const assignment = fc.record({
      judge: fc.integer({ min: 0, max: 4 }),
      team: fc.constantFrom(...teamIds),
      submitted: fc.boolean(),
      comment: fc.option(fc.string({ maxLength: 10 })),
      value: fc.integer({ min: 1, max: 10 }),
    });

    fc.assert(
      fc.property(
        fc.array(assignment, { maxLength: 15 }),
        fc.constantFrom(...teamIds),
        (rows, own) => {
          const result = buildTeamResults({
            teamId: own,
            teams: teamIds.map((id) => ({ id, name: `Team ${id}` })),
            criteria: ONE_CRITERION,
            assignments: rows.map((r) => ({
              judgeId: `judge-secret-${r.judge}`,
              teamId: r.team,
              submitted: r.submitted,
              comment: r.comment,
              scores: [{ criterionId: "c-all", value: r.value }],
            })),
          });

          expect(JSON.stringify(result)).not.toContain("judge-secret-");
          expect(result.ranking).toHaveLength(teamIds.length);
        },
      ),
    );
  });
});

describe("safeDemoUrl", () => {
  it.each([
    ["https://example.com/demo", "https://example.com/demo"],
    ["http://example.com", "http://example.com/"],
    ["  https://example.com/a?b=c  ", "https://example.com/a?b=c"],
  ])("keeps the web URL %j", (input, expected) => {
    expect(safeDemoUrl(input)).toBe(expected);
  });

  it.each([
    ["javascript:alert(1)"],
    ["JavaScript:alert(1)"],
    ["data:text/html,hi"],
    ["ftp://example.com"],
    ["example.com"],
    [""],
  ])("drops %j", (input) => {
    expect(safeDemoUrl(input)).toBeNull();
  });

  it("returns null for no URL", () => {
    expect(safeDemoUrl(null)).toBeNull();
  });
});
