import type { EventStatus } from "@/domain/rubric";

/**
 * Judges can be assigned while the event is DRAFT or JUDGING (decided on
 * 2026-12-05). During judging a re-run fills the gaps of teams and judges
 * that joined late; once judging closes, no judge could score a new
 * assignment. Every assignment write must check this.
 */
export function canAssignJudges(status: EventStatus): boolean {
  return status === "DRAFT" || status === "JUDGING";
}

/** A judge (their JUDGE EventMember ID) and a team in one event. */
export type AssignmentPair = { judgeId: string; teamId: string };

export type AssignmentInput = {
  /** k: how many judges each team gets. */
  judgesPerTeam: number;
  judgeIds: readonly string[];
  teamIds: readonly string[];
  conflicts: readonly AssignmentPair[];
  /** The event's assignments so far. They stay put and count toward k. */
  existing: readonly AssignmentPair[];
  /** Picks among equally good judges. The same seed gives the same result. */
  seed: number;
};

export type AssignmentErrorCode = "not_enough_judges";

export type AssignmentError = {
  code: AssignmentErrorCode;
  path: (string | number)[];
};

export type AssignmentResult =
  | { ok: true; value: AssignmentPair[] }
  | { ok: false; errors: AssignmentError[] };

/**
 * Gives every team exactly k distinct judges, never one conflicted with it,
 * and returns the new pairs by team ID, then judge ID. If some team has
 * fewer than k eligible judges, returns an error naming each such team (in
 * team ID order) and assigns nothing.
 *
 * The IDs are deduplicated and sorted first, so their order doesn't matter.
 * Teams are visited in an order shuffled by `seed`; each takes its
 * least-loaded eligible judges, with ties broken by the same shuffle. So
 * the same input and seed always give the same pairs, and with no conflicts
 * the loads stay within one of each other (docs/explore/43-assign-judges.md).
 */
export function assignJudges(input: AssignmentInput): AssignmentResult {
  const judgeIds = uniqueSorted(input.judgeIds);
  const teamIds = uniqueSorted(input.teamIds);
  const conflicted = new Set(input.conflicts.map(pairKey));

  // Existing pairs of judges and teams still in the input stay put: they
  // count toward k, even if the pair has since been conflicted, and they
  // set each judge's starting load. Pairs of anyone else are ignored.
  const judgesOn = new Map(
    teamIds.map((teamId) => [teamId, new Set<string>()]),
  );
  const load = new Map(judgeIds.map((judgeId) => [judgeId, 0]));
  const loadOf = (judgeId: string) => load.get(judgeId) ?? 0;
  for (const { judgeId, teamId } of input.existing) {
    const onTeam = judgesOn.get(teamId);
    if (onTeam && load.has(judgeId) && !onTeam.has(judgeId)) {
      onTeam.add(judgeId);
      load.set(judgeId, loadOf(judgeId) + 1);
    }
  }
  const judgesOnTeam = (teamId: string) => judgesOn.get(teamId) ?? new Set();
  const needOf = (teamId: string) =>
    Math.max(0, input.judgesPerTeam - judgesOnTeam(teamId).size);
  const eligibleFor = (teamId: string) =>
    judgeIds.filter(
      (judgeId) =>
        !judgesOnTeam(teamId).has(judgeId) &&
        !conflicted.has(pairKey({ judgeId, teamId })),
    );

  const errors: AssignmentError[] = teamIds
    .filter((teamId) => eligibleFor(teamId).length < needOf(teamId))
    .map((teamId) => ({ code: "not_enough_judges", path: ["teams", teamId] }));
  if (errors.length > 0) {
    return { ok: false, errors };
  }

  const random = mulberry32(input.seed);
  const pairs: AssignmentPair[] = [];
  for (const teamId of shuffled(teamIds, random)) {
    // Array.prototype.sort is stable, so judges with equal loads keep their
    // shuffled order.
    const picked = shuffled(eligibleFor(teamId), random)
      .sort((a, b) => loadOf(a) - loadOf(b))
      .slice(0, needOf(teamId));
    for (const judgeId of picked) {
      load.set(judgeId, loadOf(judgeId) + 1);
      pairs.push({ judgeId, teamId });
    }
  }
  return { ok: true, value: pairs.sort(byTeamThenJudge) };
}

/**
 * The seed for an event's assignment: the event ID's 32-bit FNV-1a hash. A
 * run is reproducible for one event and differs from event to event.
 */
export function assignmentSeed(eventId: string): number {
  let hash = 0x811c9dc5;
  for (let i = 0; i < eventId.length; i += 1) {
    hash ^= eventId.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193);
  }
  return hash >>> 0;
}

function pairKey({ judgeId, teamId }: AssignmentPair): string {
  return JSON.stringify([judgeId, teamId]);
}

/** Compares by UTF-16 code units, so the order doesn't depend on a locale. */
function compareIds(a: string, b: string): number {
  if (a === b) {
    return 0;
  }
  return a < b ? -1 : 1;
}

function byTeamThenJudge(a: AssignmentPair, b: AssignmentPair): number {
  return compareIds(a.teamId, b.teamId) || compareIds(a.judgeId, b.judgeId);
}

function uniqueSorted(values: readonly string[]): string[] {
  return [...new Set(values)].sort(compareIds);
}

/** mulberry32: a small seeded PRNG giving numbers in [0, 1). */
function mulberry32(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 0x100000000;
  };
}

/** A Fisher–Yates shuffle of a copy of `values`, driven by `random`. */
function shuffled(values: readonly string[], random: () => number): string[] {
  const result = [...values];
  for (let i = result.length - 1; i > 0; i -= 1) {
    const j = Math.floor(random() * (i + 1));
    const atI = result[i];
    const atJ = result[j];
    if (atI !== undefined && atJ !== undefined) {
      result[i] = atJ;
      result[j] = atI;
    }
  }
  return result;
}
