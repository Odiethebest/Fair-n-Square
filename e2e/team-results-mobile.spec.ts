import { clerk } from "@clerk/testing/playwright";
import { expect, test, type Page } from "@playwright/test";
import type { PrismaClient } from "@/generated/prisma";
import { createE2eDb } from "./support/db";
import { readE2eEnv } from "./support/env";
import { deleteEvent } from "./support/release-day";
import {
  createTeamDay,
  OTHER_COMMENTS,
  OWN_AVERAGES,
  OWN_COMMENT,
  OWN_TEAM,
  RANKED_ROWS,
} from "./support/team-day";

/**
 * The team's path on a phone (#128): after release, a team member sees the
 * normalized ranking with their own team marked, their team's per-criterion
 * averages, and only their team's comments; before release, only their team's
 * details. The data is in support/team-day.ts.
 */

// As in judge-score-mobile.spec.ts: set here, so the other specs stay desktop.
test.use({
  viewport: { width: 375, height: 812 },
  isMobile: true,
  hasTouch: true,
});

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

/** Signs in the E2E test user and returns its Clerk user ID. */
async function signIn(page: Page): Promise<string> {
  await page.goto("/");
  await clerk.signIn({ page, emailAddress: readE2eEnv().E2E_ORGANIZER_EMAIL });
  const userId = await page.evaluate(() => window.Clerk.user?.id);
  expect(userId).toMatch(/^user_/);
  return userId ?? "";
}

/** The page fits the phone's width: nothing scrolls sideways. */
async function expectNoSidewaysScroll(page: Page) {
  const overflow = await page.evaluate(
    () =>
      document.documentElement.scrollWidth -
      document.documentElement.clientWidth,
  );
  expect(overflow).toBeLessThanOrEqual(0);
}

/** No judge's user ID or member ID anywhere in the HTML. */
async function expectNoJudgeIds(page: Page, judgeIds: string[]) {
  const html = await page.content();
  for (const id of judgeIds) {
    expect(html).not.toContain(id);
  }
}

test("after release, a team member on a phone sees the normalized ranking, their averages, and their comments", async ({
  page,
}) => {
  const userId = await signIn(page);
  const day = await createTeamDay(db, userId, "RELEASED");
  eventId = day.eventId;

  await page.goto(`/events/${day.eventId}/team`);
  await expect(page.getByRole("heading", { name: OWN_TEAM })).toBeVisible();

  // The ranking, in normalized order, with only the user's team marked.
  const ranking = page
    .getByRole("region", { name: "Ranking" })
    .getByRole("listitem");
  await expect(ranking).toHaveCount(RANKED_ROWS.length);
  for (const [i, { rank, team }] of RANKED_ROWS.entries()) {
    const row = ranking.nth(i);
    await expect(row).toContainText(rank);
    await expect(row).toContainText(team);
    if (team === OWN_TEAM) {
      await expect(row).toContainText("(your team)");
    } else {
      await expect(row).not.toContainText("(your team)");
    }
  }

  // The team's own per-criterion averages.
  const averages = page.getByRole("region", {
    name: "Your scores by criterion",
  });
  for (const [criterion, average] of Object.entries(OWN_AVERAGES)) {
    // The value is the row's last text; the weight label "(60%)" comes before.
    await expect(
      averages.getByRole("listitem").filter({ hasText: criterion }),
    ).toHaveText(new RegExp(`\\(\\d+%\\)\\s*${average}$`));
  }

  // Only the team's own comments.
  const comments = page.getByRole("region", { name: "Judges' comments" });
  await expect(comments.getByRole("listitem")).toHaveText([OWN_COMMENT]);
  for (const other of OTHER_COMMENTS) {
    await expect(page.getByText(other)).toHaveCount(0);
  }

  await expectNoJudgeIds(page, day.judgeIds);
  await expectNoSidewaysScroll(page);
});

test("before release, a team member on a phone sees only their team's details", async ({
  page,
}) => {
  const userId = await signIn(page);
  const day = await createTeamDay(db, userId, "CLOSED");
  eventId = day.eventId;

  await page.goto(`/events/${day.eventId}/team`);
  await expect(page.getByRole("heading", { name: OWN_TEAM })).toBeVisible();
  await expect(
    page.getByRole("heading", { name: "Project details" }),
  ).toBeVisible();
  await expect(
    page.getByText("Results appear here after the organizers release them."),
  ).toBeVisible();

  for (const heading of [
    "Ranking",
    "Your scores by criterion",
    "Judges' comments",
  ]) {
    await expect(page.getByRole("heading", { name: heading })).toHaveCount(0);
  }
  for (const comment of [OWN_COMMENT, ...OTHER_COMMENTS]) {
    await expect(page.getByText(comment)).toHaveCount(0);
  }

  await expectNoJudgeIds(page, day.judgeIds);
  await expectNoSidewaysScroll(page);
});
