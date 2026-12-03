# Explore: #14 Replace the create-next-app starter page

2026-12-02 · Explore phase (read-only) · Issue #14

## Summary

`/` is still the create-next-app starter in `src/app/page.tsx`: the Next.js logo, "To get started, edit the page.tsx file", Templates and Learning links, and the "Deploy Now" and "Documentation" buttons, all pointing to vercel.com or nextjs.org. Nothing on the page leads to `/events/new`. The fix is one Server Component: a "Fair-n-Square" heading and one sentence, then a "Create an event" link for signed-in users or a sign-in prompt for signed-out visitors. The header's Sign in and Sign up buttons live in `src/app/layout.tsx` and don't need to change. No domain or authorization rule changes, so this isn't TDD work, and the repo has no component or E2E test tooling yet. The acceptance criteria will be checked in the browser with the Playwright MCP server.

## What exists

- `src/app/page.tsx`: the starter page. It imports `next/image` and renders `/next.svg` and `/vercel.svg`, plus four external links (vercel.com templates, nextjs.org learn, vercel.com/new, nextjs.org docs). Layout classes: `py-32 px-16` on `<main>`, which leaves 375 − 128 = 247 px of content width on a phone.
- `src/app/layout.tsx`: `<header className="flex justify-end gap-4 p-4">` with `<Show when="signed-out">` (`SignInButton`, `SignUpButton`) and `<Show when="signed-in">` (`UserButton`). Metadata: title "Fair-n-Square", description "Fair judging for hackathons, demo days, and class showcases".
- `src/app/events/new/page.tsx`: calls `requireUser()`, so a signed-out visitor who opens it is redirected to Clerk sign-in. Its layout (`mx-auto w-full max-w-2xl px-4 py-8`, `text-2xl font-semibold` heading, `text-sm text-zinc-500` subtext) is the style to match. `create-event-form.tsx` has the primary button style: `rounded-md bg-zinc-900 px-4 py-2 font-medium text-white hover:bg-zinc-700 … dark:bg-zinc-100 dark:text-zinc-900`.
- `public/`: `next.svg` and `vercel.svg` (referenced only by `page.tsx`), and `file.svg`, `globe.svg`, `window.svg` (referenced by nothing).
- `src/app/globals.css`: still the starter's `body { font-family: Arial, Helvetica, sans-serif; }`, which overrides the Geist font that the layout loads.
- `src/proxy.ts`: `clerkMiddleware()` on every non-static path, so `auth()` works on `/`.
- Installed: next 16.4.6, react 19.3.0, @clerk/nextjs 7.10.4, tailwindcss 4.3.3. `.mcp.json` pins `@playwright/mcp@0.0.86`.

**Clerk 7.10 `Show` (checked in the installed source)**

- `@clerk/nextjs` exports a server `Show` for Server Components (`dist/esm/app-router/server/controlComponents.js`). It awaits `auth()` and renders `children` or the optional `fallback` prop on the server, so the page doesn't flash the wrong branch. `<Show when="signed-in" fallback={…}>` covers AC2 and AC3 in one place, the same way the layout already uses it.
- Showing different content isn't authorization: `/events/new` still enforces sign-in with `requireUser()`. So the home page doesn't need `requireUser()` (which would redirect signed-out visitors and break AC3).

**Next.js 16.4 (`node_modules/next/dist/docs/01-app/03-api-reference/02-components/link.md`)**

- `next/link` is still the way to navigate between routes. Prefetch defaults to `"auto"` and runs only in production. `/events/new` is dynamic, so only the part down to the nearest `loading.js` is prefetched; there's no `loading.js`, so nothing extra.

## What the acceptance criteria need

| AC               | Change                                                                                                                                                  | How to check it                                                                                                                                                     |
| ---------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| AC1 product home | Rewrite `src/app/page.tsx`: `<h1>Fair-n-Square</h1>` and one sentence. Drop `next/image` and every starter link. Possibly delete the starter SVGs (Q3). | Browser: heading text, no `img`, no links to vercel.com or nextjs.org, none of the starter strings. `grep` the repo's `src/` for the starter strings and SVG paths. |
| AC2 signed in    | `<Show when="signed-in">` renders a `next/link` "Create an event" to `/events/new`.                                                                     | Browser, signed in: the link exists, its `href` is `/events/new`, and clicking it opens the Create an event page.                                                   |
| AC3 signed out   | The `fallback` tells the visitor to sign in to create an event. `layout.tsx` stays unchanged.                                                           | Browser, signed out: the prompt is shown, there's no "Create an event" link, and the header's Sign in and Sign up buttons each open Clerk's sign-in and sign-up.    |
| AC4 mobile       | Use the event pages' padding (`px-4`), no fixed widths, and `break-words` on text.                                                                      | Browser at 375 px, signed in and signed out: `document.documentElement.scrollWidth <= clientWidth`, plus a screenshot.                                              |

Testability: Vitest only picks up `src/**/*.test.ts` in the `node` environment, and there's no React Testing Library, jsdom, or Playwright test runner. The page's only logic is Clerk's `Show`, which needs a request context. A unit test would need new dependencies or a mock of Clerk, so I recommend browser checks with screenshots as the evidence, and adding `/` to the planned E2E happy paths later.

## Open questions

1. **The sentence (AC1).** Proposed: "Score hackathon, demo day, and class showcase teams with a weighted rubric, balanced judge assignments, and rankings that adjust for strict and lenient judges." Use this, the metadata description ("Fair judging for hackathons, demo days, and class showcases"), or your own wording?
2. **The signed-out prompt (AC3).** Text only ("Sign in to create an event."), relying on the header's buttons, or also an inline Clerk `<SignInButton>` on the page? I recommend text only: it meets AC3 and doesn't duplicate the header.
3. **Starter SVGs in `public/`.** After the rewrite, nothing uses `next.svg`, `vercel.svg`, `file.svg`, `globe.svg`, or `window.svg`, but they're still served at `/next.svg` and so on. Delete all five in this issue? I recommend yes, since they're starter content and unused.
4. **Verification without automated tests.** Is a browser check (Playwright MCP at 375 px, a screenshot per AC) enough evidence for this issue, given there's no component or E2E tooling? I'd list "add `/` to the E2E suite" as a follow-up.
5. **Signing in for the AC2 check.** Step 6 needs a signed-in session in the Playwright browser window. Do you have a Clerk test user to sign in with? I'll ask you to sign in in that window, never in chat.

Out of scope (follow-ups for the PR):

- `globals.css` still sets `font-family: Arial`, so the Geist font the layout loads is never used.
- `README.md` is still the create-next-app boilerplate.
- The header has no home link or product name.
- The `/events` list (the issue names it as a separate issue).

## Files read

- `gh issue view 14`. CLAUDE.md and `docs/prd.md` were loaded into context automatically.
- Repo: `src/app/page.tsx`, `src/app/layout.tsx`, `src/app/globals.css`, `src/app/events/new/page.tsx`, the `className`s in `src/app/events/new/create-event-form.tsx` and `src/app/events/[eventId]/manage/page.tsx`, `src/server/auth.ts`, `src/proxy.ts`, `next.config.ts`, `.mcp.json`, `package.json` (versions), the `public/` listing, `docs/explore/3-create-event.md` (format). Searched `src/`, `docs/`, and config files for the SVG names and `next/image`.
- Clerk (`node_modules/@clerk/nextjs/dist/`): `types/index.d.ts`, `types/components.server.d.ts`, `types/components.client.d.ts`, `types/app-router/server/controlComponents.d.ts`, `esm/app-router/server/controlComponents.js`.
- Next docs: `node_modules/next/dist/docs/01-app/03-api-reference/02-components/link.md` (Reference and `prefetch`).
