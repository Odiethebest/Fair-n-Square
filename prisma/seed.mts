import type { PrismaClient } from "../src/generated/prisma/index.js";

/** Fixed, so a second run finds and resets the demo. Must pass `z.cuid()`. */
export const DEMO_EVENT_ID = "cdemo0fair0n0square0event";

export type SeedOptions = {
  /** The developer's Clerk user ID; it gets every role in the demo event. */
  userId: string;
  /** Submission times are set relative to this. */
  now: Date;
};

// RED stub (#40): writes nothing yet, so every test in
// tests/integration/demo-seed.test.ts fails on an assertion.
export async function seedDemoEvent(
  db: PrismaClient,
  options: SeedOptions,
): Promise<{ eventId: string }> {
  void db;
  void options;
  return { eventId: DEMO_EVENT_ID };
}
