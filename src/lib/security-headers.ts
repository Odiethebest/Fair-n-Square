export type HeaderEntry = { key: string; value: string };

export type SecurityHeaderOptions = {
  /** True only when `next dev` loads the config. */
  dev: boolean;
  /** Clerk Frontend API host, e.g. "example-1.clerk.accounts.dev". */
  clerkFrontendApi: string;
};

export function securityHeaders(options: SecurityHeaderOptions): HeaderEntry[] {
  void options;
  return [];
}

export function clerkFrontendApiFromPublishableKey(
  key: string | undefined,
): string | null {
  void key;
  return null;
}
