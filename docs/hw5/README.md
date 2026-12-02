# Fair-n-Square — HW5: Custom Skill + MCP Integration

My P3 team project is **Fair-n-Square**, a judging platform for hackathons,
demo days, and class showcases. An organizer creates an event with a weighted
rubric and invites judges and teams. Judges score their assigned teams from
their phones, and the final ranking normalizes each judge's scores, so a
team's result doesn't depend on which judges it drew. It is a full-stack
Next.js 16 app (App Router, Server Actions) in TypeScript, with Tailwind CSS 4,
PostgreSQL on Neon through Prisma 7, and Clerk for sign-in. So far `main` has
sign-in, event creation with a weighted rubric, the organizer's manage page,
and the scoring rules (weighted scores, per-judge normalization, and ranking)
as tested domain functions with no UI yet. Invites, judge assignment, and the
judge and team pages are still to come.

This README is the map for HW5 grading. Each part links to its evidence.

| Part                     | What                        | Where                                                          |
| ------------------------ | --------------------------- | -------------------------------------------------------------- |
| 1. Custom Skill (50%)    | `/fix-issue` skill, v1 → v2 | [`.claude/skills/fix-issue/`](../../.claude/skills/fix-issue/) |
| 2. MCP Integration (35%) | Playwright MCP              | [`.mcp.json`](../../.mcp.json), [`mcp-setup.md`](mcp-setup.md) |
| 3. Retrospective (15%)   | 1–2 page reflection         | [`retrospective.md`](retrospective.md)                         |

---

## Part 1: Custom Skill `/fix-issue`

**Purpose:** <What workflow it automates and why I chose it, e.g. "Every P3 bug
fix followed the same steps: reproduce, locate, fix, add a regression test,
commit. I was re-explaining this to Claude Code every time.">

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

Git tags `skill-v1` and `skill-v2` mark each version; compare with
`git diff skill-v1 skill-v2 -- .claude/skills/`.

### Test runs

| #   | Real task | Skill version | Log                       | Result                         |
| --- | --------- | ------------- | ------------------------- | ------------------------------ |
| 1   | <task 1>  | v1            | [log](sessions/<file>.md) | <outcome + main problem seen>  |
| 2   | <task 2>  | v1            | [log](sessions/<file>.md) | <outcome + main problem seen>  |
| 3   | <task 3>  | v2            | [log](sessions/<file>.md) | <outcome; did the fixes work?> |

### v1 → v2 summary

| Problem observed in v1                 | Evidence             | Change in v2                                |
| -------------------------------------- | -------------------- | ------------------------------------------- |
| <e.g. skipped tests before committing> | <run 1, log section> | <added hard constraint + verification step> |
| <e.g. no UI verification>              | <run 2>              | <added Playwright MCP check step>           |
| <...>                                  | <...>                | <...>                                       |

Full details: [`CHANGELOG.md`](../../.claude/skills/fix-issue/CHANGELOG.md).

---

## Part 2: MCP Integration (Playwright)

**Why Playwright:** <e.g. "Lets Claude Code open the running app in a real
browser, click through the UI, and confirm a fix, instead of me checking
manually.">

**Quick setup** (full guide in [`mcp-setup.md`](mcp-setup.md)):

```bash
# Prerequisites: Node.js, Claude Code installed
claude mcp add --scope project playwright -- npx @playwright/mcp@0.0.86
# Then inside Claude Code:
/mcp        # confirm "playwright" shows as connected
```

The `--scope project` flag writes the config to `.mcp.json`, which is
committed, so cloning this repo is enough to reproduce the setup.

**Demonstrated workflow:** <one or two sentences, e.g. "In run 3, the v2 skill
started the dev server, used Playwright to open `/login`, reproduced the bug,
applied the fix, and re-checked the page.">
Log: [`sessions/<file>.md`](sessions/<file>.md) ·
Screenshots: [`screenshots/`](screenshots/)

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
