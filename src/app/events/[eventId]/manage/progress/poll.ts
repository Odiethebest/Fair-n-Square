/** How often the progress board polls its API (CLAUDE.md decision 2). */
export const POLL_INTERVAL_MS = 5000;

/**
 * What the board does with a poll's response: show the new data, retry on
 * the next tick, or stop for good. An authorization failure looks like a
 * 401, 403, or 404 (requireEventRole's 404) or a redirect (Clerk sends a
 * signed-out request toward sign-in; the board fetches with
 * `redirect: "manual"`, so that arrives as an "opaqueredirect" response),
 * and retrying it would only repeat the denial.
 */
export function pollOutcome(
  status: number,
  type?: string,
): "update" | "retry" | "stop" {
  if (
    type === "opaqueredirect" ||
    status === 401 ||
    status === 403 ||
    status === 404
  ) {
    return "stop";
  }
  return status >= 200 && status < 300 ? "update" : "retry";
}
