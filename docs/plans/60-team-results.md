# Plan: #60, teams see their results after release

Issue: <https://github.com/Odiethebest/Fair-n-Square/issues/60>. Explore note: [`../explore/60-team-results.md`](../explore/60-team-results.md). Written in the session, not by plan mode.

1. **Docs:** this plan and the explore note.
2. **Domain, test-first** (`src/domain/team-results.ts`):
   - `canTeamSeeResults(status)`: true only for `RELEASED`.
   - `buildTeamResults({ teamId, teams, criteria, assignments })`: ranks every team with `teamScores` and `rankTeams` (unranked teams last, by name), and returns the own team's per-criterion averages and comments. Its output type has no judge field; a test checks no judge ID appears anywhere in it.
   - `safeDemoUrl(url)`: the URL if it's `http:` or `https:`, else `null`.
   - RED commit, then GREEN.
3. **Server, test-first** (`src/server/queries/team-results.ts`): `getTeamPage(eventId)`.
   - `requireEventRole(eventId, ["TEAM"])`, then the caller's TEAM membership's `teamId`.
   - Before `RELEASED`, returns the team details and `results: null` without reading assignments.
   - After, adds `buildTeamResults`.
   - Integration tests: details only before release in each earlier status; results after; another team's member sees only their own team; judges, organizers who aren't team members, non-members, and other events' members get the 404; no judge ID or name in the DTO. RED, then GREEN.
4. **UI:** `/events/[eventId]/team` (Server Component, mobile-first), and a "Team page" link on `/events` for TEAM members.
5. **Docs:** README features and routes, plan index row.
