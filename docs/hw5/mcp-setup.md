# Playwright MCP setup

The [Playwright MCP server](https://github.com/microsoft/playwright-mcp) lets Claude Code drive a real Chrome window: open the local dev server, click and fill in forms, read the page's accessibility snapshot and console messages, resize the viewport (judge pages must work at 375 px), and save screenshots. The `/fix-issue` skill uses it in step 6 to check each acceptance criterion a user can see.

## Prerequisites

- Node.js (tested with v26.5.0); `npx` downloads the server on first use.
- Google Chrome, the server's default browser.
- Claude Code (tested with 2.1.334), started from the repo root.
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

3. Run `/mcp` and check that `playwright` is connected.

   <screenshot: docs/hw5/screenshots/mcp-connected.png>

4. Signing in. Most pages need a Clerk session. A human creates a test user through the Clerk Backend API (never give Claude the secret key) and signs in by hand in the Chrome window that Playwright opens. Never type a password into the chat: session exports are published in this public repo.

## Notes

- Screenshots taken with an explicit file name are saved relative to the repo root, so `docs/hw5/screenshots/<name>.png` lands in this folder. Unnamed files go to the server's output directory (`--output-dir`).
- Without `--user-data-dir`, the browser profile lives in a temporary directory, so a sign-in may not survive a new session. <confirm after the first runs>
- To remove the server: `claude mcp remove playwright -s project`.

## Demonstration

<the task that used it, with links to the session export and screenshots>
