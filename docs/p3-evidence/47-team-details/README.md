# #47 browser check: team members edit their project details

Run on 2026-12-06 (PST) by Yunhong in a Claude Code session, against `feat/47-team-details` at `f7ec094`, with the Playwright MCP server (`@playwright/mcp@0.0.86`) driving a visible Chromium window. No credentials, tokens, email addresses, or Clerk user IDs appear here or in the screenshots: each screenshot is of `<main>` only, or masks the header (the magenta band) where the account avatar sits.

## Environment

- `next dev` on port 3047 in the worktree `F:\projects\fns-47`.
- Database: `fns_47_browser` in the throwaway `postgres:17` container on `localhost:55432`, migrated with `prisma migrate deploy`; `DATABASE_ADAPTER=pg`. No Neon or production URL was used.
- Clerk: the development instance (`pk_test_`/`sk_test_` keys, copied into the gitignored `.env` by Yunhong without printing them). Yunhong signed in by hand.
- Test data, made through the app: event "Browser check #47" (one criterion), teams Alpha and Bravo, a fresh team link for Alpha, joined by the signed-in user. Organizing doesn't block joining a team.

## Viewport: emulation artifacts vs. CSS

The Chromium window was at 75% zoom (`devicePixelRatio` 0.75), so Playwright's 375 × 812 viewport rendered 501 CSS px wide, and Playwright's key presses can't reset browser zoom. The 375 px checks therefore used Chrome's device emulation (`Emulation.setDeviceMetricsOverride`, 375 × 812, scale 1, mobile), which gave `innerWidth` 375 and `devicePixelRatio` 1. Playwright MCP restores its own viewport after some actions, so the override was re-applied before each 375 measurement and screenshot.

The "content stuck on the left with white space on the right" view is an artifact: when the emulated viewport is narrower than the window it's painted in, the page is drawn at the narrow width in the window's top-left corner. One desktop screenshot taken with mismatched settings showed exactly that while the DOM measured `<main>` centered; it was deleted and retaken with the override cleared. The page's CSS (`mx-auto max-w-2xl px-4`) centers `<main>` at every width:

| Window         | CSS width | `scrollWidth` = `clientWidth` | `<main>` left / width / right gap                |
| -------------- | --------- | ----------------------------- | ------------------------------------------------ |
| 375 (emulated) | 375       | 375 = 375                     | form 16 / 343 / 16; Save button 343 (full width) |
| 768            | 1025      | yes                           | 176 / 672 / 177                                  |
| 1280           | 1707      | yes                           | 517 / 672 / 518                                  |
| 1920           | 2560      | yes                           | 944 / 672 / 944                                  |

The desktop CSS widths are the window widths ÷ 0.75 (the zoom). At 375, no element in `<main>` ends past the right edge.

## Results

| #   | Criterion | Check                                                                                                                                                                                                                                                               | Result | Screenshot                                   |
| --- | --------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------ | -------------------------------------------- |
| 1   | AC1       | DRAFT: the team page shows the team's details and the edit form                                                                                                                                                                                                     | PASS   | [01](01-draft-empty-form-375.png)            |
| 2   | AC3, AC5  | `javascript:alert(1)` as the demo URL and a 2,001-character description: "The demo URL must start with https:// or http://." and "Keep the description to 2000 characters or fewer.", both fields marked invalid, what was typed kept, nothing saved ("Not set" ×3) | PASS   | [02](02-errors-kept-typed-375.png)           |
| 3   | AC1       | DRAFT save of " B4 ", a description, and " https://alpha.example/demo ": "Project details saved.", the details show trimmed                                                                                                                                         | PASS   | [03](03-draft-saved-link-plain-text-375.png) |
| 4   | AC3       | The demo URL is a link: `href` `https://alpha.example/demo`, `target="_blank"`, `rel="noopener noreferrer nofollow"`                                                                                                                                                | PASS   | [03](03-draft-saved-link-plain-text-375.png) |
| 5   | AC4       | The description `<script>alert(1)</script> <b>bold</b>` shows as text: 0 `script` or `b` elements in `<main>`                                                                                                                                                       | PASS   | [03](03-draft-saved-link-plain-text-375.png) |
| 6   | AC1, AC2  | Database after the save: Alpha `B4`, the description, `https://alpha.example/demo`; Bravo all NULL. The page shows only Alpha                                                                                                                                       | PASS   | —                                            |
| 7   | AC1       | JUDGING save (table C7, demo URL v2): "Project details saved."                                                                                                                                                                                                      | PASS   | [04](04-judging-saved-375.png)               |
| 8   | Locking   | After "Close judging": status Closed, no form, no Save button, "Judging has closed, so these details can no longer be changed.", the saved details and link still shown                                                                                             | PASS   | [05](05-closed-read-only-375.png)            |
| 9   | AC6       | No sideways scroll at 375 on every team-page state above (`scrollWidth` 375 = `clientWidth` 375)                                                                                                                                                                    | PASS   | 01–05                                        |
| 10  | —         | Desktop: `<main>` centered at 672 px, form 640 px, Save button auto width                                                                                                                                                                                           | PASS   | [06](06-judging-form-desktop.png)            |
| 11  | —         | Console: 0 errors in the session. The 19 warnings are Clerk's: development-key notices, a structural-CSS notice, and an unused preload of its UI script                                                                                                             | PASS   | —                                            |

AC2's rejections (other teams, judges, organizers, non-members, other events) and the server-side lock, including a save racing a close, are covered by `tests/integration/team-details.test.ts`, not by this check.

## Notes

- Buttons were pressed with the element's own `click()` (through `browser_evaluate`), because Playwright's coordinate clicks landed on the wrong element while the device emulation was on. Fields were set the same way, which also let the 2,001-character description past the textarea's `maxLength` to reach the server's check.
- The round "N" badge is Next.js's dev-tools overlay, shown only by `next dev`.
- After a save, the form keeps what was typed (" B4 ") while the details above show the stored, trimmed value ("B4"). Cosmetic; a PR follow-up.
