# Explore: #15 Set CSP, frame-ancestors, and Referrer-Policy headers

2026-12-02 · Explore phase (read-only) · Issue #15

## Summary

`next.config.ts` sets no response headers, so any site can frame the app and nothing limits where scripts load from. The fix is a `headers()` entry in `next.config.ts` that sends a `Content-Security-Policy` (with `frame-ancestors 'none'`) and `Referrer-Policy: strict-origin-when-cross-origin` on every route. The policy has to allow what Next.js and Clerk need: Next.js needs `'unsafe-eval'` in dev only, and inline scripts unless we use nonces; Clerk loads `clerk-js` and its UI bundle from the instance's Frontend API host, which is encoded in `NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY`. Sign-in and sign-up happen on Clerk's hosted Account Portal (`SignInButton` defaults to `mode: "redirect"`), so our CSP doesn't apply to those pages; on our pages Clerk runs `clerk-js`, the `UserButton`, and its modals. The main decision is a static policy in `next.config.ts` (what CLAUDE.md and the issue say) or a nonce-based strict policy built per request in `src/proxy.ts`.

## What exists

- `next.config.ts`: `agentRules: false` and the Tailwind Turbopack rule. No `headers()`.
- `src/proxy.ts`: `export default clerkMiddleware()` with Clerk's standard matcher (skips `_next` and static files).
- `src/app/layout.tsx`: `<ClerkProvider>` (no `dynamic` prop) wrapping the header (`SignInButton`, `SignUpButton`, `UserButton` inside `Show`) and the page.
- Routes in AC1: `src/app/page.tsx` (server `Show`, so it calls `auth()` and renders dynamically), `src/app/events/new/page.tsx` (`requireUser()`), `src/app/events/[eventId]/manage/page.tsx` (`getManageEvent`, which calls `requireEventRole`). The manage page needs an event the signed-in user organizes, so the browser check creates one first (AC2) and then opens its manage page.
- `src/server/auth.ts`: `requireUser()` uses `auth.protect()`, which redirects a signed-out page request to Clerk's hosted sign-in.
- `.env.example`: `NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY="pk_test_replace_me"` (a Clerk development instance).
- `vitest.config.ts`: Node environment, picks up `src/**/*.test.ts`, `@` alias to `src/`.
- Installed: next 16.4.6, @clerk/nextjs 7.10.4.

**Next.js 16.4 (`node_modules/next/dist/docs/01-app/02-guides/content-security-policy.md`)**

- Two supported setups. **Without nonces**: a static policy in `next.config` `headers()`, with `script-src 'self' 'unsafe-inline'` (Next.js inlines its bootstrap and RSC payload scripts) and `style-src 'self' 'unsafe-inline'`. **With nonces**: the proxy generates a nonce per request and sets the CSP on both the request and the response; Next.js reads the nonce from the request's CSP header and adds it to its own scripts. Nonces require every page to render dynamically; a statically prerendered page has no nonce, so its scripts would be blocked.
- `'unsafe-eval'` is needed only in development ("React uses `eval` to provide enhanced debugging information … `unsafe-eval` is not required for production"). This is the dev-only allowance AC3 names.
- The guide's example policy: `default-src 'self'; script-src …; style-src …; img-src 'self' blob: data:; font-src 'self'; object-src 'none'; base-uri 'self'; form-action 'self'; frame-ancestors 'none'; upgrade-insecure-requests`.
- `headers.md` notes that `X-Frame-Options` "has been superseded by CSP's `frame-ancestors`", and documents `Referrer-Policy`.
- `proxy.md` execution order: `headers` from `next.config` run first, then redirects, then the proxy. If both `next.config` and the proxy set a CSP, the browser enforces both policies, so only one of them should.
- `next/dist/server/config.js` calls `loadEnvConfig` before it transpiles `next.config.ts` (with a require hook), so `next.config.ts` can read `NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY` and import a local TypeScript module by relative path. `headers()` is evaluated at build time, so the production policy is fixed when `npm run build` runs.

**Clerk 7.10 (checked in the installed source)**

- `clerk-js` and `@clerk/ui` load from `https://<frontendApi>/npm/@clerk/clerk-js@<v>/dist/clerk.browser.js` and `…/npm/@clerk/ui@<v>/dist/ui.browser.js` (`@clerk/shared/dist/loadClerkJsScript.mjs`, `clerkJSScriptUrl`, `clerkUIScriptUrl`, `buildScriptHost`). `frontendApi` comes from `parsePublishableKey`: the publishable key is `pk_test_` or `pk_live_` followed by base64 of `<host>$`. `parsePublishableKey` lives in `@clerk/shared`, which is a transitive dependency, not one of ours.
- `clerkMiddleware({ contentSecurityPolicy })` can generate the CSP itself (`dist/esm/server/content-security-policy.js`, `clerkMiddleware.js` lines 207–221). Its default directives:
  - `script-src 'self' 'unsafe-inline' https: http:` plus Stripe, Google Maps, `https://*.protect.clerk.com`, and `'unsafe-eval'` whenever `NODE_ENV !== "production"`. Allowing `https:` and `http:` means scripts from any origin, so this default restricts almost nothing. `strict: true` removes `https:`/`http:` and adds `'strict-dynamic'` plus a per-request nonce.
  - `connect-src 'self'` + the Frontend API host + `https://clerk-telemetry.com`, `https://*.clerk-telemetry.com`, `https://img.clerk.com`, `https://api.stripe.com`, `https://maps.googleapis.com`, `https://*.protect.clerk.com:*`.
  - `img-src 'self' https://img.clerk.com`; `worker-src 'self' blob:`; `style-src 'self' 'unsafe-inline'`; `frame-src 'self'` + `https://challenges.cloudflare.com` (Turnstile bot check) + Stripe + `https://*.protect.clerk.com`; `form-action 'self'`; `default-src 'self'`.
  - No `frame-ancestors`, `object-src`, or `base-uri` by default (they can be added through `directives`), and no `Referrer-Policy`.
- For a nonce to reach Clerk's own `<script>` tags, `ClerkProvider` needs the `dynamic` prop: only then does it render `DynamicClerkScripts`, which reads `X-Nonce` or the nonce in the request's CSP header (`app-router/server/ClerkProvider.js`, `DynamicClerkScripts.js`). Without `dynamic`, the client `ClerkScripts` gets no nonce and the script would be blocked under a strict policy.
- `createContentSecurityPolicyHeaders` is not exported from `@clerk/nextjs/server`, so a `next.config.ts` policy can't reuse Clerk's builder; it would list Clerk's origins itself.

## What the acceptance criteria need

| AC                     | Change                                                                                                                                                                                                                                                                    | How to check it                                                                                                                                                                                                                                         |
| ---------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| AC1 headers            | A pure function that builds the policy string and the header list from `{ dev, clerkFrontendApi }`, and a `headers()` entry in `next.config.ts` with `source: "/(.*)"` that returns `Content-Security-Policy` (including `frame-ancestors 'none'`) and `Referrer-Policy`. | Unit tests on the builder. Browser and `curl -I`: the response headers of `/`, `/events/new`, and `/events/<id>/manage`.                                                                                                                                |
| AC2 still works        | The policy allows `'self'`, inline scripts and styles, the Clerk Frontend API host (scripts and `connect-src`), `img.clerk.com`, Clerk telemetry, and `worker-src blob:`, plus anything else a violation shows.                                                           | Browser, signed out: open `/`, click Sign in, sign in on Clerk's page, come back signed in. Signed in: open the `UserButton` menu, create an event on `/events/new`, open its manage page. Console has no `Content-Security-Policy` errors at any step. |
| AC3 dev and production | `'unsafe-eval'` only when the dev server loads the config (`phase === PHASE_DEVELOPMENT_SERVER`, or `NODE_ENV === "development"`).                                                                                                                                        | Unit test: the production policy has no `'unsafe-eval'`. Repeat the AC1 and AC2 checks on `npm run dev` and on `npm run build` + `npm start`, and compare the two `Content-Security-Policy` values.                                                     |

Testability: the builder is a pure function, so Vitest can check the directives (dev vs. production, the Clerk host, `frame-ancestors 'none'`, the referrer policy) without a server. Whether the policy actually lets the app work can only be shown in a browser, so AC2 and AC3's "still works" part are browser checks with screenshots.

## Open questions

1. **Static or nonce-based policy.** (a) Static policy in `next.config.ts` `headers()`, as CLAUDE.md and the issue say: `script-src 'self' 'unsafe-inline' https://<frontendApi>` (+ `'unsafe-eval'` in dev). Simple, keeps static rendering, and adds clickjacking protection and origin limits, but `'unsafe-inline'` means it does little against an injected inline script. (b) Nonce-based strict policy through `clerkMiddleware({ contentSecurityPolicy: { strict: true, directives: { … } } })` in `src/proxy.ts`, plus `<ClerkProvider dynamic>` and `Referrer-Policy` still in `next.config.ts`. Stronger against XSS, and our three pages already render dynamically because they call `auth()`, but every page (including the 404) becomes dynamic, the policy is built from Clerk's defaults (Stripe, Google Maps), and CLAUDE.md's "in `next.config`" rule would need updating. I recommend (a) for this issue, and listing (b) as a follow-up.
2. **How much of Clerk to allow.** Our pages never show Clerk's sign-in or sign-up forms (they're on the hosted Account Portal), so I'd start from a minimal list: the Frontend API host for `script-src` and `connect-src`, `https://img.clerk.com` for `img-src`, `https://clerk-telemetry.com` and `https://*.clerk-telemetry.com` for `connect-src`, and `worker-src 'self' blob:`. Leave out Stripe, Google Maps, Turnstile, and `*.protect.clerk.com` unless a violation shows they're needed. Or copy Clerk's whole default list to be safe? I recommend the minimal list plus the browser check, which also opens the `UserButton` menu and its Manage account modal.
3. **Where the builder lives, and test-first.** CLAUDE.md's strict TDD covers `src/domain` and authorization rules, and this is neither, so it doesn't fit `src/domain`. Proposed: `src/lib/security-headers.ts` (a new folder; it isn't server-only, because `next.config.ts` imports it) with `src/lib/security-headers.test.ts`, written test-first. Is that location OK, and do you want RED/GREEN for it?
4. **`upgrade-insecure-requests`.** The Next.js example includes it. Vercel serves only HTTPS, so it adds little there, and on the local `npm start` run over `http://localhost` it may rewrite same-origin requests to `https://` and break the page. I recommend leaving it out and listing `Strict-Transport-Security` as a follow-up. Include it anyway?
5. **The browser check (Step 6).** AC2 needs a signed-in session and a database to create the event in. I'll ask you to sign in in the Playwright window, never in chat. Is the dev database in `.env` ready, and do you have a Clerk test user? AC3 repeats the checks on `npm run build` + `npm start` against the same Clerk development instance.

Out of scope (follow-ups for the PR):

- Other headers: `Strict-Transport-Security`, `X-Content-Type-Options: nosniff`, `Permissions-Policy`.
- A nonce-based strict policy (question 1, option b).
- CSP violation reporting (`report-to`).
- An E2E test that asserts the headers once Playwright tests exist.

## Files read

- `gh issue view 15`. CLAUDE.md and `docs/prd.md` were loaded into context automatically.
- Repo: `next.config.ts`, `src/proxy.ts`, `src/app/layout.tsx`, `src/app/page.tsx`, `src/app/events/[eventId]/manage/page.tsx` (first 40 lines), `src/server/auth.ts` (first 40 lines), `.env.example`, `package.json`, `vitest.config.ts`, the `src/` folder listing, `docs/explore/14-replace-starter-home.md` (format).
- Next docs: `node_modules/next/dist/docs/01-app/02-guides/content-security-policy.md`, `01-app/03-api-reference/05-config/01-next-config-js/headers.md` (X-Frame-Options, Referrer-Policy, Content-Security-Policy sections), `01-app/03-api-reference/03-file-conventions/proxy.md` (Execution order). Next source: `next/dist/server/config.js` (env loading before config), `next/dist/build/next-config-ts/transpile-config.js`.
- Clerk (`node_modules/@clerk/nextjs/dist/`): `types/server/content-security-policy.d.ts`, `esm/server/content-security-policy.js`, `types/server/clerkMiddleware.d.ts`, `esm/server/clerkMiddleware.js`, `esm/app-router/server/ClerkProvider.js`, `esm/app-router/server/DynamicClerkScripts.js`, `esm/app-router/server/utils.js`, `esm/app-router/client/ClerkScripts.js`, `esm/app-router/client/ClerkProvider.js`, `esm/utils/clerk-script-tags.js`, `types/types.d.ts`; `@clerk/shared/dist/loadClerkJsScript.mjs`; `SignInButtonProps` in `@clerk/shared/dist/types/clerk.d.ts`.
