/** How often the progress board polls its API (CLAUDE.md decision 2). */
export const POLL_INTERVAL_MS = 5000;

/**
 * What the board does with a poll's HTTP status: show the new data, retry
 * on the next tick, or stop for good. 401, 403, and 404 are what an
 * authorization failure looks like (requireEventRole's 404, Clerk's 401 or
 * 404 when signed out), and retrying them would only repeat the denial.
 */
export function pollOutcome(
  status: number,
  type?: string,
): "update" | "retry" | "stop" {
  void type;
  if (status === 401 || status === 403 || status === 404) {
    return "stop";
  }
  return status >= 200 && status < 300 ? "update" : "retry";
}
