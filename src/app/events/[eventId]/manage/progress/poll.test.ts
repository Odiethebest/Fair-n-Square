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

  it.each([302, 400, 429, 500, 502, 503])(
    "keeps the last data and retries on %i",
    (status) => {
      expect(pollOutcome(status)).toBe("retry");
    },
  );
});
