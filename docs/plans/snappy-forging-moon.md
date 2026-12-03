# Plan: #14 Replace the create-next-app starter page

2026-12-02 · Plan phase · Issue #14 · Branch `fix/14-replace-starter-home` · Explore note: `docs/explore/14-replace-starter-home.md` (commit 55c64c8)

Review attribution: Codex is operating this run on the user's instruction. STOP replies and permission selections are Codex's reviews.

## Answers to the open questions

1. **Sentence (AC1):** reuse the layout's metadata description: "Fair judging for hackathons, demo days, and class showcases."
2. **Signed-out prompt (AC3):** text only, "Sign in to create an event." The header's Sign in and Sign up buttons stay as they are.
3. **Starter SVGs:** keep the files in `public/`. Removing the page's references to them meets AC1, which is about the page.
4. **Verification:** browser checks with the Playwright MCP server plus the standard checks (`typecheck`, `lint`, `test`, `format:check`). The missing UI test (no component or E2E tooling yet) is recorded as a known gap in the PR.
5. **Signed-in check (AC2):** at the browser step, pause so the user can sign in by hand in the Playwright window. No credentials in chat.

## Context

`/` still renders the create-next-app starter (`src/app/page.tsx`): the Next.js logo, "To get started, edit the page.tsx file", Templates and Learning links, and "Deploy Now" and "Documentation" buttons pointing to vercel.com and nextjs.org. Nothing leads to `/events/new`, the one feature that works. The goal is a minimal product home that shows the name, says what it does, and points signed-in users to creating an event.

## Step 1 of 1: Rewrite the home page (not test-first)

Not test-first: it changes no domain or authorization rule, and the repo has no component or E2E test runner (Vitest runs only `src/**/*.test.ts` in `node`).

**File:** `src/app/page.tsx` (rewrite). No other file changes; `src/app/layout.tsx` and `public/` stay as they are.

- Remove the `next/image` import, both `<Image>`s, and all four external links.
- Default export `HomePage` (a Server Component, matching `NewEventPage` in `src/app/events/new/page.tsx`).
- `<main className="mx-auto w-full max-w-2xl px-4 py-8">`, the same container as the event pages, so nothing has a fixed width (AC4).
- `<h1>Fair-n-Square</h1>`, then `<p>Fair judging for hackathons, demo days, and class showcases.</p>` (AC1).
- The server `Show` from `@clerk/nextjs` (the same import `layout.tsx` uses), which resolves the session on the server:
  - `when="signed-in"`: `next/link` `<Link href="/events/new">Create an event</Link>`, styled like the primary button in `src/app/events/new/create-event-form.tsx` (`rounded-md bg-zinc-900 px-4 py-2 font-medium text-white hover:bg-zinc-700 dark:bg-zinc-100 dark:text-zinc-900 dark:hover:bg-zinc-300`) plus `inline-block` (AC2).
  - `fallback`: `<p>Sign in to create an event.</p>` in the muted text style (`text-zinc-600 dark:text-zinc-400`) (AC3).
- No `requireUser()`: it would redirect signed-out visitors and break AC3. `/events/new` keeps enforcing sign-in itself.

**Checks:**

- `npm run typecheck`, `npm run lint`, `npm test`, `npm run format:check`.
- `grep` `src/app/page.tsx` for the starter strings ("To get started", "Deploy Now", "Documentation", "vercel.com", "nextjs.org", "next/image", ".svg"): no matches.
- Show the diff, then STOP before committing.

**Commit:** `fix(home): replace the starter page with the product home (#14) [plan 1/1]`

## Browser verification (`/fix-issue` step 6)

1. `npm run dev` in the background, then with the Playwright MCP tools resize the viewport to 375 × 812.
2. **Signed out:** open `http://localhost:3000/`.
   - AC1: the heading is "Fair-n-Square" and the sentence is shown. Via `browser_evaluate`: no `img` in `main`, no `a[href*="vercel.com"]` or `a[href*="nextjs.org"]` on the page, and the body text contains none of "To get started", "Deploy Now", "Documentation".
   - AC3: "Sign in to create an event." is shown and there is no "Create an event" link. Click the header's Sign in button and confirm Clerk's sign-in opens, then go back; do the same for Sign up.
   - AC4: `document.documentElement.scrollWidth <= document.documentElement.clientWidth`.
3. **Pause:** ask the user to sign in by hand in the Playwright window, and wait for them to say it's done.
4. **Signed in:** reload `/`.
   - AC2: the "Create an event" link exists with `href="/events/new"`; clicking it opens the page whose heading is "Create an event".
   - AC4: repeat the overflow check signed in.
5. Screenshots, one per criterion: `docs/hw5/screenshots/14-replace-starter-home-ac1.png` through `-ac4.png`.
6. Report each criterion as pass or fail with the URL and what was seen, then stop the dev server.
7. Show the screenshots as untracked files and STOP before committing them: `docs(hw5): add browser screenshots for the home page (#14)`.

## Known gaps and follow-ups (for the PR)

- No automated UI test covers `/`: there is no component test setup and the Playwright E2E suite is still planned. Add `/` (signed in and signed out) to the E2E happy paths when it exists.
- The unreferenced starter SVGs (`next.svg`, `vercel.svg`, `file.svg`, `globe.svg`, `window.svg`) remain in `public/` by decision.
- `src/app/globals.css` still sets `font-family: Arial`, so the Geist font the layout loads is never used.
- `README.md` is still the create-next-app boilerplate.
- The header has no home link or product name.
- The `/events` list is a separate issue.
