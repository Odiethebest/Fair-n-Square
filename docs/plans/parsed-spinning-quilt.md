# Plan: #15 Set CSP, frame-ancestors, and Referrer-Policy headers

2026-12-02 · Plan phase · Issue #15 · Branch `fix/15-security-headers` · Explore note: `docs/explore/15-security-headers.md` (commit f5194af)

Review attribution: Codex is operating this run on the user's instruction. STOP replies and permission selections are Codex's reviews.

## Answers to the open questions

1. **Static or nonce-based:** (a) a static policy in `next.config.ts` `headers()`, with `'unsafe-inline'` for scripts and styles. A nonce-based strict policy is a follow-up.
2. **Clerk allowances:** the minimal list: the Frontend API host in `script-src` and `connect-src`, `https://img.clerk.com` in `img-src`, `https://clerk-telemetry.com` and `https://*.clerk-telemetry.com` in `connect-src`, and `worker-src 'self' blob:`. No Stripe, Google Maps, Turnstile, or `*.protect.clerk.com`. If the browser check shows a violation, stop and report it with the blocked URL before adding anything.
3. **Location and testing:** `src/lib/security-headers.ts` with `src/lib/security-headers.test.ts`, test-first (RED, then GREEN).
4. **`upgrade-insecure-requests`:** left out. `Strict-Transport-Security` goes to the follow-ups.
5. **Browser check:** the dev database and a Clerk test user are ready. The user signs in by hand in the Playwright window.

## Context

`next.config.ts` sets no response headers, so any site can frame Fair-n-Square (clickjacking) and nothing limits where scripts load from. CLAUDE.md › Security asks for CSP, `frame-ancestors`, and `Referrer-Policy` in `next.config`. The goal: every response carries a CSP with `frame-ancestors 'none'` and `Referrer-Policy: strict-origin-when-cross-origin`, the app (including Clerk) still works in dev and production, and the production policy has no dev-only `'unsafe-eval'`.

## Design

`src/lib/security-headers.ts` has no imports, so both `next.config.ts` (by relative path) and Vitest (through `@/lib/...`) can load it:

```ts
export type HeaderEntry = { key: string; value: string };
export type SecurityHeaderOptions = {
  dev: boolean; // true only for `next dev`
  clerkFrontendApi: string; // e.g. "example-1.clerk.accounts.dev"
};
export function securityHeaders(options: SecurityHeaderOptions): HeaderEntry[];
export function clerkFrontendApiFromPublishableKey(
  key: string | undefined,
): string | null;
```

The production policy, once all steps are in (`<fapi>` = the Frontend API host):

```text
default-src 'self'; script-src 'self' 'unsafe-inline' https://<fapi>;
style-src 'self' 'unsafe-inline'; img-src 'self' blob: data: https://img.clerk.com;
font-src 'self'; connect-src 'self' https://<fapi> https://clerk-telemetry.com https://*.clerk-telemetry.com;
worker-src 'self' blob:; object-src 'none'; base-uri 'self'; form-action 'self'; frame-ancestors 'none'
```

The dev policy is the same plus `'unsafe-eval'` in `script-src`.

The tests parse the policy into a directive → sources map, so they check exact sources instead of substrings.

**TDD commits.** The skill commits once per plan step. CLAUDE.md asks for `[RED]` and `[GREEN]` commits, and the repo history (#5) commits the failing test with a stub that makes it fail on an assertion. So each test-first step makes two commits: the OK at the RED STOP also approves committing the test and stub as `test(security): [RED] … (#15) [plan n/4]`. After GREEN, the checks, and the diff STOP, the step commits `fix(security): [GREEN] … (#15) [plan n/4]`.

## Step 1 of 4: Policy baseline with frame-ancestors and Referrer-Policy (AC1, test-first)

**Files:** `src/lib/security-headers.test.ts` (new); `src/lib/security-headers.ts` (new). At RED it is a stub with the signatures above that returns `[]` and `null`.

**Tests (RED):**

- `securityHeaders` returns exactly one `Content-Security-Policy` entry (and no `Content-Security-Policy-Report-Only`), and its `frame-ancestors` is exactly `'none'`.
- It returns `Referrer-Policy: strict-origin-when-cross-origin`.
- Baseline directives: `default-src 'self'`, `style-src 'self' 'unsafe-inline'`, `img-src` has `'self' blob: data:`, `font-src 'self'`, `object-src 'none'`, `base-uri 'self'`, `form-action 'self'`, `script-src` has `'self' 'unsafe-inline'`, `connect-src` has `'self'`.
- No `upgrade-insecure-requests` directive.

**GREEN:** build the baseline policy string and the two entries. Ignore `dev` and `clerkFrontendApi` for now (later steps).

**Checks:** `npx prettier --write` on the test before RED; at RED, `npx vitest run src/lib/security-headers.test.ts` fails on assertions. After GREEN: `npm run typecheck`, `npm run lint`, `npm test`, `npm run format:check`; show the diff; STOP.

**Commits:** `test(security): [RED] CSP baseline with frame-ancestors and Referrer-Policy (#15) [plan 1/4]`, then `fix(security): [GREEN] CSP baseline with frame-ancestors and Referrer-Policy (#15) [plan 1/4]`.

## Step 2 of 4: Dev-only `'unsafe-eval'` (AC3, test-first)

**Files:** `src/lib/security-headers.test.ts`, `src/lib/security-headers.ts`.

**Tests (RED):**

- `dev: true`: `script-src` has `'unsafe-eval'`.
- `dev: false`: no directive has `'unsafe-eval'`.
- With the same `clerkFrontendApi`, the dev and production policies differ only by that one `script-src` token, so nothing else dev-only reaches production.

**GREEN:** add `'unsafe-eval'` to `script-src` when `dev` is true.

**Checks and commits:** as in Step 1. `test(security): [RED] dev-only unsafe-eval (#15) [plan 2/4]`, then `fix(security): [GREEN] dev-only unsafe-eval (#15) [plan 2/4]`.

## Step 3 of 4: Clerk allowances and the Frontend API host (AC2, test-first)

**Files:** `src/lib/security-headers.test.ts`, `src/lib/security-headers.ts`.

**Tests (RED):**

- `script-src` and `connect-src` have `https://<clerkFrontendApi>`; `connect-src` has `https://clerk-telemetry.com` and `https://*.clerk-telemetry.com`; `img-src` has `https://img.clerk.com`; `worker-src` is `'self' blob:`.
- No Stripe, Google Maps, Cloudflare, or `protect.clerk.com` origin anywhere.
- `clerkFrontendApiFromPublishableKey`: `pk_test_` + base64(`example-1.clerk.accounts.dev$`) gives `example-1.clerk.accounts.dev`, and the same for `pk_live_` + base64(`clerk.example.com$`). It returns `null` for `undefined`, `""`, the `.env.example` placeholder `pk_test_replace_me`, a wrong prefix (`sk_test_…`), a decoded value without the trailing `$`, and a decoded host with characters a hostname can't have (space, `;`, `'`), so a bad key can't change the policy's syntax.

**GREEN:** add the Clerk sources. Decode the key with `atob` inside a `try` (invalid base64 returns `null`), strip the trailing `$`, and accept only `^[a-z0-9-]+(\.[a-z0-9-]+)+$`.

**Checks and commits:** as in Step 1. `test(security): [RED] Clerk allowances (#15) [plan 3/4]`, then `fix(security): [GREEN] Clerk allowances (#15) [plan 3/4]`.

## Step 4 of 4: Send the headers from `next.config.ts` (AC1–AC3, not test-first)

Not test-first: this is wiring. Its behavior is covered by the Step 1–3 unit tests and the Step 6 browser check.

**Files:**

- `next.config.ts`: change the export to a function of `phase`. Keep `agentRules` and `turbopack` as they are, and add `async headers()` that:
  - resolves the host with `clerkFrontendApiFromPublishableKey(process.env.NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY)`, inside `headers()` so `next typegen` doesn't need the key;
  - throws a clear `Error` if that returns `null` (a misconfiguration, like Clerk's own missing-key error);
  - returns `[{ source: "/(.*)", headers: securityHeaders({ dev: phase === PHASE_DEVELOPMENT_SERVER, clerkFrontendApi }) }]` (`PHASE_DEVELOPMENT_SERVER` from `next/constants`).
- `CLAUDE.md`, Architecture: one line saying `src/lib/` holds dependency-free helpers shared by config and app code (first use: `security-headers.ts`, imported by `next.config.ts`), and that the CSP lives there.

**Checks:** `npm run typecheck`, `npm run lint`, `npm test`, `npm run format:check`. Then `npm run dev` in the background: `curl -sI http://localhost:3000/` shows both headers and `'unsafe-eval'`. Then stop it. Show the diff; STOP.

**Commit:** `fix(security): send CSP and Referrer-Policy from next.config (#15) [plan 4/4]`

## Verification (skill Step 6)

Dev (`npm run dev`), then production (`npm run build`, then `npm start`), both on port 3000, with the Playwright MCP tools:

- **AC1:** signed in, load `/`, `/events/new`, and `/events/<id>/manage` (the event created for AC2), and read each document response's `Content-Security-Policy` and `Referrer-Policy` (from `browser_network_request`, or a same-origin `fetch` in the page). Also `curl -sI /`. Screenshot: `docs/hw5/screenshots/15-security-headers-ac1.png`.
- **AC2:** signed out, open `/`, click Sign in, the user signs in on Clerk's page, and the app comes back signed in. Open the `UserButton` menu and Manage account, create an event on `/events/new`, and land on its manage page. `browser_console_messages` must show no `Content-Security-Policy` or "Refused to" messages. Screenshot: `…-ac2.png`.
- **AC3:** repeat AC1 and AC2 on the production server. Compare the two CSP values: production has no `'unsafe-eval'` and otherwise matches dev. Screenshot: `…-ac3.png`.

Stop each server when done.

## Follow-ups (for the PR, not this issue)

- Nonce-based strict CSP (`clerkMiddleware({ contentSecurityPolicy: { strict: true } })` + `<ClerkProvider dynamic>`).
- `Strict-Transport-Security`, `X-Content-Type-Options: nosniff`, `Permissions-Policy`.
- CSP violation reporting (`report-to`).
- An E2E assertion on the headers once Playwright tests exist.
