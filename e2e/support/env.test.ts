import { describe, expect, it } from "vitest";
import { assertTestClerkInstance, readE2eEnv, type E2eEnv } from "./env";

// Values are low-entropy markers, passed through helpers, so no line looks
// like a real key to gitleaks. The markers also show errors never echo a value.
const MARKER = "private-value-marker";

function e2eEnv(publishable: string, secret: string): E2eEnv {
  return {
    E2E_DATABASE_URL: `postgresql://postgres@localhost:5432/${MARKER}`,
    E2E_CLERK_PUBLISHABLE_KEY: publishable,
    E2E_CLERK_SECRET_KEY: secret,
    E2E_ORGANIZER_EMAIL: `${MARKER}@example.com`,
  };
}

function appEnv(publishable?: string, secret?: string) {
  return {
    NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY: publishable,
    CLERK_SECRET_KEY: secret,
  };
}

const testPk = `pk_test_${MARKER}_e2e`;
const testSk = `sk_test_${MARKER}_e2e`;

function thrown(run: () => void): Error {
  try {
    run();
  } catch (error) {
    if (error instanceof Error) return error;
    throw error;
  }
  throw new Error("expected an error");
}

describe("readE2eEnv", () => {
  it("returns the four E2E values when all are set", () => {
    const env = e2eEnv(testPk, testSk);
    expect(readE2eEnv({ ...env, OTHER: "ignored" })).toEqual(env);
  });

  it("names every missing or empty variable, and no value", () => {
    const env = e2eEnv(testPk, "");
    const error = thrown(() =>
      readE2eEnv({ ...env, E2E_ORGANIZER_EMAIL: undefined }),
    );
    expect(error.message).toContain(
      "E2E_CLERK_SECRET_KEY, E2E_ORGANIZER_EMAIL",
    );
    expect(error.message).not.toContain("E2E_DATABASE_URL");
    expect(error.message).not.toContain(MARKER);
  });
});

describe("assertTestClerkInstance", () => {
  it("accepts development keys that differ from the app's", () => {
    const app = appEnv(`pk_test_${MARKER}_app`, `sk_test_${MARKER}_app`);
    expect(() =>
      assertTestClerkInstance(e2eEnv(testPk, testSk), app),
    ).not.toThrow();
  });

  it("accepts development keys when the app has no keys, as in CI", () => {
    expect(() =>
      assertTestClerkInstance(e2eEnv(testPk, testSk), appEnv()),
    ).not.toThrow();
  });

  it.each([
    ["a live publishable key", `pk_live_${MARKER}`, testSk],
    ["a live secret key", testPk, `sk_live_${MARKER}`],
    ["the keys swapped", testSk, testPk],
  ])("refuses %s, naming the variables and no value", (_, pk, sk) => {
    const error = thrown(() =>
      assertTestClerkInstance(e2eEnv(pk, sk), appEnv()),
    );
    expect(error.message).toContain("pk_test_ and sk_test_");
    expect(error.message).not.toContain(MARKER);
  });

  it.each([
    ["the publishable key", appEnv(testPk, `sk_test_${MARKER}_app`)],
    ["the secret key", appEnv(`pk_test_${MARKER}_app`, testSk)],
    ["both keys", appEnv(testPk, testSk)],
  ])("refuses %s of the app's own instance", (_, app) => {
    const error = thrown(() =>
      assertTestClerkInstance(e2eEnv(testPk, testSk), app),
    );
    expect(error.message).toContain("not the app's own instance");
    expect(error.message).not.toContain(MARKER);
  });
});
