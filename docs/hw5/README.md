# Fair-n-Square — HW5: Custom Skill + MCP Integration

My P3 team project is **Fair-n-Square**, a judging platform for hackathons,
demo days, and class showcases. An organizer creates an event with a weighted
rubric and invites judges and teams. Judges score their assigned teams from
their phones, and the final ranking normalizes each judge's scores, so a
team's result doesn't depend on which judges it drew. It is a full-stack
Next.js 16 app (App Router, Server Actions) in TypeScript, with Tailwind CSS 4,
PostgreSQL on Neon through Prisma 7, and Clerk for sign-in. So far `main` has
sign-in, a home page, event creation with a weighted rubric, the organizer's
manage page, a list of the user's events, security headers, and the scoring
rules (weighted scores, per-judge normalization, and ranking) as tested domain
functions with no UI yet. Invites, judge assignment, and the judge and team
pages are still to come.

This README is the map for HW5 grading. Each part links to its evidence.

| Part                     | What                        | Where                                                          |
| ------------------------ | --------------------------- | -------------------------------------------------------------- |
| 1. Custom Skill (50%)    | `/fix-issue` skill, v1 → v2 | [`.claude/skills/fix-issue/`](../../.claude/skills/fix-issue/) |
| 2. MCP Integration (35%) | Playwright MCP              | [`.mcp.json`](../../.mcp.json), [`mcp-setup.md`](mcp-setup.md) |
| 3. Retrospective (15%)   | 1–2 page reflection         | [`retrospective.md`](retrospective.md)                         |

**Who answered the STOPs:** Codex operated all three runs on my instruction.
It answered every STOP and permission prompt. I did the manual Clerk sign-ins
in the Playwright window. The STOP reviews are an agent's, not a human's, and
each PR's AI disclosure says so.

---

## Part 1: Custom Skill `/fix-issue`

**Purpose:** `/fix-issue <n>` takes one GitHub issue from its acceptance
criteria to an open pull request, following the team workflow in
[`CLAUDE.md`](../../CLAUDE.md). It has eight steps:

1. Read the issue and restate its criteria as Given/When/Then.
2. Create a branch.
3. Explore and write a note.
4. Write a plan.
5. Implement one plan step at a time, test-first where CLAUDE.md requires it.
6. Check the result in a browser with the Playwright MCP server.
7. Open the PR.
8. End with a summary block.

In HW4, issue #3 went through the same phases, with a separate hand-written
prompt for each one: start Explore, commit only the note, write the plan,
implement only step 2, commit step 2 with these paths, and so on (see
[the HW4 session](../hw4/sessions/2026-11-19-ziqi-part2-explore-plan-steps1-3.md)).
The skill puts those prompts, the STOPs between them, and the commit formats
into one command. `disable-model-invocation: true` means only a person typing
`/fix-issue` can start it, because it commits and opens PRs.

**Usage:**

```
/fix-issue <issue number>
```

**Files:**

```
.claude/skills/fix-issue/
├── SKILL.md            # current version (v2)
├── CHANGELOG.md        # what changed from v1 to v2, and why
└── history/
    └── SKILL.v1.md     # original version
```

Git tags `skill-v1` and `skill-v2` mark each version. Compare them with
`git diff skill-v1 skill-v2 -- .claude/skills/fix-issue/SKILL.md`.

### Test runs

| #   | Real task                                              | Skill version | Log                                                      | Result                                                                                                                                                                                                                                                                                          | Review                        |
| --- | ------------------------------------------------------ | ------------- | -------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------- |
| 1   | #14: replace the create-next-app starter page          | v1            | [log](sessions/2026-12-02-ziqi-run1-home-page.md)        | All 4 criteria pass in the browser; PR #18. Problems: C.L.E.A.R. is undefined; two screenshots are identical; the avatar was hidden with a CSS filter; the export hides what Playwright did                                                                                                     | [run1-review](run1-review.md) |
| 2   | #15: set CSP, `frame-ancestors`, and `Referrer-Policy` | v1            | [log](sessions/2026-12-02-ziqi-run2-security-headers.md) | All 3 criteria pass on the dev server and on a production build; PR #21. Problems: the screenshots are overlays Claude drew into the page; the plan used `curl`, which the project denies; the skill's commit rule clashed with `[RED]`/`[GREEN]` commits; the run switched to Chinese and back | [run2-review](run2-review.md) |
| 3   | #16: list the events I belong to at `/events`          | v2            | [log](sessions/2026-12-02-ziqi-run3-events-list.md)      | The list, the organizer link, and the signed-out redirect pass in the browser. The order is shown only indirectly, and 4 parts couldn't be checked without a second account or fixtures; PR #26. 5 of the 6 v2 changes worked, and the screenshot rules only partly                             | [run3-review](run3-review.md) |

The setup of HW5 and the review of run 1 are in
[`sessions/2026-12-02-ziqi-setup-and-run1-review.md`](sessions/2026-12-02-ziqi-setup-and-run1-review.md).

### v1 → v2 summary

| Problem observed in v1                                                                         | Evidence                                    | Change in v2                                                                                                                                                                                 | In run 3                                                                                               |
| ---------------------------------------------------------------------------------------------- | ------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------ |
| "C.L.E.A.R. review" is undefined. Both runs searched for it, and run 2 read my notes to decide | run1 L819–824; run2 L2110–2131              | If CLAUDE.md doesn't define it, the PR says so. Don't search other files or make one up                                                                                                      | Worked (run3 L1714)                                                                                    |
| Screenshots: two identical, an avatar hidden with CSS, overlays drawn into the page            | run1 L650, L721; run2 L1842–1866            | One per state that proves a criterion; never change the page; element screenshots keep account details out; text for headers and console; a STOP before the screenshots get their own commit | Partly: the page wasn't changed, but event names kept the list out of the screenshot (run3 L1505–1516) |
| The export collapses MCP calls, so it doesn't show which tools ran                             | run1: 12 lines; run2: 28 lines for 88 calls | After each check, write the tools called and the output that decided the result                                                                                                              | Worked (run3 L1583–1584, L1628)                                                                        |
| One commit per plan step conflicts with CLAUDE.md's `[RED]`/`[GREEN]` commits                  | run2 L545–551                               | `[RED]` commit after the RED STOP, `[GREEN]` after the diff STOP                                                                                                                             | Worked (run3 L598–604, L740–746)                                                                       |
| The plan relied on `curl`, which `.claude/settings.json` denies                                | run2 L1649–1653                             | Check every planned command against the permissions                                                                                                                                          | Worked (run3 L455–461)                                                                                 |
| The rule that runs are in English lived only in a memory note                                  | run1 L55–129; run2 L735–815                 | A rule for the whole run: every reply in English                                                                                                                                             | No Chinese in the export, but nobody asked to switch                                                   |

Codex's STOP replies in run 3 also gave instructions that v2 doesn't contain:
"Keep replies in English" at the start, and several for the browser check. So
only rows 1, 4, and 5 are clearly v2's own effect
([run3-review](run3-review.md), "The operator steered Step 6"). Full details
are in [`CHANGELOG.md`](../../.claude/skills/fix-issue/CHANGELOG.md).

---

## Part 2: MCP Integration (Playwright)

**Why Playwright:** each of the three tasks has criteria that only a running
browser can show, so unit tests can't check them:

- #14: the home page signed out and signed in, at 375 px.
- #15: the response headers, and whether Clerk still works under the new CSP,
  on both dev and production builds.
- #16: a signed-in list, and the redirect for a signed-out visitor.

The Playwright MCP server lets Claude open the local app in Chrome and work
with it the way a person would: read the page's accessibility snapshot,
network responses, and console messages; click and fill in forms; resize to
375 px; and take screenshots. So the session that wrote the code also checks
each criterion. The Clerk sign-in stays manual. I sign in in the Playwright
window, and no password ever goes into the chat.

**Quick setup** (full guide in [`mcp-setup.md`](mcp-setup.md)):

```bash
# Prerequisites: Node.js, Claude Code installed
claude mcp add --scope project playwright -- npx @playwright/mcp@0.0.86
# Then inside Claude Code:
/mcp        # confirm "playwright" shows as connected
```

The `--scope project` flag writes the config to `.mcp.json`. That file is
committed, so cloning this repo is enough to reproduce the setup.

**Demonstrated workflow:**

- **Run 2 (#15)** used Playwright the most: 88 calls of 11 tools. On the dev
  server, and again on a production build (`npm run build` and `npm start`),
  Claude:
  1. read the CSP and `Referrer-Policy` of three document responses;
  2. signed out, went through Clerk's hosted sign-in and back, and opened the
     Manage account dialog;
  3. created an event and reached its manage page;
  4. watched the console and a `securitypolicyviolation` listener the whole
     time. Neither showed a blocked resource.

  See [the log](sessions/2026-12-02-ziqi-run2-security-headers.md), L1759–2069.

- **Run 3 (#16, v2)** checked the signed-in `/events` list at 375 px, clicked
  through to an event's manage page, and opened `/events` in a separate
  cookie-free context to check the redirect to sign-in. It wrote each tool's
  result in the text, as v2 asks. See
  [the log](sessions/2026-12-02-ziqi-run3-events-list.md), L1427–1660.

Screenshots: [`screenshots/`](screenshots/).

---

## Part 3: Retrospective

See [`retrospective.md`](retrospective.md).

---

## Running the project

```bash
npm install
cp .env.example .env   # fill in the Neon database URLs and Clerk keys
npm run db:generate    # generate the Prisma client (gitignored, no postinstall hook)
npm run dev            # http://localhost:3000
npm test               # unit tests, no database needed
```

## Agent configuration

- [`CLAUDE.md`](../../CLAUDE.md): the team's project rules for Claude Code, with a short HW5 section
- [`.claude/settings.json`](../../.claude/settings.json): the permission rules (allow, ask, deny) that the skill's Step 4 checks the plan against
- [`.mcp.json`](../../.mcp.json): the Playwright MCP server, pinned to 0.0.86
