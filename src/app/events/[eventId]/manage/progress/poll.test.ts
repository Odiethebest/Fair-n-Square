import { describe, expect, it } from "vitest";
import { POLL_INTERVAL_MS, pollOutcome } from "./poll";

describe("pollOutcome", () => {
  it("polls about every 5 seconds", () => {
    expect(POLL_INTERVAL_MS).toBe(5000);
  });

  it.each([200, 204])("shows the data for %i", (status) => {
    expect(pollOutcome(status)).toBe("update");
  });

  it.each([401, 403, 404])(
    "stops polling for good after an authorization failure (%i)",
    (status) => {
      expect(pollOutcome(status)).toBe("stop");
    },
  );

  it("stops polling for good when the API redirects (Clerk sends a signed-out poll to sign-in)", () => {
    // fetch with redirect: "manual" gives an opaque redirect with status 0.
    expect(pollOutcome(0, "opaqueredirect")).toBe("stop");
  });

  it("still shows a normal response as before when the type is given", () => {
    expect(pollOutcome(200, "basic")).toBe("update");
    expect(pollOutcome(500, "basic")).toBe("retry");
  });

  it.each([302, 400, 429, 500, 502, 503])(
    "keeps the last data and retries on %i",
    (status) => {
      expect(pollOutcome(status)).toBe("retry");
    },
  );
});
