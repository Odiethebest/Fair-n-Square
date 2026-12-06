/**
 * What the E2E tests need from the environment (#61). Locally they come from
 * .env (see .env.example); in CI, from .github/workflows/e2e.yml. Errors name
 * the missing variables, never a value.
 *
 * - E2E_DATABASE_URL: a plain Postgres used only for E2E tests; the app under
 *   test uses it too.
 * - E2E_CLERK_PUBLISHABLE_KEY and E2E_CLERK_SECRET_KEY: the Clerk development
 *   instance the tests sign in to.
 * - E2E_ORGANIZER_EMAIL: the test organizer, a user with no password.
 */
const REQUIRED = [
  "E2E_DATABASE_URL",
  "E2E_CLERK_PUBLISHABLE_KEY",
  "E2E_CLERK_SECRET_KEY",
  "E2E_ORGANIZER_EMAIL",
] as const;

export type E2eEnv = Record<(typeof REQUIRED)[number], string>;

export function readE2eEnv(
  env: Record<string, string | undefined> = process.env,
): E2eEnv {
  const result: Partial<E2eEnv> = {};
  const missing: string[] = [];
  for (const name of REQUIRED) {
    const value = env[name];
    if (value) {
      result[name] = value;
    } else {
      missing.push(name);
    }
  }
  if (missing.length > 0) {
    throw new Error(
      `E2E tests need ${missing.join(", ")}. Set them in .env (see .env.example); CI sets them in .github/workflows/e2e.yml.`,
    );
  }
  return result as E2eEnv;
}

/**
 * The E2E keys must belong to a Clerk development instance kept for tests,
 * never the one real users are in: a secret key can manage every user of its
 * instance, and production still runs on the development instance's keys.
 * @clerk/testing 2.3.3 doesn't refuse a production key itself. `appEnv` holds
 * the app's own keys as .env loaded them; CI has none, so there only the
 * human setup keeps them apart. Errors name variables, never values.
 */
export function assertTestClerkInstance(
  e2e: E2eEnv,
  appEnv: Record<string, string | undefined>,
): void {
  const publishable = e2e.E2E_CLERK_PUBLISHABLE_KEY;
  const secret = e2e.E2E_CLERK_SECRET_KEY;
  if (!publishable.startsWith("pk_test_") || !secret.startsWith("sk_test_")) {
    throw new Error(
      "E2E_CLERK_PUBLISHABLE_KEY and E2E_CLERK_SECRET_KEY must be a Clerk development instance's keys (pk_test_ and sk_test_).",
    );
  }
  const sameAsApp = [
    sameValue(appEnv.NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY, publishable),
    sameValue(appEnv.CLERK_SECRET_KEY, secret),
  ];
  if (sameAsApp.includes(true)) {
    throw new Error(
      "E2E_CLERK_PUBLISHABLE_KEY and E2E_CLERK_SECRET_KEY must come from a Clerk application kept for tests, not the app's own instance (NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY and CLERK_SECRET_KEY in .env).",
    );
  }
}

function sameValue(a: string | undefined, b: string): boolean {
  return a !== undefined && a === b;
}
