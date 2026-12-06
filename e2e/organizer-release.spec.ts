import { clerk } from "@clerk/testing/playwright";
import { expect, test } from "@playwright/test";
import type { PrismaClient } from "@/generated/prisma";
import { createE2eDb } from "./support/db";
import { readE2eEnv } from "./support/env";
import {
  createReleaseDay,
  deleteEvent,
  RANKED_ROWS,
} from "./support/release-day";

/**
 * The organizer's path (#61): given a CLOSED event with submitted scores,
 * when the organizer releases the results, then the results page shows the
 * teams in ranked order. The data is in support/release-day.ts.
 */

let db: PrismaClient;
let eventId: string | undefined;

test.beforeAll(() => {
  db = createE2eDb();
});

test.afterEach(async () => {
  if (eventId !== undefined) {
    await deleteEvent(db, eventId);
    eventId = undefined;
  }
});

test.afterAll(async () => {
  await db.$disconnect();
});

test("the organizer releases a closed event and sees the teams in ranked order", async ({
  page,
}) => {
  // Sign in on a public page that loads Clerk, with a sign-in token: the
  // test user has no password.
  await page.goto("/");
  await clerk.signIn({
    page,
    emailAddress: readE2eEnv().E2E_ORGANIZER_EMAIL,
  });
  const userId = await page.evaluate(() => window.Clerk.user?.id);
  expect(userId).toMatch(/^user_/);

  eventId = await createReleaseDay(db, userId ?? "");
  const resultsPath = `/events/${eventId}/manage/results`;

  await page.goto(resultsPath);
  await expect(page.getByRole("heading", { name: "Results" })).toBeVisible();

  // Releasing asks for confirmation first.
  page.once("dialog", (dialog) => dialog.accept());
  await page.getByRole("button", { name: "Release results" }).click();

  await expect(page.getByText("The results are released.")).toBeVisible();
  await expect(page).toHaveURL(new RegExp(`${resultsPath}$`));
  const event = await db.event.findUniqueOrThrow({ where: { id: eventId } });
  expect(event.status).toBe("RELEASED");

  const rows = page.getByRole("table").locator("tbody").getByRole("row");
  await expect(rows).toHaveCount(RANKED_ROWS.length);
  for (const [i, { rank, team }] of RANKED_ROWS.entries()) {
    const cells = rows.nth(i).getByRole("cell");
    await expect(cells.nth(0)).toHaveText(rank);
    await expect(cells.nth(1)).toHaveText(team);
  }
});
