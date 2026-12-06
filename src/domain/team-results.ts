import type { EventStatus } from "@/domain/rubric";
import { rankTeams, teamScores, weightedScore } from "@/domain/scoring";

/** Teams see the ranking, their averages, and comments only once released. */
export function canTeamSeeResults(status: EventStatus): boolean {
  return status === "RELEASED";
}

export type TeamResultsInput = {
  /** The team whose averages and comments are returned. */
  teamId: string;
  /** Every team in the event. */
  teams: ReadonlyArray<{ id: string; name: string }>;
  criteria: ReadonlyArray<{ id: string; name: string; weight: number }>;
  /**
   * Every assignment in the event. `judgeId` is used only to normalize each
   * judge's scores and never appears in the result.
   */
  assignments: ReadonlyArray<{
    judgeId: string;
    teamId: string;
    submitted: boolean;
    comment: string | null;
    scores: ReadonlyArray<{ criterionId: string; value: number }>;
  }>;
};

export type RankingEntry = {
  teamId: string;
  name: string;
  /** Null for a team with no submitted assignments (unranked). */
  rank: number | null;
  isOwnTeam: boolean;
};

export type CriterionAverage = {
  criterionId: string;
  name: string;
  weight: number;
  /** Mean over the team's submitted assignments, or null if none. */
  average: number | null;
};

/** What a team sees after release. Deliberately has no judge field. */
export type TeamResults = {
  /** Ranked teams by rank (ties by name), then unranked teams by name. */
  ranking: RankingEntry[];
  /** The own team's averages, in the rubric's order. */
  averages: CriterionAverage[];
  /** The own team's non-empty comments from submitted assignments. */
  comments: string[];
};

function mean(values: ReadonlyArray<number>): number {
  return values.reduce((sum, x) => sum + x, 0) / values.length;
}

function byName(a: { name: string }, b: { name: string }): number {
  return a.name < b.name ? -1 : a.name > b.name ? 1 : 0;
}

export function buildTeamResults(input: TeamResultsInput): TeamResults {
  const weights = new Map(input.criteria.map((c) => [c.id, c.weight]));
  const done = input.assignments.filter((a) => a.submitted);

  const weighted = done.map((a) => ({
    judgeId: a.judgeId,
    teamId: a.teamId,
    weightedScore: weightedScore(
      a.scores.flatMap(({ criterionId, value }) => {
        const weight = weights.get(criterionId);
        return weight === undefined ? [] : [{ weight, score: value }];
      }),
    ),
  }));

  const scores = teamScores(weighted);
  const ranks = new Map(
    rankTeams(
      // TEMPORARY can-fail check for #128: ranks by raw mean. Reverted next.
      [...scores].map(([teamId]) => ({
        teamId,
        score: mean(
          weighted
            .filter((w) => w.teamId === teamId)
            .map((w) => w.weightedScore),
        ),
        meanWeightedScore: mean(
          weighted
            .filter((w) => w.teamId === teamId)
            .map((w) => w.weightedScore),
        ),
      })),
    ).map(({ teamId, rank }) => [teamId, rank]),
  );

  const entries: RankingEntry[] = input.teams.map((team) => ({
    teamId: team.id,
    name: team.name,
    rank: ranks.get(team.id) ?? null,
    isOwnTeam: team.id === input.teamId,
  }));
  const ranked = entries
    .filter((e) => e.rank !== null)
    .sort((a, b) => (a.rank ?? 0) - (b.rank ?? 0) || byName(a, b));
  const unranked = entries.filter((e) => e.rank === null).sort(byName);

  const own = done.filter((a) => a.teamId === input.teamId);
  const averages = input.criteria.map((c) => {
    const values = own.flatMap((a) =>
      a.scores.filter((s) => s.criterionId === c.id).map((s) => s.value),
    );
    return {
      criterionId: c.id,
      name: c.name,
      weight: c.weight,
      average: values.length > 0 ? mean(values) : null,
    };
  });

  const comments = own.flatMap((a) => {
    const text = a.comment?.trim() ?? "";
    return text.length > 0 ? [text] : [];
  });

  return { ranking: [...ranked, ...unranked], averages, comments };
}

/** The demo URL if it's http or https, else null, so no other scheme is linked. */
export function safeDemoUrl(url: string | null): string | null {
  if (url === null) {
    return null;
  }
  let parsed: URL;
  try {
    parsed = new URL(url.trim());
  } catch {
    return null;
  }
  return parsed.protocol === "http:" || parsed.protocol === "https:"
    ? parsed.href
    : null;
}
