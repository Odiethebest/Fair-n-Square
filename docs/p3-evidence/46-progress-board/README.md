# #46 browser check: live progress board for organizers

Run on 2026-12-07 (PST) by Yunhong in a Claude Code session, against `feat/46-progress-board` (from `ca187fc`, plus the fix found here, `5f12cd3` RED and `a541a03` GREEN), with the Playwright MCP server driving Chromium. No credentials, tokens, email addresses, or Clerk user IDs appear here or in the screenshots. Each screenshot is of `<main>` only, or (07) starts below the header where the account avatar sits.

## Environment

- `next dev` on port 3046 in the worktree `F:\projects\fns-46`, with `DATABASE_ADAPTER=pg` and `DATABASE_URL` pointing at `fns_46_browser`, a database used only by this check, in the throwaway `postgres:17` container on `localhost:55432`. It was migrated with `prisma migrate deploy`. No Neon or production URL was used.
- Clerk: the development instance's keys, in the worktree's gitignored `.env`, which Yunhong copied without printing it. Yunhong signed in by hand.
- Data: Yunhong created two events through `/events/new` (Impact 60, Execution 40, scale 1–10, k = 3), so Yunhong is their organizer. A SQL script that refuses any database but `fns_46_browser` then added the rest:
  - **"Browser check #46":** set to `JUDGING`, with four judges. Their `createdAt` values were inserted out of order, so only join order makes them Judges 1–4. Five teams, 15 assignments, 10 of them submitted.
  - **"Empty board #46":** one judge and one team, no assignments.
- Seeded scores (weighted = 0.6 × Impact + 0.4 × Execution):
  - Aurora: Judge 1 gave 9, Judges 2 and 3 gave 5, so Judge 1 is an outlier (4 from 5; the threshold is 2.7).
  - Judge 2 scored 5 on all three of their teams, so Judge 2 is flat.
  - Beacon, Cobalt, Delta, and Ember have pending reviews.

## Viewport

375 px checks used Chrome's device emulation (`Emulation.setDeviceMetricsOverride`, 375 × 812, scale 1, mobile), as in #47's check. Playwright MCP resets its own viewport between calls, so each check measured and took its screenshot in one call. On the first attempt, a screenshot taken after such a reset looked clipped on the right. The DOM showed no overflow (16 px padding on both sides, no element past it), so it was retaken under emulation. Screenshots 02–04 still show a slightly narrower right margin. That is the same artifact: the measurements in the table are from the DOM.

| Width          | `scrollWidth` = `clientWidth` | `<main>` left / width / right gap                     |
| -------------- | ----------------------------- | ----------------------------------------------------- |
| 375 (emulated) | 375 = 375                     | 0 / 375 (16 px padding each side); 0 elements past it |
| 768            | 754 = 754                     | 41 / 672 / 41 (within `clientWidth`)                  |
| 1280           | 1265 = 1265                   | 297 / 672 / 296                                       |

## Results

| #   | Criterion      | Check                                                                                                                                                                                                                                                                      | Result | Screenshot                         |
| --- | -------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------ | ---------------------------------- |
| 1   | AC1            | Per team: Aurora 3 of 3, Beacon 2 of 3, Cobalt 2 of 3, Delta 1 of 3, Ember 2 of 3, with "Waiting on Judge N" (Delta "Judge 1, Judge 3"). Per judge: 2 of 4, 3 of 3, 3 of 4, 2 of 4. Totals: 10 of 15 reviews, 2 unusual scores                                             | PASS   | [01](01-board-flags-375.png)       |
| 2   | AC1 (#44)      | Outlier "Judge 1 gave 9.00; the others average 5.00" on Aurora; "Flat: gave every team 5.00" on Judge 2                                                                                                                                                                    | PASS   | [01](01-board-flags-375.png)       |
| 3   | AC1            | Judges are numbered by join order, not by insertion order or ID                                                                                                                                                                                                            | PASS   | 01                                 |
| 4   | AC2            | Beacon's pending review submitted in the database (9/9): within one poll the board showed 11 of 15, Beacon 3 of 3, and two new outliers (Judge 2 vs 7.80, Judge 4 vs 5.80). Unusual scores went to 4. A `window` marker set beforehand survived, so the page didn't reload | PASS   | [02](02-polled-update-375.png)     |
| 5   | AC2            | Polls 5,060 ms and 5,059 ms apart (Resource Timing)                                                                                                                                                                                                                        | PASS   | —                                  |
| 6   | AC3            | `GET /api/events/<id>/progress` as the organizer: 200, `Cache-Control: no-store`, keys `id, name, status, judgesPerTeam, teams, judges`, and none of the judges' membership IDs or Clerk user IDs in the body                                                              | PASS   | —                                  |
| 7   | AC3            | Organizer role removed in the database while the board was open: the next poll got a 404, the board said "Stopped updating…", kept the last data, and sent 0 requests in the next 12 s. The server logged `authz_denied` / `missing_role` with the event ID and no user ID | PASS   | [04](04-stopped-after-404-375.png) |
| 8   | AC3            | Without the role, the page itself is a 404 ("This page could not be found."), and a malformed event ID on the API is a 404                                                                                                                                                 | PASS   | —                                  |
| 9   | AC3            | Signed out (a new browser context, before and after it had Clerk's dev-browser cookies): the API answers 307 toward Clerk, not 404, with no board data. See "Defect found and fixed"                                                                                       | PASS   | —                                  |
| 10  | AC3            | After the fix, a 307 like Clerk's on a poll: "Stopped updating…" after one request, then 0 requests in 11 s                                                                                                                                                                | PASS   | —                                  |
| 11  | Error handling | API forced to 500 (Playwright route): "Couldn't refresh. Showing the last data and trying again.", data kept, no reload. Back to "Updates every 5 seconds." once the API recovered                                                                                         | PASS   | [03](03-retrying-375.png)          |
| 12  | AC4            | "Empty board #46": "No assignments yet", an explanation, and "Go to assignments" (`/events/<id>/manage/assignments`)                                                                                                                                                       | PASS   | [05](05-empty-state-375.png)       |
| 13  | Manage page    | Links: Teams and invites, Assignments, **Progress**, Results. Nothing else on the page changed                                                                                                                                                                             | PASS   | [06](06-manage-link-375.png)       |
| 14  | 375 px         | No sideways scroll on the board, the empty state, or the manage page. The long team name wraps beside its count                                                                                                                                                            | PASS   | 01–06                              |
| 15  | Desktop        | `<main>` centered at 672 px at 768 and 1280                                                                                                                                                                                                                                | PASS   | [07](07-board-desktop-1280.png)    |
| 16  | —              | Console: 0 errors, except the two caused on purpose (the forced 500 and the 404 after the role was removed). The warnings are Clerk's development-key notice and an unused preload of its UI script                                                                        | PASS   | —                                  |

The other roles (judge, team member, non-member, another event's organizer) and a signed-out call are covered by `tests/integration/progress.test.ts`, which checks each against the route handler.

## Defect found and fixed

The plan expected Clerk to answer a signed-out `fetch` with a 404, from reading `auth.protect()`. In the browser, the signed-out request got a 307 from Clerk instead. Following it fails on CORS ("Failed to fetch"), so the board treated it as a temporary failure and retried forever. It leaked no data, but it broke the rule that polling stops after an authorization failure. Fix:

- `5f12cd3` [RED]: a `pollOutcome` test that fails on its assertion.
- `a541a03` [GREEN]: the board fetches with `redirect: "manual"`, and `pollOutcome` treats the resulting `opaqueredirect` as "stop".

Check 10 shows the fixed behavior.

## Notes

- The round "N" badge is Next.js's dev-tools overlay, shown only by `next dev`.
- After the role was removed, the stopped board still shows the data it already had, and fetches nothing new.
- Organizer role restored, browser closed, and dev server stopped at the end.
