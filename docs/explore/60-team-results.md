# Explore: #60, teams see their results after release

Read-only exploration before planning. Issue: <https://github.com/Odiethebest/Fair-n-Square/issues/60>.

## What exists

- `src/domain/scoring.ts` has `weightedScore`, `teamScores` (per-judge z-scores, needs each assignment's `judgeId`), and `rankTeams` (rank, then shared ranks for full ties). There's no function yet that goes from an event's assignments and scores to a ranking with unranked teams; #59 (Ziqi, not started) needs the same.
- `requireEventRole(eventId, roles)` returns `{ userId, eventId }` only. The TEAM membership's `teamId` has to be read separately. A user holds at most one TEAM membership per event (unique `(eventId, userId, role)`), and the `CHECK` makes `teamId` non-null exactly for TEAM, so "the user's team" is well defined.
- `Team` has `name`, `description`, `tableNumber`, `demoUrl`. Nothing renders `demoUrl` yet, and nothing validates its scheme on write (team editing is #47).
- `Assignment` has `judgeId`, `teamId`, `comment`, `submittedAt`, and `scores` (`criterionId`, `value`). Only submitted assignments count (domain rules: normalization and team score use submitted assignments).
- `/events` (`src/app/events/page.tsx`) links organizers to `/manage`. #57 (PR #104, not merged) adds a "Score teams" link for judges in the same spot.
- Integration tests: `tests/factories.ts` has `createEvent`, `createTeam`, `createMember`, `createAssignment`; `signInAs` stubs Clerk.

## Rules that apply

- Visibility (domain rules): before `RELEASED`, teams see only their own team details. After, all members see the ranking, and each team also sees its own per-criterion averages and comments. Judge names are never shown to teams.
- The issue adds: judge names **and IDs** never reach the team page, checked on the DTO; the team comes from the membership, never the client; comments are plain text.

## Decisions

- The ranking for teams lists rank and team name only (no z-scores or mean weighted scores): the issue asks for "the event's ranking", and raw z-scores mean little to a team. Unranked teams (no submissions) are listed after the ranked ones.
- Per-criterion averages use the team's submitted assignments only; with none, each average is `null`.
- Comments are the non-empty comments of the team's submitted assignments, without any judge field, in submission order.
- Before `RELEASED` the query doesn't read assignments or scores at all, so results can't leak through a later UI bug.
- `demoUrl` is shown only when it parses as an `http:` or `https:` URL (a pure helper in the domain), and opened with `rel="noopener noreferrer nofollow"`. The server never fetches it.
