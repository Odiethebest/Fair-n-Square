import { describe, expect, it, vi } from "vitest";
import { installConsoleRedaction, redactClerkTokens } from "./redact-logs";

// What @clerk/testing 2.3.3 printed in public CI logs when a test ended with
// a Clerk request still in flight (#61). The values here are made up.
const LEAKED_LINE =
  "[Clerk Testing] FAPI request failed after 4 attempts: https://light-fowl-105.clerk.accounts.dev/v1/client?__clerk_api_version=2026-11-18&_clerk_js_version=6.50.1&__clerk_db_jwt=dvb_FAKE0123456789abcdef (Error: route.fetch: Test ended.)";

describe("redactClerkTokens", () => {
  it("masks the dev-browser token in a logged FAPI URL and keeps the rest", () => {
    expect(redactClerkTokens(LEAKED_LINE)).toBe(
      "[Clerk Testing] FAPI request failed after 4 attempts: https://light-fowl-105.clerk.accounts.dev/v1/client?__clerk_api_version=2026-11-18&_clerk_js_version=6.50.1&__clerk_db_jwt=[redacted] (Error: route.fetch: Test ended.)",
    );
  });

  it("masks the testing token, as the first parameter or followed by another one", () => {
    expect(
      redactClerkTokens(
        "https://x.clerk.accounts.dev/v1/environment?__clerk_testing_token=tt_FAKE123&_method=PATCH",
      ),
    ).toBe(
      "https://x.clerk.accounts.dev/v1/environment?__clerk_testing_token=[redacted]&_method=PATCH",
    );
  });

  it("masks every token in the text, not only the first", () => {
    const twice = `${LEAKED_LINE}\n${LEAKED_LINE}`;
    expect(redactClerkTokens(twice)).not.toContain("dvb_FAKE");
    expect(redactClerkTokens(twice).match(/\[redacted\]/g)).toHaveLength(2);
  });

  it("leaves text without a token unchanged", () => {
    const plain =
      "  ✓  3 [chromium] › e2e/team-results-mobile.spec.ts:75:1 › a team member sees the ranking (2.1s)";
    expect(redactClerkTokens(plain)).toBe(plain);
  });
});

describe("installConsoleRedaction", () => {
  function fakeConsole() {
    return {
      log: vi.fn(),
      info: vi.fn(),
      warn: vi.fn(),
      error: vi.fn(),
      debug: vi.fn(),
    };
  }

  it("masks tokens in strings passed to every console method", () => {
    const target = fakeConsole();
    const originals = { ...target };
    installConsoleRedaction(target);

    for (const method of ["log", "info", "warn", "error", "debug"] as const) {
      target[method](LEAKED_LINE, 42);
      expect(originals[method]).toHaveBeenCalledWith(
        redactClerkTokens(LEAKED_LINE),
        42,
      );
    }
  });

  it("masks tokens inside an Error, as `.catch(console.error)` passes one", () => {
    const target = fakeConsole();
    const originalError = target.error;
    installConsoleRedaction(target);

    target.error(new Error(`route.continue failed for ${LEAKED_LINE}`));

    const [printed] = originalError.mock.calls[0];
    expect(String(printed)).toContain("__clerk_db_jwt=[redacted]");
    expect(String(printed)).not.toContain("dvb_FAKE");
  });

  it("passes other values through untouched", () => {
    const target = fakeConsole();
    const originalLog = target.log;
    installConsoleRedaction(target);
    const value = { status: 200 };

    target.log("ok", value);

    expect(originalLog).toHaveBeenCalledWith("ok", value);
  });

  it("wraps a console only once when the config loads again in a worker", () => {
    const target = fakeConsole();
    const originalWarn = target.warn;
    installConsoleRedaction(target);
    const wrapped = target.warn;
    installConsoleRedaction(target);

    expect(target.warn).toBe(wrapped);
    target.warn(LEAKED_LINE);
    expect(originalWarn).toHaveBeenCalledTimes(1);
  });
});
