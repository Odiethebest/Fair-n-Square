## Security (OWASP Top 10)

- **Broken access control** is the main risk here. Every action and query calls `requireEventRole`, with two exceptions that call only `requireUser()`: `createEvent`, because the event doesn't exist yet, and `listMyEvents` (the `/events` list), because it spans events. `listMyEvents` takes no client input and filters every row by the session's `userId`. Don't copy either pattern elsewhere. Never trust an `eventId`, `teamId`, or role sent by the client: check that the resource belongs to the event and that the user holds the role. Middleware only redirects signed-out users and is never the authorization layer (CVE-2025-29927 showed it can be bypassed). Keep results hidden until `RELEASED`, enforced on the server.
- **Injection:** use Prisma only, never `$queryRawUnsafe`. Validate every input with Zod. Team descriptions and judge comments are untrusted, so never render them with `dangerouslySetInnerHTML`.
- **Cryptographic failures and secrets:** secrets live only in environment variables, never in code or logs. Only `NEXT_PUBLIC_*` variables reach the browser, so no secret ever gets that prefix. Invite tokens are random (at least 128 bits), stored hashed, expiring, and revocable.
- **Security misconfiguration:** set security headers (CSP, `frame-ancestors`, `Referrer-Policy`) in `next.config`; never return stack traces in production.
- **Vulnerable and outdated components:** commit the lockfile, run `npm audit` in CI, and ask before adding a dependency.
- **Authentication failures:** Clerk owns sign-in. Check the session on the server for every request. No custom password code.
- **Integrity and SSRF:** production deploys only from `main` after CI passes. The server never fetches URLs that teams or judges supplied.
- **Logging:** log authorization denials and edits rejected by locking, without secrets or personal data.
- **AI feature (stretch):** treat judges' notes as untrusted input that may contain prompt injection. The agent gets read-only tools scoped to one team and writes drafts only. Nothing reaches a team until an organizer approves it.
