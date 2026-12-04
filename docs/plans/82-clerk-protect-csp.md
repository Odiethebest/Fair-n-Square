# Plan: #82 Allow Clerk Protect's script and connections in the CSP

Issue #82 · Branch `fix/82-clerk-protect-csp` · Explore note: `docs/explore/82-clerk-protect-csp.md`

Written in the session rather than saved by plan mode, so it has a descriptive name. Each step was approved by Yunhong before it was implemented.

## Context

Clerk's Frontend API makes clerk-js load `bootstrap.js` from `https://cdn.protect.clerk.com`, and that script calls `https://<client-label>.client.protect.clerk.com` on several ports. The CSP in `src/lib/security-headers.ts` blocks both, which logs console errors on every first visit. #15 left these origins out until a browser check showed a violation; #82 is that report.

## Decisions (approved)

1. Allow the origins rather than leave Protect blocked: Clerk's CSP guide lists them for every application.
2. `script-src`: the exact host `https://cdn.protect.clerk.com`, not Clerk's documented `https://*.protect.clerk.com`.
3. Change `script-src` first, and change another directive only on browser evidence and a separate approval.
4. `connect-src` (approved after the browser check): `https://*.client.protect.clerk.com:*`. An exact host can't work because the first label differs per browser, and a list of the five observed ports would break if Clerk changes them. This is narrower than the documented `https://*.protect.clerk.com:*`.
5. No `frame-src`, Turnstile, Stripe, or Google Maps origin: no violation asked for one.

## Steps

### Step 1: `script-src`

- **RED:** in `src/lib/security-headers.test.ts`, test that `script-src` contains `https://cdn.protect.clerk.com` in dev and production, that no other directive has a `protect.clerk.com` source, and that the exact host is the only one. Narrow the #15 test to "leaves out Clerk's optional Stripe, Google Maps, and Turnstile origins". Expect the new tests to fail on assertions.
- **GREEN:** add `CLERK_PROTECT_SCRIPTS` to `script-src` in `src/lib/security-headers.ts`, in dev and production, so the "differs from production only by `'unsafe-eval'`" test still holds.
- **Check:** the browser check from the explore note. It found the `connect-src` violations, which led to step 2.

### Step 2: `connect-src`

- **RED:** test that `connect-src` contains `https://*.client.protect.clerk.com:*` in dev and production, and replace step 1's "no other directive" and "exact host" tests with one test: the `protect.clerk.com` sources are exactly the script host in `script-src` and the client hosts in `connect-src`.
- **GREEN:** add `CLERK_PROTECT_CONNECTIONS` to `connect-src`.
- **Negative controls:** temporarily use `https://*.protect.clerk.com:*`, drop the `:*`, and add the source to `img-src`; each must fail the tests. Restore the file byte for byte.

## Verification

- `npm run typecheck`, `npm run lint`, Prettier on tracked files, `npm test`, `npm run build`.
- The browser check before and after, in dev and in a local production build, signed out and signed in, on `/events`, `/events/new`, and a manage page.
- Manual: Account Portal sign-in, sign-up, sign-out, and Manage account.
- Not possible yet: a deployed production environment.
