import fc from "fast-check";
import { describe, expect, it } from "vitest";
import {
  buildEventRanking,
  type EventRankingInput,
} from "@/domain/event-ranking";
import { teamScores, weightedScore } from "@/domain/scoring";

type Assignment = EventRankingInput["assignments"][number];

const ONE_CRITERION = [{ id: "c-all", weight: 100 }];

function submitted(judgeId: string, teamId: string, value: number) {
  return {
    judgeId,
    teamId,
    submitted: true,
    scores: [{ criterionId: "c-all", value }],
  };
}

function pending(judgeId: string, teamId: string) {
  return { judgeId, teamId, submitted: false, scores: [] };
}

describe("buildEventRanking", () => {
  it("ranks teams by normalized score, breaks a score tie by mean weighted score, and lists a team with no submissions as unranked", () => {
    // Judge 1: Alpha 8, Bravo 6 → z 1, -1. Judge 2: Alpha 5, Charlie 3 → z 1, -1.
    // Bravo and Charlie tie at -1; Bravo's mean weighted score (6) is higher.
    // Delta's only assignment isn't submitted.
    const rows = buildEventRanking({
      teams: [
        { id: "t-d", name: "Delta" },
        { id: "t-c", name: "Charlie" },
        { id: "t-b", name: "Bravo" },
        { id: "t-a", name: "Alpha" },
      ],
      criteria: ONE_CRITERION,
      assignments: [
        submitted("j-1", "t-a", 8),
        submitted("j-1", "t-b", 6),
        submitted("j-2", "t-a", 5),
        submitted("j-2", "t-c", 3),
        pending("j-2", "t-d"),
      ],
    });

    expect(rows).toEqual([
      {
        teamId: "t-a",
        name: "Alpha",
        rank: 1,
        score: expect.closeTo(1, 9),
        meanWeightedScore: expect.closeTo(6.5, 9),
        submitted: 2,
        assigned: 2,
      },
      {
        teamId: "t-b",
        name: "Bravo",
        rank: 2,
        score: expect.closeTo(-1, 9),
        meanWeightedScore: expect.closeTo(6, 9),
        submitted: 1,
        assigned: 1,
      },
      {
        teamId: "t-c",
        name: "Charlie",
        rank: 3,
        score: expect.closeTo(-1, 9),
        meanWeightedScore: expect.closeTo(3, 9),
        submitted: 1,
        assigned: 1,
      },
      {
        teamId: "t-d",
        name: "Delta",
        rank: null,
        score: null,
        meanWeightedScore: null,
        submitted: 0,
        assigned: 1,
      },
    ]);
  });

  it("leaves a team's pending assignments out of its mean weighted score", () => {
    const rows = buildEventRanking({
      teams: [{ id: "t-a", name: "Alpha" }],
      criteria: ONE_CRITERION,
      assignments: [submitted("j-1", "t-a", 8), pending("j-2", "t-a")],
    });

    expect(rows).toEqual([
      {
        teamId: "t-a",
        name: "Alpha",
        rank: 1,
        score: 0,
        meanWeightedScore: 8,
        submitted: 1,
        assigned: 2,
      },
    ]);
  });

  it("weights each criterion and ignores scores for criteria not in the rubric", () => {
    const rows = buildEventRanking({
      teams: [{ id: "t-a", name: "Alpha" }],
      criteria: [
        { id: "c-1", weight: 60 },
        { id: "c-2", weight: 40 },
      ],
      assignments: [
        {
          judgeId: "j-1",
          teamId: "t-a",
          submitted: true,
          scores: [
            { criterionId: "c-1", value: 10 },
            { criterionId: "c-2", value: 5 },
            { criterionId: "c-other", value: 1 },
          ],
        },
      ],
    });

    // 0.6 × 10 + 0.4 × 5 = 8. A judge with one submission has z = 0.
    expect(rows).toEqual([
      {
        teamId: "t-a",
        name: "Alpha",
        rank: 1,
        score: 0,
        meanWeightedScore: expect.closeTo(8, 9),
        submitted: 1,
        assigned: 1,
      },
    ]);
  });

  it("gives fully tied teams the same rank, listed by name, and skips the next rank", () => {
    // Every z is 0 (each judge gave equal scores). Charlie's mean weighted
    // score (9) is highest; Alpha and Bravo tie on both and share rank 2.
    const rows = buildEventRanking({
      teams: [
        { id: "t-b", name: "Bravo" },
        { id: "t-a", name: "Alpha" },
        { id: "t-c", name: "Charlie" },
        { id: "t-d", name: "Delta" },
      ],
      criteria: ONE_CRITERION,
      assignments: [
        submitted("j-1", "t-a", 7),
        submitted("j-1", "t-b", 7),
        submitted("j-2", "t-c", 9),
        submitted("j-3", "t-d", 2),
      ],
    });

    expect(rows.map((row) => [row.name, row.rank])).toEqual([
      ["Charlie", 1],
      ["Alpha", 2],
      ["Bravo", 2],
      ["Delta", 4],
    ]);
  });

  it("lists unranked teams after the ranked ones, by name, with no assignments counted as 0 of 0", () => {
    const rows = buildEventRanking({
      // The unranked teams come in neither sorted nor reverse-sorted, so the
      // test fails if they aren't sorted, or if the comparator only reverses
      // them (both were Stryker survivors with two teams, #66).
      teams: [
        { id: "t-z", name: "Zulu" },
        { id: "t-e", name: "Echo" },
        { id: "t-a", name: "Alpha" },
        { id: "t-k", name: "Kilo" },
      ],
      criteria: ONE_CRITERION,
      assignments: [submitted("j-1", "t-z", 5)],
    });

    expect(rows.map((row) => [row.name, row.rank])).toEqual([
      ["Zulu", 1],
      ["Alpha", null],
      ["Echo", null],
      ["Kilo", null],
    ]);
    expect(rows[1]).toMatchObject({ submitted: 0, assigned: 0 });
  });

  it("returns no rows for an event with no teams", () => {
    expect(
      buildEventRanking({
        teams: [],
        criteria: ONE_CRITERION,
        assignments: [],
      }),
    ).toEqual([]);
  });

  /**
   * Up to 6 teams and 4 judges, two criteria weighted 60/40, and each
   * judge–team pair either unassigned, assigned and pending, or submitted
   * with scores from 1 to 10.
   */
  const eventArb: fc.Arbitrary<EventRankingInput> = fc
    .record({
      teamCount: fc.integer({ min: 0, max: 6 }),
      judgeCount: fc.integer({ min: 0, max: 4 }),
    })
    .chain(({ teamCount, judgeCount }) => {
      const teams = Array.from({ length: teamCount }, (_, i) => ({
        id: `t${i}`,
        name: `Team ${String.fromCharCode(65 + ((i * 5) % 26))}${i}`,
      }));
      const pairs = teams.flatMap((team) =>
        Array.from({ length: judgeCount }, (_, j) => ({
          judgeId: `j${j}`,
          teamId: team.id,
        })),
      );
      const choice = fc.oneof(
        fc.constant(null),
        fc.constant("pending" as const),
        fc.tuple(
          fc.integer({ min: 1, max: 10 }),
          fc.integer({ min: 1, max: 10 }),
        ),
      );
      return fc
        .array(choice, { minLength: pairs.length, maxLength: pairs.length })
        .map((choices) => ({
          teams,
          criteria: [
            { id: "c-1", weight: 60 },
            { id: "c-2", weight: 40 },
          ],
          assignments: pairs.flatMap((pair, i): Assignment[] => {
            const pick = choices[i];
            if (pick === null || pick === undefined) {
              return [];
            }
            if (pick === "pending") {
              return [{ ...pair, submitted: false, scores: [] }];
            }
            return [
              {
                ...pair,
                submitted: true,
                scores: [
                  { criterionId: "c-1", value: pick[0] },
                  { criterionId: "c-2", value: pick[1] },
                ],
              },
            ];
          }),
        }));
    });

  it("property: lists every team once, with its counts, and ranks exactly the teams with a submission", () => {
    fc.assert(
      fc.property(eventArb, (input) => {
        const rows = buildEventRanking(input);

        expect(rows.map((row) => row.teamId).sort()).toEqual(
          input.teams.map((team) => team.id).sort(),
        );
        for (const row of rows) {
          const own = input.assignments.filter((a) => a.teamId === row.teamId);
          expect(row.assigned).toBe(own.length);
          expect(row.submitted).toBe(own.filter((a) => a.submitted).length);
          const unranked = row.submitted === 0;
          expect(row.rank === null).toBe(unranked);
          expect(row.score === null).toBe(unranked);
          expect(row.meanWeightedScore === null).toBe(unranked);
        }
      }),
    );
  });

  it("property: ranked rows come first, starting at 1, with ranks that never go down and never pass the number of ranked teams", () => {
    fc.assert(
      fc.property(eventArb, (input) => {
        const rows = buildEventRanking(input);
        const rankedCount = rows.filter((row) => row.rank !== null).length;
        const ranks = rows.slice(0, rankedCount).map((row) => row.rank ?? 0);

        expect(rows.slice(rankedCount).every((row) => row.rank === null)).toBe(
          true,
        );
        if (rankedCount > 0) {
          expect(ranks[0]).toBe(1);
        }
        for (let i = 1; i < ranks.length; i += 1) {
          expect(ranks[i]).toBeGreaterThanOrEqual(ranks[i - 1] ?? 0);
        }
        for (const rank of ranks) {
          expect(rank).toBeGreaterThanOrEqual(1);
          expect(rank).toBeLessThanOrEqual(rankedCount);
        }
      }),
    );
  });

  it("property: each team's score is its normalized score from teamScores", () => {
    fc.assert(
      fc.property(eventArb, (input) => {
        const weights = new Map(input.criteria.map((c) => [c.id, c.weight]));
        const expected = teamScores(
          input.assignments
            .filter((a) => a.submitted)
            .map((a) => ({
              judgeId: a.judgeId,
              teamId: a.teamId,
              weightedScore: weightedScore(
                a.scores.map((s) => ({
                  weight: weights.get(s.criterionId) ?? 0,
                  score: s.value,
                })),
              ),
            })),
        );

        for (const row of buildEventRanking(input)) {
          const score = expected.get(row.teamId);
          if (score === undefined) {
            expect(row.score).toBeNull();
          } else {
            expect(row.score).toBeCloseTo(score, 9);
          }
        }
      }),
    );
  });
});
