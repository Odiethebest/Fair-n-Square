# HW5 Retrospective

## What I built

I built `/fix-issue` around the workflow our Fair-n-Square team already used for GitHub issues. The skill reads the acceptance criteria, explores the relevant code, writes a plan, implements it in steps, and collects evidence before opening a PR. The STOPs make the decisions visible at the points where they matter, including the plan, failing tests, implementation diffs, and the push. I used Codex to operate all three runs. Claude Code followed the skill and made the changes, and Codex answered the STOPs. The run records therefore show agent review. [Skill and version history](../../.claude/skills/fix-issue/CHANGELOG.md).

I added Playwright MCP at project scope and pinned it to `0.0.86` so the connection can be reproduced from the repo. It gave Claude Code a way to exercise the running app and inspect what the browser received. In the home-page run, I signed in manually in Chrome, and the browser session let Claude verify that the signed-in link opened the event creation form. In the security-header run, Playwright made it possible to read response headers and console messages after the planned `curl` command was denied by the project's permissions. [MCP setup](mcp-setup.md) · [Run 1](run1-review.md) · [Run 2](run2-review.md).

## What changed after the first two runs

The first two runs showed that the instructions needed to specify what counts as evidence. The home-page run saved two identical screenshots for separate criteria and applied a filter to hide an avatar. The security-header run drew overlays into the page to report header and console results. Those results came from browser tools, and the screenshots showed summaries Claude had added. The exported sessions also collapsed many MCP calls, which made it hard to trace a claim back to a specific tool result. [Run 1](run1-review.md) · [Run 2](run2-review.md).

For v2, I limited screenshots to one per real page state and required a short text record of the tool and decisive output for each check. Headers and console messages are recorded in text instead. I also made the RED and GREEN commits explicit and added a check against the project's command permissions before implementation. I had deliberately left C.L.E.A.R. undefined in v1 to see how a run handled it. Both v1 runs spent time searching for a definition, so v2 tells Claude to report that the review was skipped when `CLAUDE.md` has no definition. [Version history](../../.claude/skills/fix-issue/CHANGELOG.md).

## What v2 showed

Run 3 used v2 to build the signed-in `/events` list. It produced two separate RED/GREEN pairs and finished with 136 passing tests. The Playwright record showed three distinct entries, no horizontal overflow at 375 px, a working organizer link, and a signed-out redirect in a separate browser context. The single screenshot captured the status and role line. The ordering check used timestamps inferred from event IDs, so the stored `createdAt` values remained unverified in the browser. With only one test account, browser checks for multiple roles on one event, entries with no manage link, the empty state, and isolation between accounts remained open. [Run 3](run3-review.md).

The commit sequence was a concrete improvement. Codex still had to intervene when parallel Playwright calls left a permission prompt pending, and it chose the smaller screenshot after the full list was rejected for showing event names. Because the three runs covered different issues, their durations aren't comparable, so I point to specific changes in behavior rather than claim a speedup. [Run 3](run3-review.md).

## What I would build next

I would add a repeatable development fixture with two test accounts, neutral event names, and organizer, judge, and team memberships. One account would start empty, and the fixture would give the other account multiple roles and events with known creation times. That would let the next run verify the open cases and make screenshots easier to share. I would also change the skill in two ways: make one Playwright call at a time in manual permission mode, and run typecheck, lint, tests, and the format check as separate commands, so each result is visible in the export. [Run 3 follow-ups](run3-review.md#v3-candidates).
