# Explore: #82 The CSP blocks Clerk's cdn.protect.clerk.com script

2026-12-04 · Explore phase · Issue #82 · Branch `fix/82-clerk-protect-csp` from `main` at fc6fcf5 (fast-forwarded to e1e48f8 before committing; `src/lib` is the same in both)

## Summary

Clerk's Frontend API tells clerk-js to load a Clerk Protect script, `bootstrap.js` from `https://cdn.protect.clerk.com`, on every page. Our CSP blocked it in `script-src`. Once the script was allowed, it made `fetch` calls to a per-browser subdomain of `client.protect.clerk.com` on five ports, and `connect-src` blocked those. Allowing `https://cdn.protect.clerk.com` in `script-src` and `https://*.client.protect.clerk.com:*` in `connect-src` removes every violation in dev and in a local production build, signed in and signed out. Nothing else needs a new origin.

All identifiers below are redacted: `<frontend-api>` is the dev instance's Frontend API host, `ins_<instance>` its instance ID, and `<client-label>` the per-browser part of the Protect hostname.

## Confirmed findings

1. **The policy blocked it on purpose.** `script-src` allowed `'self'`, `'unsafe-inline'`, `'unsafe-eval'` (dev only), and the Frontend API host. #15 left `*.protect.clerk.com` out (decision 2 of `docs/plans/parsed-spinning-quilt.md`), and `security-headers.test.ts` asserted that no `protect.clerk.com` origin appeared.
2. **The runtime clerk-js version floats.** The lockfile has `@clerk/nextjs` 7.10.4 and `@clerk/shared` 4.48.0, unchanged since the scaffold. `versionSelector` in `@clerk/shared` requests `@clerk/clerk-js@6` from the Frontend API, so the browser runs the latest 6.x. It was 6.50.1 (published 2026-12-03 23:51 UTC) during the checks.
3. **The script URL comes from the server, not from clerk-js.** No clerk-js build from 6.48.1 to 6.50.1 contains `cdn.protect.clerk.com` or `bootstrap.js`. clerk-js reads `protect_config.loaders` from `/v1/environment` and appends each loader as an element (`applyLoader`). The loader code is the same in 6.50.0 and 6.50.1.
4. **This instance's environment lists the loader for every clerk-js version.** `GET https://<frontend-api>/v1/environment?_clerk_js_version=<v>` for 6.48.1, 6.50.0, and 6.50.1 returned the same single loader: `<script type="module">` in `<head>` with `src` `https://cdn.protect.clerk.com/ins_<instance>/c/{cid}/bootstrap.js?v={sdkver}`, and no `rollout` value (so every page load). The `v=6.50.1` in the issue's URL is `{sdkver}`, the page's clerk-js version.
5. **Why the error looked intermittent.** After it runs, Protect stores a token in `localStorage` under `__clerk_protect_st:<frontend-api>`. While that key exists, clerk-js doesn't run the loader, so reloads load nothing from `protect.clerk.com`. Removing only that key brings the script and its requests back; removing `__clerk_protect_pid` or `__clerk_environment` doesn't.
6. **What the script connects to.** On each first load, `bootstrap.js` calls `https://<client-label>.client.protect.clerk.com` with 6 requests on 443 and 1 each on 8443, 18443, 2082, and 992. `<client-label>` was different in every new browser session, so no exact host fits. The five ports were the same in every run.
7. **No other directive is involved.** No `frame-src`, `worker-src`, `img-src`, `style-src`, or `font-src` violation appeared on any page, before or after the fix.
8. **Clerk's documentation.** [CSP headers](https://clerk.com/docs/guides/secure/best-practices/csp-headers) lists `https://*.protect.clerk.com` in `script-src` and `frame-src` and `https://*.protect.clerk.com:*` in `connect-src`, says the `:*` is needed because these hosts use ports other than 443, and says the abuse and fraud protection domains are included "for every application, regardless of plan or enabled features." [Get started with Protect](https://clerk.com/docs/guides/protect/getting-started) says each instance has its own protection settings, and that instances created on or after 2026-10-27 start with Device Intelligence checks on.
9. **Blocking it did not break the session.** With both origins blocked, signed-in pages loaded, `/v1/environment` and `/v1/client` returned 200, and the user stayed signed in.

## Hypotheses (not confirmed)

- **The trigger.** #15's checks on 2026-12-03 (about 04:45–05:09 UTC) saw no violation. Either Clerk started returning the loader for this instance after that, through a rollout, a Dashboard setting, or a default for new instances, or that check's browser already held a Protect token. Nobody with Dashboard access has looked, so the exact trigger is unconfirmed.
- **The token expires.** If it does, the violations would have come back on later visits without the fix. Its lifetime wasn't measured.
- **Blocked checks and sign-up.** With Device Intelligence required, a sign-up without a Protect token would be blocked. Sign-in and sign-up run on Clerk's Account Portal, where our CSP doesn't apply, so the blocked checks on our pages probably didn't affect them.

## Browser checks

Local Playwright (`playwright-core` from the Playwright MCP's npx cache, driving the installed Chrome, cache disabled, a `securitypolicyviolation` listener added before any script ran). No project dependency was added. Each first load used a new browser context (empty cache, storage, and cookies) or a signed-in profile with the `__clerk_protect_*` keys removed. Sign-in to that profile was done by hand.

| Server                                                                                                             | Before the fix (`script-src` only)                                                   | After the fix                                                         |
| ------------------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------ | --------------------------------------------------------------------- |
| `npm run dev`, signed out: 3 first loads, then 3–4 reloads                                                         | 10 `connect-src` violations per first load, 0 on reloads                             | 0 violations; the 10 Protect requests return 200 (GET) and 204 (POST) |
| `npm run dev`, signed in: `/events`, `/events/new`, a manage page, 2 loads each with and without the Protect token | 10 per load without the token, 0 with it (no event existed for the manage page then) | 0 everywhere                                                          |
| `npm run build && npm start`, signed out and signed in, same pages                                                 | not run                                                                              | 0 everywhere; the policy has no `'unsafe-eval'`                       |

The manage page was checked on one temporary event, "TEMP #82 CSP check - safe to delete", created through `/events/new` in the shared development database and deleted afterwards by its ID and name (1 event, 1 criterion, 1 member).

**Manual checks (Yunhong):** sign-in, sign-up, sign-out, Manage account, and a fresh-session CSP check on the local production build all passed.

**Not checked:** a deployed production environment (none is deployed yet), and a production Clerk instance (`pk_live_`).
