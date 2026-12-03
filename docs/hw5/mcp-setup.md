# Playwright MCP setup

The [Playwright MCP server](https://github.com/microsoft/playwright-mcp) lets Claude Code drive a real Chrome window: open the local dev server, click and fill in forms, read the page's accessibility snapshot, network responses, and console messages, resize the viewport (judge pages must work at 375 px), and save screenshots. The `/fix-issue` skill uses it in Step 6 to check each acceptance criterion the browser can show.

## Prerequisites

- Node.js (tested with v26.5.0); `npx` downloads the server on first use.
- Google Chrome, the server's default browser.
- Claude Code (tested with 2.1.334 and 2.1.335), started from the repo root.
- The app running locally: see "Running the project" in [README.md](README.md).

## Setup

1. Add the server at project scope, pinned to a version:

   ```bash
   claude mcp add --scope project playwright -- npx @playwright/mcp@0.0.86
   ```

   `--scope project` writes `.mcp.json` in the repo root, which is committed, so a clone already has the server. The version is pinned instead of `@latest` so every clone runs the same server and a new release can't run until someone bumps it on purpose (CLAUDE.md, Security). The file holds no secrets:

   ```json
   {
     "mcpServers": {
       "playwright": {
         "type": "stdio",
         "command": "npx",
         "args": ["@playwright/mcp@0.0.86"],
         "env": {}
       }
     }
   }
   ```

   `claude mcp add` writes the `args` array across several lines; it was formatted with `npx prettier --write .mcp.json` so `npm run format:check` passes.

2. Start `claude` in the repo. Claude Code asks once whether to trust the project's MCP servers; approve `playwright`. Before that, `claude mcp get playwright` shows `Status: ⏸ Pending approval`.

3. Run `/mcp` and check that `playwright` shows `Status: ✔ connected` with the command `npx @playwright/mcp@0.0.86`.

   ![Claude Code /mcp showing Playwright connected](screenshots/mcp-connected.png)

4. Signing in. Most pages need a Clerk session. A human creates a test user through the Clerk Backend API (never give Claude the secret key) and signs in by hand in the Chrome window that Playwright opens. Never type a password into the chat: session exports are published in this public repo.

## Notes

### The browser profile is persistent

- Without `--isolated` or `--user-data-dir`, version 0.0.86 keeps one Chrome profile per workspace on disk, so a Clerk sign-in survives from one Claude Code session to the next. On macOS this repo's profile is at `~/Library/Caches/ms-playwright-mcp/mcp-chrome-<hash>`.
- The package README disagrees with itself here. Its options table says that without `--user-data-dir` "a temporary directory will be created", but its "Persistent profile" section says a persistent profile is the default, and the runs agree with that section:
  - Run 2 found the browser still signed in before anyone signed in during that run ([run 2](sessions/2026-12-02-ziqi-run2-security-headers.md), L1763–1765).
  - Run 3 needed no sign-in at all: `/events` loaded without a redirect to sign-in ([run 3](sessions/2026-12-02-ziqi-run3-events-list.md), L1468–1470).
- A persistent profile can be used by only one browser at a time, so two Claude Code sessions in this repo can't both use Playwright.

**Security:** the signed-in session stays on disk, and any Claude Code session in this repo on the same machine can use it. So:

- Sign in only as a Clerk test user, never a personal account.
- Sign out when you're done, or delete the profile folder.
- For a check that must start signed out, open a tab in an isolated, cookie-free context (`browser_tabs` with `isolatedContext`) instead of signing out, as run 3 did (L1440–1561). The server can also be started with `--isolated` to keep the profile in memory only.

### Where output goes, and what not to commit

- Screenshots taken with an explicit file name are saved relative to the repo root, so `docs/hw5/screenshots/<name>.png` lands in this folder. Unnamed files, saved snapshots, and console logs go to `.playwright-mcp/`, which is gitignored.
- Tool output can hold Clerk's development-browser token (`__clerk_db_jwt`) and account details: for example a network listing in run 2 (L2070–2072) and a `browser_tabs` result in run 3 (L1545–1549). Never commit `.playwright-mcp/` or the local transcripts in `~/.claude/projects/`.

### What the session export shows

- `/export` collapses MCP calls into lines like "Called playwright 3 times (ctrl+o to expand)". The export doesn't show which tools ran or what they returned. That is why `/fix-issue` v2 has Claude write the tools and the deciding output in text after each check ([CHANGELOG](../../.claude/skills/fix-issue/CHANGELOG.md), change 3).
- Make one Playwright call at a time. In run 3, one of several parallel calls waited minutes on a permission prompt that wasn't visible, until the operator interrupted it (L1451–1460).

### Removing the server

`claude mcp remove playwright -s project`

## Demonstration

Each `/fix-issue` run used the server in Step 6 to check the issue's acceptance criteria against the running app. Tool counts come from each run's local transcript, which isn't committed (see above).

| Run        | What the browser checked                                                                                                                                                                                                                                             | Tools (calls)                                                                                                                                                                                                                                                                                       | Evidence                                                                                                                                                                                            |
| ---------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1, #14, v1 | The new home page at 375 × 812, signed out and then signed in by hand: heading and sentence, the sign-in prompt and Clerk's hosted pages, the "Create an event" link to `/events/new`, and no sideways scroll (`scrollWidth` 375 = `clientWidth` 375)                | 22 calls of 8 tools: `browser_snapshot` 5, `browser_take_screenshot` 4, `browser_evaluate` 4, `browser_navigate` 3, `browser_click` 3, `browser_resize`, `browser_navigate_back`, `browser_close`                                                                                                   | [log](sessions/2026-12-02-ziqi-run1-home-page.md) L529–720; [screenshots](screenshots/) `14-replace-starter-home-ac1..4.png`                                                                        |
| 2, #15, v1 | On the dev server and again on a production build: the CSP and `Referrer-Policy` of three document responses; sign-out, Clerk's hosted sign-in and back, and the Manage account dialog; creating an event; console messages and a `securitypolicyviolation` listener | 88 calls of 11 tools: `browser_evaluate` 14, `browser_click` 14, `browser_console_messages` 12, `browser_snapshot` 11, `browser_navigate` 10, `browser_wait_for` 6, `browser_take_screenshot` 6, `browser_network_request` 6, `browser_network_requests` 5, `browser_tabs` 2, `browser_fill_form` 2 | [log](sessions/2026-12-02-ziqi-run2-security-headers.md) L1759–2069; [screenshots](screenshots/) `15-security-headers-ac1..3.png` (overlays drawn into the page; see [run2-review](run2-review.md)) |
| 3, #16, v2 | The signed-in `/events` list at 375 × 812, a click through to an event's manage page, and the redirect to sign-in for `/events` in a cookie-free context                                                                                                             | 10 calls of 7 tools: `browser_take_screenshot` 2 (one refused), `browser_tabs` 2, `browser_navigate` 2, `browser_snapshot`, `browser_resize`, `browser_evaluate`, `browser_click`                                                                                                                   | [log](sessions/2026-12-02-ziqi-run3-events-list.md) L1427–1660, with the tools and results written out; [screenshot](screenshots/16-events-list-ac1.png)                                            |

Run 2 shows the most of what the server can do: it read response headers, which a screenshot can't show, and ran the same flow against `npm run dev` and `npm start`. Run 3 shows the v2 way of recording it. For example, its AC1 report cites the `browser_evaluate` result `itemCount: 3, distinctIds: 3, noHorizontalOverflow: true` (L1583–1584), and its AC4 report cites the final URL from `browser_tabs` (L1625–1632).
