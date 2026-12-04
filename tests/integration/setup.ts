import { afterAll, beforeEach, vi } from "vitest";
import { signOut } from "./clerk-stub";
import { resetDatabase, testDb } from "./test-db";

vi.mock("@/server/db", async () => {
  const { testDb } = await import("./test-db");
  return { db: testDb };
});

vi.mock("@clerk/nextjs/server", async () => {
  const { protect } = await import("./clerk-stub");
  return { auth: { protect } };
});

beforeEach(async () => {
  await resetDatabase();
  signOut();
});

afterAll(async () => {
  await testDb.$disconnect();
});
