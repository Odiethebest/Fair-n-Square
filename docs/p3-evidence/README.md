# Project 3 evidence, checked 2026-12-05

Issue: [#112](https://github.com/Odiethebest/Fair-n-Square/issues/112). Yunhong produced every item below in a Claude Code session on 2026-12-05 (session `96cd3e84`) and checked it against command output or GitHub data. Times are UTC unless marked PST. No credentials, tokens, email addresses, or Clerk user IDs appear here or in the screenshots.

| Section                                                                             | Rubric item                   | Files                                                                                        |
| ----------------------------------------------------------------------------------- | ----------------------------- | -------------------------------------------------------------------------------------------- |
| [1. Gitleaks pre-commit hook](#1-gitleaks-pre-commit-hook-58-local-check)           | Security gates                | [`scripts/gitleaks-hook-test.sh`](scripts/gitleaks-hook-test.sh)                             |
| [2. RED → GREEN re-run](#2-red--green-history-re-run)                               | TDD                           | [`scripts/tdd-rerun.sh`](scripts/tdd-rerun.sh)                                               |
| [3. Auto-memory](#3-auto-memory)                                                    | CLAUDE.md and memory          | —                                                                                            |
| [4. Security-reviewer usage](#4-security-reviewer-sub-agent-usage)                  | Custom agent                  | PR comments and bodies                                                                       |
| [5. Coverage](#5-coverage)                                                          | Coverage ≥ 70%                | CI run                                                                                       |
| [6. Skill versions](#6-clear-review-skill-versions)                                 | Custom skills                 | Tags on origin                                                                               |
| [7. Browser checks at 375 px](#7-375-px-browser-checks-for-pr-104-57-and-pr-106-60) | Judge screens at 375 px (DoD) | [`browser-check/`](browser-check/), [`scripts/browser-check.cjs`](scripts/browser-check.cjs) |

## 1. Gitleaks pre-commit hook (#58), local check

Run in a throwaway `alpine:3` container (`--rm`), with the repository's `.githooks/pre-commit` mounted read-only, using [`scripts/gitleaks-hook-test.sh`](scripts/gitleaks-hook-test.sh). The container downloaded the pinned gitleaks 8.30.1 release and verified its SHA-256 (`551f6fc8…f2470eb`, the same pin as CI's `secrets` job). It created a temp repo, set `core.hooksPath`, and generated a random, fake GitHub-token-shaped string inside the container. Nothing touched the host repository, and the container was removed.

| Case                                         | Result                                                                                                                                  |
| -------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------- |
| Clean commit                                 | Committed ("no leaks found")                                                                                                            |
| Staged file with the synthetic `ghp_…` token | **Blocked**, exit 1. Finding `RuleID: github-pat`, `Secret: REDACTED`; the token never appeared in the output. Commit count stayed at 1 |
| gitleaks removed from `PATH`                 | **Blocked**, exit 1, with the hook's install message                                                                                    |

## 2. RED → GREEN history, re-run

[`scripts/tdd-rerun.sh`](scripts/tdd-rerun.sh) checked out each commit in a temporary detached worktree (sharing `node_modules` through a junction, removed afterwards) and ran the test file the RED commit added.

| Feature                                    | RED       | Result at RED                                                     | GREEN     | Result at GREEN |
| ------------------------------------------ | --------- | ----------------------------------------------------------------- | --------- | --------------- |
| #5 scoring (Ziqi)                          | `25ec943` | 4 failed (4), AssertionError, 0 syntax/import errors              | `d0cf13e` | 4 passed        |
| #41 status transitions (Ziqi)              | `fba1d5e` | 19 failed, 3 passed (22), AssertionError, 0 syntax/import errors  | `9bc4d0a` | 22 passed       |
| #42 invite expiry (Ziqi)                   | `2aa99c5` | 6 failed, 2 passed (8), AssertionError, 0 syntax/import errors    | `749ec7e` | 8 passed        |
| #57 locking and score validation (Yunhong) | `aaac55b` | 12 failed, 3 passed (15), AssertionError, 0 syntax/import errors  | `844ab5a` | 15 passed       |
| #60 team results visibility (Yunhong)      | `8586f9d` | 13 failed, 10 passed (23), AssertionError, 0 syntax/import errors | `a66c163` | 23 passed       |

`[REFACTOR]` commits on `main`: `4c60c19` (#5, extract a mean helper) and `6b12a49` (#78, move adding a criterion row into a pure function).

## 3. Auto-memory

Claude Code's auto-memory lives outside the repository (`~/.claude/projects/<project>/memory/`), so it can't be committed. One memory from this work, quoted from the session transcript:

- **Written** 2026-12-06T00:19:48Z (12/5 16:19 PST) as `pr101-third-auth-exception.md`, type `project`, with an index line in `MEMORY.md`:
  > Pending follow-up for PR #101 (security-reviewer agent): add the invite-join authorization exception, but only after PR #100 merges … **Why:** without the update, the agent would wrongly flag the join code. Yunhong decided on 2026-12-05 to wait until #100 is merged, so the agent never describes a rule that isn't on `main`. **How to apply:** check `gh pr view 100 --json state` first. Only when it's MERGED: update rule 1 in the agent …
- **Recalled** after the session's context was compacted: the index line was loaded back into context, and the follow-up stayed deferred.
- **Retired** 2026-12-06T01:03:34Z (17:03 PST). After #100 merged, `.claude/agents/security-reviewer.md` on `main` already listed the third exception (added by Ziqi in merge `802e0de`), so the memory was deleted rather than left stale.

## 4. Security-reviewer sub-agent usage

Runs of `claude -p --agent security-reviewer` (read-only: Read, Grep, Glob) on saved diffs:

| PR               | Where the output is                                                                               | Outcome                                                                          |
| ---------------- | ------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------- |
| #89 (Ziqi's #41) | [comment](https://github.com/Odiethebest/Fair-n-Square/pull/89#issuecomment-7447861206)           | Run 1: one question (refused status changes not logged); run 2: no findings      |
| #99 (#53)        | [comment](https://github.com/Odiethebest/Fair-n-Square/pull/99#issuecomment-7447860936), PR body  | No findings                                                                      |
| #101 (#54)       | [comment](https://github.com/Odiethebest/Fair-n-Square/pull/101#issuecomment-7448093471), PR body | Negative control: a planted `requireUser()`-only query was reported as a blocker |
| #104 (#57)       | PR body                                                                                           | Question on the lock re-check → RED `d981302`, GREEN `d418491` (event-row lock)  |
| #106 (#60)       | PR body                                                                                           | Question on an unlogged race-path 404, kept consistent with existing queries     |
| #107 (#63)       | PR body                                                                                           | Question on an exact-version claim → note corrected in `7754e59`                 |

## 5. Coverage

- CI on `main` at `8902de9` ([run 47595886824](https://github.com/Odiethebest/Fair-n-Square/actions/runs/47595886824), `coverage` job): 500 tests, **95.72% lines**, 90.75% branches. Scope: `src/domain`, `src/server`, `src/lib`.
- Files below 90% lines in a local run of the same tree: `src/server/db.ts` (0%, replaced by the test client by design), `src/server/prisma-errors.ts` (0%), `src/server/queries/events.ts` (88.9%), `src/server/actions/invites.ts` (88.9%).
- Not measured: `src/app` (UI), left to E2E (#61/#62, not started).

## 6. Clear-review skill versions

Both tags are on origin (`git ls-remote --tags origin "yunhong-skill-*"`):

- `yunhong-skill-v1` → `4fadbdf` (v1).
- `yunhong-skill-v2` → `c98298e` (annotated; the tag object is `445dd48`). That commit adds the CHANGELOG entry "v2 — validated on PR #69", the current v2 `SKILL.md`, the archived v1 (`history/SKILL.v1-read-only.md`), and the Run 3 v2 export.

## 7. 375 px browser checks for PR #104 (#57) and PR #106 (#60)

Run on 2026-12-05 against `main` at `8902de9`, which has both PRs merged. **22 checks passed and 0 failed.** Screenshots and the raw [`results.json`](browser-check/results.json) are in [`browser-check/`](browser-check/). This was a scripted manual check, not an E2E suite in CI.

**Environment.** Everything was temporary and has since been removed.

- A detached worktree at `8902de9` ran `next dev` on port 3100.
- The database was a throwaway `postgres:17` container on `localhost:55432`, database `fns_browser`.
- The worktree's `.env` held only the Clerk development keys, which Yunhong copied without printing them, plus the local test database URL for both `DATABASE_URL` and `DATABASE_URL_UNPOOLED`. No Neon or production URL was copied.
- `src/server/db.ts` was patched only in that worktree to use `@prisma/adapter-pg`, because the app's runtime client needs Neon.
- The seed ran through a temporary runner (below), because `prisma/seed.mts` does nothing on Node 22 (finding 1). The runner and [`scripts/browser-check.cjs`](scripts/browser-check.cjs) both refused any database URL that wasn't `localhost:55432/fns_browser`.
- Yunhong signed in to Clerk by hand in a visible Chromium window. The script read the signed-in user's ID from the session, passed it only to the seed, and masked it in any output.
- The seed reported 6 teams, 4 judges and 18 assignments, 14 of them submitted.

<details>
<summary>The temporary seed runner (<code>seed-run.mts</code>, in the worktree only)</summary>

```ts
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "./src/generated/prisma/index.js";
import { seedDemoEvent } from "./prisma/seed.mts";

const url = process.env.DATABASE_URL_UNPOOLED ?? "";
const userId = process.env.SEED_USER_ID ?? "";
if (!/@localhost:55432\/fns_browser$/.test(url)) {
  throw new Error("refusing to seed: not the disposable test database");
}
if (!/^user_[A-Za-z0-9]+$/.test(userId)) {
  throw new Error("SEED_USER_ID has an unexpected format");
}

const db = new PrismaClient({
  adapter: new PrismaPg({ connectionString: url }),
});
try {
  const s = await seedDemoEvent(db, { userId, now: new Date() });
  console.log(
    `seeded: ${s.teams} teams, ${s.judges} judges, ${s.assignments} assignments (${s.submitted} submitted)`,
  );
} finally {
  await db.$disconnect();
}
```

</details>

**Results** (viewport 375 × 812, mobile, touch):

| #   | PR   | Check                                                                                      | Result | Screenshot                                                                          |
| --- | ---- | ------------------------------------------------------------------------------------------ | ------ | ----------------------------------------------------------------------------------- |
| 1   | —    | Demo event seeded for the signed-in user                                                   | PASS   | —                                                                                   |
| 2–9 | both | No horizontal scroll on all 8 screens (`scrollWidth` 375 = `clientWidth` 375)              | PASS   | all                                                                                 |
| 10  | #104 | `/events` shows a "Score teams" link                                                       | PASS   | [01](browser-check/01-events.png)                                                   |
| 11  | #106 | `/events` shows a "Team page" link                                                         | PASS   | [01](browser-check/01-events.png)                                                   |
| 12  | #104 | Judge list shows assigned teams with badges (4 teams, 2 to score)                          | PASS   | [02](browser-check/02-judge-list.png)                                               |
| 13  | #104 | A blank score shows "Enter a score."                                                       | PASS   | [03](browser-check/03-score-form.png), [04](browser-check/04-score-form-errors.png) |
| 14  | #104 | An out-of-range score (11 on 1–10) shows "The score is outside the event's scale."         | PASS   | [04](browser-check/04-score-form-errors.png)                                        |
| 15  | #104 | The typed value is kept after a failed submit                                              | PASS   | [04](browser-check/04-score-form-errors.png)                                        |
| 16  | #104 | After a valid submit, the team shows "Submitted" (3 of 4)                                  | PASS   | [05](browser-check/05-judge-list-after-submit.png)                                  |
| 17  | #106 | Before release, the team page shows project details and hides results                      | PASS   | [06](browser-check/06-team-before-release.png)                                      |
| 18  | #104 | After the organizer clicks "Close judging", the form is read-only and has no submit button | PASS   | [07](browser-check/07-score-form-closed.png)                                        |
| 19  | #106 | After "Release results", the team page shows the Ranking                                   | PASS   | [08](browser-check/08-team-after-release.png)                                       |
| 20  | #106 | The own team is marked "(your team)"                                                       | PASS   | [08](browser-check/08-team-after-release.png)                                       |
| 21  | #106 | The "Your scores by criterion" averages are shown                                          | PASS   | [08](browser-check/08-team-after-release.png)                                       |
| 22  | #106 | The team page shows no judge user IDs, and the comments carry no judge names               | PASS   | [08](browser-check/08-team-after-release.png)                                       |

**Screenshots reviewed by eye.** They show only seeded demo data and Clerk's default avatar, with no name, email, or user ID. A stale screenshot from an earlier attempt, taken before the seed worked, was deleted, so the folder holds only the 22/22 run.

**Three non-blocking findings** from setting this up:

1. **The seed needs Node 24.** `prisma/seed.mts` runs `main()` only when `import.meta.main` is true, and it relies on native `.mts` type stripping. On Node 22.14 the seed silently does nothing, with no error and no rows, while the README says "Node.js 20.9 or later". Either raise the documented version to Node 24, or make the seed work on older Node.
2. **`SEED_USER_ID` wasn't in Yunhong's `.env`**, so `npm run db:seed` would have failed as documented. The check took the ID from the Clerk session instead.
3. **The `/events` links run together.** "Score teams" and "Team page" have no gap between them ([`01-events.png`](browser-check/01-events.png)), so at 375 px they read as one link. The cause is two inline-block `Link`s with no spacing in `src/app/events/page.tsx`. Real users won't see this, because the domain doesn't let a team member also judge in the same event; only the seed user holds both roles. It matters only for demos run from the seed.

**Not covered:** the organizer pages (#59, #43), real assignment generation (#43), and Playwright tests in CI (#61, #62).
