import type { EventStatus } from "@/domain/rubric";

/** Teams see the ranking, their averages, and comments only once released. */
export function canTeamSeeResults(status: EventStatus): boolean {
  void status;
  return false;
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

export function buildTeamResults(input: TeamResultsInput): TeamResults {
  void input;
  return { ranking: [], averages: [], comments: [] };
}

/** The demo URL if it's http or https, else null, so no other scheme is linked. */
export function safeDemoUrl(url: string | null): string | null {
  void url;
  return null;
}
