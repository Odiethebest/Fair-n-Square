import { clerk } from "@clerk/testing/playwright";
import { expect, test, type Page } from "@playwright/test";
import type { PrismaClient } from "@/generated/prisma";
import { createE2eDb } from "./support/db";
import { readE2eEnv } from "./support/env";
import {
  createJudgingDay,
  CRITERIA,
  SCORED_TEAM,
  UNSCORED_TEAM,
} from "./support/judging-day";
import { deleteEvent } from "./support/release-day";

/**
 * The judge's path on a phone (#62): given an event in JUDGING and a
 * signed-in judge on a 375 px viewport, when the judge opens an assigned
 * team, fills in every criterion, and submits, then their list shows that
 * team as submitted. The data is in support/judging-day.ts.
 */

// Set here rather than as a project in playwright.config.ts, so the other
// specs keep the desktop viewport. Chromium supports isMobile and hasTouch.
test.use({
  viewport: { width: 375, height: 812 },
  isMobile: true,
  hasTouch: true,
});

/** A different score per criterion, so a mixed-up save is caught. */
const ENTERED: Record<string, number> = {
  Impact: 7,
  Execution: 8,
  Presentation: 9,
};
const COMMENT = "Clear demo, strong execution.";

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

/** A team's row in the judge's list, found by the team's name. */
function teamRow(page: Page, name: string) {
  return page.getByRole("listitem").filter({ hasText: name });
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

test("a judge on a phone scores an assigned team and their list shows it as submitted", async ({
  page,
}) => {
  // Sign in on a public page that loads Clerk, with a sign-in token: the
  // test user has no password. In this test's event it is only a judge.
  await page.goto("/");
  await clerk.signIn({
    page,
    emailAddress: readE2eEnv().E2E_ORGANIZER_EMAIL,
  });
  const userId = await page.evaluate(() => window.Clerk.user?.id);
  expect(userId).toMatch(/^user_/);

  const day = await createJudgingDay(db, userId ?? "");
  eventId = day.eventId;
  const listPath = `/events/${day.eventId}/judge`;

  // The list: two assigned teams, nothing submitted.
  await page.goto(listPath);
  await expect(page.getByText("0 of 2 submitted")).toBeVisible();
  await expect(teamRow(page, SCORED_TEAM)).toContainText("To score");
  await expect(teamRow(page, UNSCORED_TEAM)).toContainText("To score");
  await expectNoSidewaysScroll(page);

  // Open the team and fill in every criterion.
  await teamRow(page, SCORED_TEAM).getByRole("link").tap();
  await expect(page).toHaveURL(new RegExp(`${listPath}/${day.scoredTeamId}$`));
  await expect(page.getByRole("heading", { name: SCORED_TEAM })).toBeVisible();
  await expect(page.getByRole("spinbutton")).toHaveCount(CRITERIA.length);
  for (const criterion of CRITERIA) {
    await page
      .getByRole("spinbutton", { name: criterion.name })
      .fill(String(ENTERED[criterion.name]));
  }
  await page.getByLabel("Comment").fill(COMMENT);
  await expectNoSidewaysScroll(page);

  await page.getByRole("button", { name: "Submit scores" }).tap();

  // Back on the list: only the scored team is submitted.
  await expect(page).toHaveURL(new RegExp(`${listPath}$`));
  await expect(teamRow(page, SCORED_TEAM)).toContainText("Submitted");
  await expect(teamRow(page, UNSCORED_TEAM)).toContainText("To score");
  await expect(page.getByText("1 of 2 submitted")).toBeVisible();
  await expectNoSidewaysScroll(page);

  // And the server stored what was entered: submitted, each criterion's
  // score, and the comment.
  const assignment = await db.assignment.findFirstOrThrow({
    where: { eventId: day.eventId, teamId: day.scoredTeamId },
    include: { scores: { include: { criterion: true } } },
  });
  expect(assignment.submittedAt).not.toBeNull();
  expect(assignment.comment).toBe(COMMENT);
  expect(
    Object.fromEntries(
      assignment.scores.map((s) => [s.criterion.name, s.value]),
    ),
  ).toEqual(ENTERED);
});
