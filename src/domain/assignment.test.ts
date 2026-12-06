import fc from "fast-check";
import { describe, expect, it } from "vitest";
import {
  assignJudges,
  assignmentSeed,
  canAssignJudges,
  type AssignmentInput,
  type AssignmentPair,
  type AssignmentResult,
} from "@/domain/assignment";
import type { EventStatus } from "@/domain/rubric";

describe("canAssignJudges", () => {
  it.each<EventStatus>(["DRAFT", "JUDGING"])(
    "is true while the event is %s, so late teams and judges can be filled in",
    (status) => {
      expect(canAssignJudges(status)).toBe(true);
    },
  );

  it.each<EventStatus>(["CLOSED", "RELEASED"])(
    "is false once the event is %s, when no judge can score",
    (status) => {
      expect(canAssignJudges(status)).toBe(false);
    },
  );
});

/** IDs `${prefix}0` … `${prefix}${count - 1}`. */
function ids(prefix: string, count: number): string[] {
  return Array.from({ length: count }, (_, i) => `${prefix}${i}`);
}

function input(overrides: Partial<AssignmentInput>): AssignmentInput {
  return {
    judgesPerTeam: 3,
    judgeIds: [],
    teamIds: [],
    conflicts: [],
    existing: [],
    seed: 1,
    ...overrides,
  };
}

/** The pairs of an ok result, or a failure that shows the errors. */
function pairsOf(result: AssignmentResult): AssignmentPair[] {
  if (!result.ok) {
    throw new Error(`expected ok, got ${JSON.stringify(result.errors)}`);
  }
  return result.value;
}

/** Each team's judges, sorted, for every team in `teamIds`. */
function judgesByTeam(
  pairs: readonly AssignmentPair[],
  teamIds: readonly string[],
): Record<string, string[]> {
  const byTeam: Record<string, string[]> = {};
  for (const teamId of teamIds) {
    byTeam[teamId] = [];
  }
  for (const { judgeId, teamId } of pairs) {
    (byTeam[teamId] ??= []).push(judgeId);
  }
  for (const judges of Object.values(byTeam)) {
    judges.sort();
  }
  return byTeam;
}

function isConflicted(
  conflicts: readonly AssignmentPair[],
  judgeId: string,
  teamId: string,
): boolean {
  return conflicts.some((c) => c.judgeId === judgeId && c.teamId === teamId);
}

/** Teams with fewer than k judges who aren't conflicted with them. */
function shortTeams(scenario: AssignmentInput): string[] {
  return scenario.teamIds.filter(
    (teamId) =>
      scenario.judgeIds.filter(
        (judgeId) => !isConflicted(scenario.conflicts, judgeId, teamId),
      ).length < scenario.judgesPerTeam,
  );
}

/**
 * Up to 8 judges and 8 teams, k from 1 to 4, and each judge–team pair
 * conflicted with a chance of 1 in 4, so both outcomes come up often.
 */
const scenarioArb: fc.Arbitrary<AssignmentInput> = fc
  .record({
    judgeCount: fc.integer({ min: 0, max: 8 }),
    teamCount: fc.integer({ min: 0, max: 8 }),
    judgesPerTeam: fc.integer({ min: 1, max: 4 }),
    seed: fc.integer({ min: 0, max: 0xffffffff }),
  })
  .chain(({ judgeCount, teamCount, judgesPerTeam, seed }) => {
    const judgeIds = ids("j", judgeCount);
    const teamIds = ids("t", teamCount);
    const pairs = judgeIds.flatMap((judgeId) =>
      teamIds.map((teamId) => ({ judgeId, teamId })),
    );
    return fc
      .array(fc.integer({ min: 0, max: 3 }), {
        minLength: pairs.length,
        maxLength: pairs.length,
      })
      .map((draws) => ({
        judgesPerTeam,
        judgeIds,
        teamIds,
        conflicts: pairs.filter((_, i) => draws[i] === 0),
        existing: [],
        seed,
      }));
  });

describe("assignJudges: hard rules", () => {
  it("gives each team exactly k distinct judges", () => {
    const teamIds = ["tA", "tB", "tC"];
    const pairs = pairsOf(
      assignJudges(input({ judgesPerTeam: 3, judgeIds: ids("j", 4), teamIds })),
    );

    for (const judges of Object.values(judgesByTeam(pairs, teamIds))) {
      expect(judges).toHaveLength(3);
      expect(new Set(judges).size).toBe(3);
      for (const judgeId of judges) {
        expect(ids("j", 4)).toContain(judgeId);
      }
    }
  });

  it("never assigns a judge to a team they're conflicted with", () => {
    const pairs = pairsOf(
      assignJudges(
        input({
          judgesPerTeam: 2,
          judgeIds: ["j1", "j2", "j3"],
          teamIds: ["tA", "tB"],
          conflicts: [{ judgeId: "j1", teamId: "tA" }],
        }),
      ),
    );

    expect(judgesByTeam(pairs, ["tA", "tB"]).tA).toEqual(["j2", "j3"]);
    expect(judgesByTeam(pairs, ["tA", "tB"]).tB).toHaveLength(2);
  });

  it("names a team with fewer than k eligible judges and assigns nothing, not even to the teams it could fill", () => {
    expect(
      assignJudges(
        input({
          judgesPerTeam: 3,
          judgeIds: ["j1", "j2", "j3"],
          teamIds: ["tA", "tB"],
          conflicts: [{ judgeId: "j1", teamId: "tB" }],
        }),
      ),
    ).toEqual({
      ok: false,
      errors: [{ code: "not_enough_judges", path: ["teams", "tB"] }],
    });
  });

  it("names every team it can't fill, in team ID order", () => {
    expect(
      assignJudges(
        input({
          judgesPerTeam: 3,
          judgeIds: ["j1", "j2"],
          teamIds: ["tB", "tA"],
        }),
      ),
    ).toEqual({
      ok: false,
      errors: [
        { code: "not_enough_judges", path: ["teams", "tA"] },
        { code: "not_enough_judges", path: ["teams", "tB"] },
      ],
    });
  });

  it("returns no pairs when the event has no teams", () => {
    expect(
      assignJudges(input({ judgesPerTeam: 3, judgeIds: ["j1"], teamIds: [] })),
    ).toEqual({ ok: true, value: [] });
  });

  it("property: succeeds exactly when every team has k eligible judges, and then gives each team k distinct, unconflicted judges from the input", () => {
    fc.assert(
      fc.property(scenarioArb, (scenario) => {
        const result = assignJudges(scenario);
        const short = shortTeams(scenario);

        if (short.length > 0) {
          expect(result).toEqual({
            ok: false,
            errors: [...short].sort().map((teamId) => ({
              code: "not_enough_judges",
              path: ["teams", teamId],
            })),
          });
          return;
        }

        const pairs = pairsOf(result);
        const byTeam = judgesByTeam(pairs, scenario.teamIds);
        expect(Object.keys(byTeam).sort()).toEqual(
          [...scenario.teamIds].sort(),
        );
        for (const [teamId, judges] of Object.entries(byTeam)) {
          expect(judges).toHaveLength(scenario.judgesPerTeam);
          expect(new Set(judges).size).toBe(judges.length);
          for (const judgeId of judges) {
            expect(scenario.judgeIds).toContain(judgeId);
            expect(isConflicted(scenario.conflicts, judgeId, teamId)).toBe(
              false,
            );
          }
        }
      }),
    );
  });
});

/** How many teams each judge in `judgeIds` has, zero included. */
function loads(
  pairs: readonly AssignmentPair[],
  judgeIds: readonly string[],
): number[] {
  return judgeIds.map(
    (judgeId) => pairs.filter((pair) => pair.judgeId === judgeId).length,
  );
}

/** 1 to 8 judges, up to 8 teams, k up to 4 but never more than the judges. */
const noConflictArb: fc.Arbitrary<AssignmentInput> = fc
  .record({
    judgeCount: fc.integer({ min: 1, max: 8 }),
    teamCount: fc.integer({ min: 0, max: 8 }),
    seed: fc.integer({ min: 0, max: 0xffffffff }),
  })
  .chain(({ judgeCount, teamCount, seed }) =>
    fc
      .integer({ min: 1, max: Math.min(4, judgeCount) })
      .map((judgesPerTeam) => ({
        judgesPerTeam,
        judgeIds: ids("j", judgeCount),
        teamIds: ids("t", teamCount),
        conflicts: [],
        existing: [],
        seed,
      })),
  );

describe("assignJudges: load spread", () => {
  it("gives 6 judges 2 teams each when 4 teams need 3 judges", () => {
    const judgeIds = ids("j", 6);
    const pairs = pairsOf(
      assignJudges(input({ judgesPerTeam: 3, judgeIds, teamIds: ids("t", 4) })),
    );

    expect(loads(pairs, judgeIds)).toEqual([2, 2, 2, 2, 2, 2]);
  });

  it("property: with no conflicts, the busiest judge has at most one team more than the least busy", () => {
    fc.assert(
      fc.property(noConflictArb, (scenario) => {
        const judgeLoads = loads(
          pairsOf(assignJudges(scenario)),
          scenario.judgeIds,
        );
        expect(
          Math.max(...judgeLoads) - Math.min(...judgeLoads),
        ).toBeLessThanOrEqual(1);
      }),
    );
  });
});

/** Every order of `items`. */
function permutation<T>(items: readonly T[]): fc.Arbitrary<T[]> {
  return fc.shuffledSubarray([...items], {
    minLength: items.length,
    maxLength: items.length,
  });
}

function byTeamThenJudge(a: AssignmentPair, b: AssignmentPair): number {
  return a.teamId === b.teamId
    ? a.judgeId.localeCompare(b.judgeId)
    : a.teamId.localeCompare(b.teamId);
}

describe("assignJudges: determinism and the seed", () => {
  it("property: the same input and seed give the same result", () => {
    fc.assert(
      fc.property(scenarioArb, (scenario) => {
        expect(assignJudges(scenario)).toEqual(assignJudges(scenario));
      }),
    );
  });

  it("property: the order of judges, teams, and conflicts doesn't change the result", () => {
    const shuffledArb = scenarioArb.chain((scenario) =>
      fc.record({
        scenario: fc.constant(scenario),
        judgeIds: permutation(scenario.judgeIds),
        teamIds: permutation(scenario.teamIds),
        conflicts: permutation(scenario.conflicts),
      }),
    );
    fc.assert(
      fc.property(shuffledArb, ({ scenario, ...shuffled }) => {
        expect(assignJudges({ ...scenario, ...shuffled })).toEqual(
          assignJudges(scenario),
        );
      }),
    );
  });

  it("lists the new pairs by team ID, then judge ID", () => {
    const pairs = pairsOf(
      assignJudges(
        input({
          judgesPerTeam: 2,
          judgeIds: ["j3", "j1", "j2", "j4"],
          teamIds: ["tC", "tA", "tB"],
        }),
      ),
    );

    expect(pairs).toEqual([...pairs].sort(byTeamThenJudge));
  });

  it("counts a judge or team listed twice only once", () => {
    const pairs = pairsOf(
      assignJudges(
        input({
          judgesPerTeam: 2,
          judgeIds: ["j1", "j1", "j2"],
          teamIds: ["tA", "tA"],
        }),
      ),
    );

    expect(pairs).toEqual([
      { judgeId: "j1", teamId: "tA" },
      { judgeId: "j2", teamId: "tA" },
    ]);
  });

  it("picks different judges for different seeds when judges are tied", () => {
    const picked = new Set(
      Array.from({ length: 32 }, (_, seed) => {
        const pairs = pairsOf(
          assignJudges(
            input({
              judgesPerTeam: 1,
              judgeIds: ids("j", 4),
              teamIds: ["tA"],
              seed,
            }),
          ),
        );
        return pairs[0]?.judgeId;
      }),
    );

    expect(picked.size).toBeGreaterThan(1);
  });
});

describe("assignmentSeed", () => {
  const EVENT_ID = "cmabc123def456ghi789jkl0";

  it("gives the same unsigned 32-bit integer for the same event ID", () => {
    const seed = assignmentSeed(EVENT_ID);

    expect(assignmentSeed(EVENT_ID)).toBe(seed);
    expect(Number.isInteger(seed)).toBe(true);
    expect(seed).toBeGreaterThanOrEqual(0);
    expect(seed).toBeLessThanOrEqual(0xffffffff);
  });

  it("gives different seeds for different event IDs", () => {
    const seeds = new Set(
      ["event-a", "event-b", "event-c", EVENT_ID].map(assignmentSeed),
    );

    expect(seeds.size).toBe(4);
  });
});

function samePair(a: AssignmentPair, b: AssignmentPair): boolean {
  return a.judgeId === b.judgeId && a.teamId === b.teamId;
}

/** A scenario, and the pairs a first run gave it. Skips scenarios that fail. */
const firstRunArb = scenarioArb.map((scenario) => ({
  scenario,
  result: assignJudges(scenario),
}));

describe("assignJudges: re-runs fill gaps", () => {
  it("keeps a team's existing judges and adds only the ones it still needs", () => {
    const existing = [
      { judgeId: "j1", teamId: "tA" },
      { judgeId: "j2", teamId: "tA" },
    ];
    const pairs = pairsOf(
      assignJudges(
        input({
          judgesPerTeam: 3,
          judgeIds: ["j1", "j2", "j3", "j4"],
          teamIds: ["tA"],
          existing,
        }),
      ),
    );

    expect(pairs).toHaveLength(1);
    expect(["j3", "j4"]).toContain(pairs[0]?.judgeId);
    expect(pairs[0]?.teamId).toBe("tA");
  });

  it("adds nothing to a team that already has k or more judges", () => {
    expect(
      assignJudges(
        input({
          judgesPerTeam: 2,
          judgeIds: ["j1", "j2", "j3"],
          teamIds: ["tA"],
          existing: [
            { judgeId: "j1", teamId: "tA" },
            { judgeId: "j2", teamId: "tA" },
            { judgeId: "j3", teamId: "tA" },
          ],
        }),
      ),
    ).toEqual({ ok: true, value: [] });
  });

  it("counts existing pairs in each judge's load", () => {
    // j1 already has two teams, so the new team gets j2 or j3.
    const pairs = pairsOf(
      assignJudges(
        input({
          judgesPerTeam: 1,
          judgeIds: ["j1", "j2", "j3"],
          teamIds: ["tA", "tB", "tC"],
          existing: [
            { judgeId: "j1", teamId: "tA" },
            { judgeId: "j1", teamId: "tB" },
          ],
        }),
      ),
    );

    expect(pairs).toHaveLength(1);
    expect(pairs[0]?.teamId).toBe("tC");
    expect(["j2", "j3"]).toContain(pairs[0]?.judgeId);
  });

  it("ignores existing pairs of judges or teams that are no longer in the input", () => {
    const pairs = pairsOf(
      assignJudges(
        input({
          judgesPerTeam: 2,
          judgeIds: ["j1", "j2"],
          teamIds: ["tA"],
          existing: [
            { judgeId: "j-removed", teamId: "tA" },
            { judgeId: "j1", teamId: "t-removed" },
          ],
        }),
      ),
    );

    expect(pairs).toEqual([
      { judgeId: "j1", teamId: "tA" },
      { judgeId: "j2", teamId: "tA" },
    ]);
  });

  it("names a team whose gap no eligible judge can fill", () => {
    expect(
      assignJudges(
        input({
          judgesPerTeam: 2,
          judgeIds: ["j1", "j2"],
          teamIds: ["tA"],
          conflicts: [{ judgeId: "j2", teamId: "tA" }],
          existing: [{ judgeId: "j1", teamId: "tA" }],
        }),
      ),
    ).toEqual({
      ok: false,
      errors: [{ code: "not_enough_judges", path: ["teams", "tA"] }],
    });
  });

  it("keeps an existing pair that is now conflicted, and counts it toward k (#45 decides what a later conflict does)", () => {
    expect(
      assignJudges(
        input({
          judgesPerTeam: 1,
          judgeIds: ["j1", "j2"],
          teamIds: ["tA"],
          conflicts: [{ judgeId: "j1", teamId: "tA" }],
          existing: [{ judgeId: "j1", teamId: "tA" }],
        }),
      ),
    ).toEqual({ ok: true, value: [] });
  });

  it("property: running again with the first run's pairs adds nothing", () => {
    fc.assert(
      fc.property(firstRunArb, ({ scenario, result }) => {
        fc.pre(result.ok);
        expect(
          assignJudges({ ...scenario, existing: pairsOf(result) }),
        ).toEqual({ ok: true, value: [] });
      }),
    );
  });

  it("property: after teams are added, a re-run gives k judges to each new team and nothing to the others, or names the new teams when there are fewer than k judges", () => {
    const withNewTeamsArb = firstRunArb.chain((run) =>
      fc.record({
        run: fc.constant(run),
        newTeamCount: fc.integer({ min: 1, max: 3 }),
        seed: fc.integer({ min: 0, max: 0xffffffff }),
      }),
    );
    fc.assert(
      fc.property(withNewTeamsArb, ({ run, newTeamCount, seed }) => {
        fc.pre(run.result.ok);
        const newTeamIds = ids("t-new", newTeamCount);
        const existing = pairsOf(run.result);
        const rerun = assignJudges({
          ...run.scenario,
          teamIds: [...run.scenario.teamIds, ...newTeamIds],
          existing,
          seed,
        });

        // New teams have no conflicts, so only too few judges leaves them
        // short. Then the first run had no teams, or it would have failed.
        if (run.scenario.judgeIds.length < run.scenario.judgesPerTeam) {
          expect(rerun).toEqual({
            ok: false,
            errors: newTeamIds.map((teamId) => ({
              code: "not_enough_judges",
              path: ["teams", teamId],
            })),
          });
          return;
        }

        const added = pairsOf(rerun);
        for (const pair of added) {
          expect(newTeamIds).toContain(pair.teamId);
          expect(existing.some((e) => samePair(e, pair))).toBe(false);
        }
        for (const judges of Object.values(judgesByTeam(added, newTeamIds))) {
          expect(judges).toHaveLength(run.scenario.judgesPerTeam);
        }
      }),
    );
  });

  it("property: after a judge is removed, a re-run fills only that judge's teams, one judge each, and keeps every other pair", () => {
    const withRemovedJudgeArb = firstRunArb
      .filter(({ scenario }) => scenario.judgeIds.length > 0)
      .chain((run) =>
        fc.record({
          run: fc.constant(run),
          removed: fc.constantFrom(...run.scenario.judgeIds),
        }),
      );
    fc.assert(
      fc.property(withRemovedJudgeArb, ({ run, removed }) => {
        fc.pre(run.result.ok);
        const kept = pairsOf(run.result).filter((p) => p.judgeId !== removed);
        const theirTeams = pairsOf(run.result)
          .filter((p) => p.judgeId === removed)
          .map((p) => p.teamId)
          .sort();
        const rerun = assignJudges({
          ...run.scenario,
          judgeIds: run.scenario.judgeIds.filter((j) => j !== removed),
          existing: kept,
        });
        if (!rerun.ok) {
          // Only a team that lost its judge can now be short.
          for (const error of rerun.errors) {
            expect(theirTeams).toContain(error.path[1]);
          }
          return;
        }

        const added = rerun.value;
        expect(added.map((p) => p.teamId).sort()).toEqual(theirTeams);
        for (const pair of added) {
          expect(pair.judgeId).not.toBe(removed);
          expect(kept.some((k) => samePair(k, pair))).toBe(false);
          expect(
            isConflicted(run.scenario.conflicts, pair.judgeId, pair.teamId),
          ).toBe(false);
        }
      }),
    );
  });
});
