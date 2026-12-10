import { inspect } from "node:util";

/**
 * Masks Clerk tokens in E2E console output (#61).
 *
 * When a test ends while a Clerk request is still in flight, @clerk/testing
 * 2.3.3 logs "[Clerk Testing] FAPI request failed … (Error: route.fetch: Test
 * ended.)" with the request's full URL. On a development instance that URL
 * carries the browser's `__clerk_db_jwt` dev-browser token, and the retried
 * URL carries `__clerk_testing_token`. CI logs are public, so every console
 * line from a test worker goes through `redactClerkTokens` first.
 */
const TOKEN_PARAM =
  /([?&](?:__clerk_db_jwt|__clerk_testing_token)=)[^&\s"'`)<>]+/g;

export function redactClerkTokens(text: string): string {
  return text.replace(TOKEN_PARAM, "$1[redacted]");
}

const METHODS = ["log", "info", "warn", "error", "debug"] as const;
type Method = (typeof METHODS)[number];
type ConsoleLike = Record<Method, (...args: unknown[]) => void>;

const INSTALLED = Symbol.for("fair-n-square.e2e.consoleRedaction");

/**
 * Wraps the console methods so strings, and anything else that prints as a
 * token (an Error from `.catch(console.error)`, say), are masked before they
 * are written. Other values pass through as they are. Playwright loads
 * playwright.config.ts in the runner and again in each worker, so a second
 * call on the same console does nothing.
 */
export function installConsoleRedaction(target: ConsoleLike = console): void {
  const flagged = target as ConsoleLike & { [INSTALLED]?: true };
  if (flagged[INSTALLED]) return;
  for (const method of METHODS) {
    const original = target[method].bind(target);
    target[method] = (...args: unknown[]) => original(...args.map(redactArg));
  }
  flagged[INSTALLED] = true;
}

/** What installOutputRedaction needs: process.stdout and process.stderr have it. */
export interface WriteTarget {
  write(chunk: unknown, ...rest: unknown[]): boolean;
}

const OUTPUT_INSTALLED = Symbol.for("fair-n-square.e2e.outputRedaction");

/**
 * Wraps a stream's `write` so every chunk is masked before it is written.
 * Playwright's list reporter prints a failed test's error with
 * `process.stdout.write`, not through console, so a failed URL assertion
 * would print a received URL with `__clerk_db_jwt` unmasked (#61). A Buffer
 * stays a Buffer, a chunk without a token passes through as the same value,
 * and the other arguments (encoding, callback) are passed on. A token split
 * across two writes isn't caught; the reporter writes each message whole.
 * A second call on the same stream does nothing.
 */
export function installOutputRedaction(target: WriteTarget): void {
  const flagged = target as WriteTarget & { [OUTPUT_INSTALLED]?: true };
  if (flagged[OUTPUT_INSTALLED]) return;
  const original = target.write.bind(target);
  target.write = (chunk: unknown, ...rest: unknown[]) =>
    original(redactChunk(chunk), ...rest);
  flagged[OUTPUT_INSTALLED] = true;
}

function redactChunk(chunk: unknown): unknown {
  if (typeof chunk === "string") return redactClerkTokens(chunk);
  if (!(chunk instanceof Uint8Array)) return chunk;
  const text = Buffer.from(chunk).toString("utf8");
  const redacted = redactClerkTokens(text);
  return redacted === text ? chunk : Buffer.from(redacted, "utf8");
}

function redactArg(arg: unknown): unknown {
  if (typeof arg === "string") return redactClerkTokens(arg);
  if (arg === null || typeof arg !== "object") return arg;
  const printed = inspect(arg);
  const redacted = redactClerkTokens(printed);
  return redacted === printed ? arg : redacted;
}
