# Plan: #43 Assign judges to teams automatically (US4)

Issue #43 · Branch `feat/43-assign-judges` (worktree `/private/tmp/fair-n-square-issue-42`, from `main` 46a9bcf) · Explore note: `docs/explore/43-assign-judges.md`

## Context

Organizers can add teams and invite judges (#42), and judges can score their assignments (#57), but nothing creates assignments except the demo seed. So on a real event no judge ever sees a team. #43 is step 4 of the main path in #37, and Yunhong's demo video waits on it. The schema already has `Assignment` (unique per event, judge, and team) and `Conflict`, so no migration is needed. The outcome: an organizer presses "Assign judges" on `/events/[eventId]/manage/assignments`; every team gets exactly k judges, never a conflicted one, with the load spread evenly; a team that can't be filled is named and nothing is written; running it again only fills gaps.

## Decisions

Ziqi asked Claude on 2026-12-05 to make the implementation decisions itself (memory `decide-without-asking`). These answer the issue's open questions; each is also recorded in the commit bodies and the PR:

1. **Statuses:** assignment runs in `DRAFT` and `JUDGING` only (`canAssignJudges` in the domain). Teams and judges can still join during judging (#42), so a re-run then fills their gaps. After `CLOSED` no judge can score; reopening returns to `JUDGING`.
2. **A conflict declared after assignment:** #43 never deletes an assignment, because that deletes the judge's scores. An existing assignment stays put and counts toward k; the hard rules apply to the pairs #43 creates. #45 decides what declaring a conflict does to an existing assignment.
3. **All or nothing:** if any team can't be filled, every such team is named and nothing is written.
4. **Judge labels:** there are no names to show (no User table; the seed's judges aren't Clerk users). The page says "Judge 1", "Judge 2", … in join order, and "(you)" on the organizer's own judge row. Real names can be a later issue.
5. **Seed:** derived from the event ID with a 32-bit FNV-1a hash, so a run is reproducible per event and different across events.
6. **Concurrency:** the action row-locks the event first, as `submitScores` does, so two runs at once can't give a team k + 1 judges.

## Design

### Domain: `src/domain/assignment.ts` (strict TDD)

- Types: `AssignmentPair = { judgeId, teamId }`; `AssignmentInput = { judgesPerTeam, judgeIds, teamIds, conflicts: AssignmentPair[], existing: AssignmentPair[], seed: number }`; `AssignmentResult = { ok: true, value: AssignmentPair[] } | { ok: false, errors: { code: "not_enough_judges", path: ["teams", teamId] }[] }`.
- `assignJudges(input)` returns only the **new** pairs, sorted by team ID then judge ID:
  1. Dedupe and sort judge and team IDs, so input order doesn't matter.
  2. Keep existing pairs whose judge and team are both in the input; they count toward k and set each judge's starting load. Others are ignored (a removed judge's rows).
  3. A team needs `max(0, k − existing judges)`. Its eligible judges are those not conflicted with it and not already on it. Every team with fewer eligible than it needs is an error (in sorted team-ID order); if there are any, return them all and assign nothing.
  4. Visit teams in an order shuffled by a seeded PRNG (mulberry32). For each, shuffle its eligible judges with the same PRNG, stable-sort by load, take what it needs, and add one to each load.
- `assignmentSeed(eventId: string): number`: FNV-1a, unsigned 32-bit.
- `canAssignJudges(status)`: true for `DRAFT` and `JUDGING`.
- Why greedy is enough, and why it keeps max − min ≤ 1 with no conflicts: see the explore note, "The algorithm".

### Server

- **`src/server/validation/assignment-form.ts`**: `AssignJudgesErrorCode = "not_enough_judges" | "assignment_locked"` and `AssignJudgesState = { errors: FormError<…>[]; added?: number }` (reusing `FormError` from `invite-forms.ts`). A `"use server"` file may export only async functions, so the types live here. The form has no field but `eventId`, which `requireEventRole` validates with Zod itself.
- **`src/server/actions/assignments.ts`** `assignJudges(prev, formData)`:
  1. `requireEventRole(formData.get("eventId"), ["ORGANIZER"])`.
  2. In `db.$transaction(async (tx) => …)`: `tx.event.updateMany({ where: { id, status: { in: EVENT_STATUSES.filter(canAssignJudges) } }, data: { updatedAt: now } })` row-locks the event. A count of 0 returns `assignment_locked` and logs `{ msg: "assignment_locked", eventId, status }` (security.md: log edits refused by locking).
  3. Read `judgesPerTeam`, the JUDGE members' IDs (`role: "JUDGE"`, because the FK doesn't prove the role), team IDs, conflicts, and assignments of the event.
  4. Call `assignJudges` with `assignmentSeed(eventId)`. Errors go back as they are; otherwise `tx.assignment.createMany` the new pairs with `eventId`, and return `{ errors: [], added }`.
- **`src/server/queries/assignments.ts`** `getAssignmentsPage(eventId)`, organizer-only. Returns `{ id, name, status, judgesPerTeam, canAssign, judges: { number, isYou, load }[], teams: { id, name, judges: { number, isYou, submitted }[] }[] }`. Judges are numbered by `createdAt` then `id`; teams are in the order they were added; each team's judges by number. No Clerk user ID in the DTO.

### UI (plain Tailwind; works on a phone)

- **`src/app/events/[eventId]/manage/assignments/page.tsx`** (Server Component): back link, title, event name, "k judges per team", the Assign form (or "Assignments can't change after judging closes" when `canAssign` is false), one row per team with its judges ("Judge 2 (you)", "submitted"), and the judges' loads.
- **`assign-judges-form.tsx`** (client, `useActionState`): one button, disabled while pending. Maps codes to messages; `not_enough_judges` names the team from a `teamNames` map the page passes. After success it shows "Added n assignments." or "Every team already has its judges. Nothing changed.", then calls `router.refresh()` (the `add-team-form.tsx` pattern).
- **The manage page** gets an "Assignments" link next to "Teams and invites".

### Docs

- **`docs/claude/domain-rules.md`**, Assignment: runs only in `DRAFT` and `JUDGING`; never deletes an existing assignment.
- **`README.md`** lines 47 and 176: mark assignment done.
- **`docs/plans/README.md`**: a row for this plan. **The explore note**: a Results section.

## Steps (one commit each; Conventional Commits with `(#43)` and `[plan n/8]`)

Each RED adds the test and, where the module is new, a stub with the final types, so the run fails on assertions, not imports. Per the 2026-12-05 decision, there are no review stops between RED and GREEN; each RED commit body lists the failing tests. If a new property passes on its first run, break the implementation on purpose, show it fail, revert, and say so in the commit (CLAUDE.md lesson, 2026-11-20).

0. `docs(assignment)`: the explore note, this plan, and the `docs/plans/README.md` row.
1. **Hard rules.** [RED] `src/domain/assignment.test.ts`: examples (k = 3 with 4 judges and 3 teams; a conflict avoided; a team with too few eligible judges named, with nothing assigned; several short teams all named; no teams gives `[]`) and fast-check properties over random judges (0–8), teams (0–8), k (1–4), conflicts, and seeds: the result is ok exactly when every team has k eligible judges; then every team gets k distinct judges from the input and none is conflicted; otherwise the errors name exactly the short teams. Stub returns `{ ok: true, value: [] }`. [GREEN] the first k eligible judges per team.
2. **Load spread.** [RED] property: no conflicts, no existing pairs, judges ≥ k ⇒ max load − min load ≤ 1 over every judge (zero loads included). [GREEN] least-loaded first.
3. **Determinism and the seed.** [RED] properties: the same input and seed give the same output; shuffled input arrays give the same output; for 4 judges, 1 team, and k = 1, seeds 0–31 pick more than one judge. Examples for `assignmentSeed`: the same ID gives the same unsigned 32-bit value, and two IDs give different values. [GREEN] sorting, mulberry32, the per-team shuffle, and FNV-1a.
4. **Re-runs fill gaps.** [RED] properties and examples: a re-run with its own result as `existing` adds nothing; after a team is added, only that team gets pairs; after a judge is removed (from `judgeIds` and `existing`), only that judge's teams get pairs, back to k; existing pairs are never repeated in the output; a team with k or more existing judges gets none; existing pairs of judges or teams not in the input are ignored. [GREEN] use `existing`.
5. **Statuses.** [RED] `canAssignJudges` over all four statuses. [GREEN].
6. **Server.** [RED] `tests/integration/assignments.test.ts`, with stubs for the action and the query:
   - The organizer assigns in `DRAFT` and in `JUDGING`: every team has k judges, conflicts are avoided, and `added` is the count.
   - A re-run with nothing to do returns `added: 0` and keeps every row (same IDs). After a team is added, only it gets rows. After a judge's membership row is deleted, only that judge's teams get rows.
   - A short team returns `not_enough_judges` naming it, and writes nothing, not even for the teams that could be filled.
   - `CLOSED` and `RELEASED` return `assignment_locked`, write nothing, and log one warning.
   - The query returns the teams in order with numbered judges, "you" on the organizer's own judge row, loads, and submitted flags, and nothing from another event.
   - A judge, a team member, a non-member, another event's organizer, and a signed-out caller are rejected by the action and by the query, and nothing changes.

   [GREEN] the action, the query, and `assignment-form.ts`.
7. **UI:** `feat(assignment)`: the assignments page, the client form, and the manage page link. `npm run build` with placeholder DB URLs and a dummy Clerk key, as in #42.
8. **Docs:** `docs(assignment)`: `domain-rules.md`, `README.md`, and the explore note's Results.

## Verification

- After every step: `npx vitest run src/domain/assignment.test.ts` (or the integration file), then before each GREEN commit `npm test`.
- Integration tests against the local Homebrew Postgres 15 (started for the run and stopped afterwards): `TEST_DATABASE_URL="postgresql://odieyang@localhost:5433/fair_n_square_test" npm run test:integration`.
- Before calling it done: `npm run typecheck`, `npm run lint`, `npm run format:check`, `npm test`, `npm run test:integration`, `npm run test:coverage` (≥ 70% lines; aim for 90% in `src/domain`), and `npm run build` with placeholder values.
- The `security-reviewer` sub-agent on the saved diff (`git --no-pager diff main...HEAD`), since the change touches `src/`.
- Not possible here: a browser check needs a `.env` with Clerk keys, which the worktree doesn't have. The PR lists the manual steps: sign in as the organizer of the seeded event, open Assignments, run it, and check each team's judges.
- Not done without being asked: pushing, opening the PR, or posting on GitHub. The PR description (AI disclosure, C.L.E.A.R. self-check, open-question answers) is drafted for Ziqi.
