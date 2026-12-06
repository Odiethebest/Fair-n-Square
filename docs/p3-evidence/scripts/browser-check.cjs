/* eslint-disable @typescript-eslint/no-require-imports -- a standalone CommonJS Node script, kept as it ran; not part of the app */
// 375 px browser checks for #57 (judge list, scoring form) and #60 (team
// page), against the isolated browser-check worktree on the local database.
// Opens a visible Chromium; the user signs in to Clerk; then it runs alone.
// Usage: node browser-check.cjs <playwright-core dir> <chrome.exe> <out dir>
//          <base url> <worktree dir> <test database url>
// The worktree holds the temporary seed runner shown in ../README.md, section 8.
const path = require("node:path");
const fs = require("node:fs");
const [pwDir, chromePath, outDir, BASE, WT, TEST_DB] = process.argv.slice(2);
const { execSync } = require("node:child_process");
const { chromium } = require(pwDir);

const WIDTH = 375;
const results = [];
function record(name, ok, detail) {
  results.push({ name, ok, detail });
  console.log(`${ok ? "PASS" : "FAIL"} ${name}${detail ? ` — ${detail}` : ""}`);
}

async function overflow(page) {
  return page.evaluate(() => ({
    scrollWidth: document.documentElement.scrollWidth,
    clientWidth: document.documentElement.clientWidth,
  }));
}

async function shot(page, name) {
  const { scrollWidth, clientWidth } = await overflow(page);
  await page.screenshot({
    path: path.join(outDir, `${name}.png`),
    fullPage: true,
  });
  record(
    `${name}: no horizontal scroll at ${WIDTH}px`,
    scrollWidth <= clientWidth,
    `scrollWidth ${scrollWidth}, clientWidth ${clientWidth}`,
  );
}

(async () => {
  fs.mkdirSync(outDir, { recursive: true });
  const context = await chromium.launchPersistentContext(
    path.join(outDir, "profile"),
    {
      headless: false,
      executablePath: chromePath,
      viewport: { width: WIDTH, height: 812 },
      isMobile: true,
      hasTouch: true,
    },
  );
  const page = context.pages()[0] ?? (await context.newPage());
  page.on("dialog", (dialog) => dialog.accept());

  try {
    await page.goto(`${BASE}/events`);
    console.log(
      "WAITING: sign in to Clerk in the Chromium window (up to 20 minutes)...",
    );
    await page.waitForURL((url) => url.pathname === "/events", {
      timeout: 20 * 60 * 1000,
    });
    await page.waitForLoadState("load");
    console.log("Signed in.");

    // Seed the disposable database for the signed-in user. The Clerk user ID
    // goes only into the seed's environment; it is never printed or saved.
    if (!/localhost:55432\/fns_browser$/.test(TEST_DB))
      throw new Error("refusing to seed: not the test database");
    await page.waitForFunction(() => window.Clerk && window.Clerk.user, null, {
      timeout: 30000,
    });
    const userId = await page.evaluate(() => window.Clerk.user.id);
    if (!/^user_[A-Za-z0-9]+$/.test(userId))
      throw new Error("unexpected Clerk user ID format");
    try {
      const seedOut = execSync("node --experimental-strip-types seed-run.mts", {
        cwd: WT,
        env: {
          ...process.env,
          SEED_USER_ID: userId,
          DATABASE_URL_UNPOOLED: TEST_DB,
          DATABASE_URL: TEST_DB,
          NODE_OPTIONS: "--experimental-strip-types",
        },
        stdio: "pipe",
      }).toString();
      console.log("SEED: " + seedOut.split(userId).join("<user-id>").trim());
    } catch (seedError) {
      const mask = (s) =>
        String(s ?? "")
          .split(userId)
          .join("<user-id>");
      console.log("SEED STDOUT:\n" + mask(seedError.stdout).slice(-1500));
      console.log("SEED STDERR:\n" + mask(seedError.stderr).slice(-1500));
      throw new Error("seed failed (output above, user ID masked)");
    }
    record("seeded the disposable database for the signed-in user", true);
    await page.goto(`${BASE}/events`);
    await page.waitForLoadState("load");
    console.log("Running checks.");

    // /events
    await shot(page, "01-events");
    const scoreLink = page.getByRole("link", { name: "Score teams" }).first();
    const teamLink = page.getByRole("link", { name: "Team page" }).first();
    record("/events shows a Score teams link", (await scoreLink.count()) > 0);
    record("/events shows a Team page link", (await teamLink.count()) > 0);
    const judgeHref = await scoreLink.getAttribute("href");
    const teamHref = await teamLink.getAttribute("href");
    const eventPath = judgeHref.replace(/\/judge$/, "");

    // Judge list
    await page.goto(`${BASE}${judgeHref}`);
    await shot(page, "02-judge-list");
    const rows = page.locator("main ul li a");
    const rowCount = await rows.count();
    const toScore = page.locator("main ul li a", { hasText: "To score" });
    record(
      "judge list shows assigned teams with badges",
      rowCount > 0,
      `${rowCount} teams, ${await toScore.count()} to score`,
    );

    // Scoring form: a failed submit
    await toScore.first().click();
    await page.waitForURL(/\/judge\/[^/]+$/);
    const teamPath = new URL(page.url()).pathname;
    await shot(page, "03-score-form");
    const inputs = page.locator('input[type="number"]');
    const n = await inputs.count();
    const min = Number(await inputs.first().getAttribute("min"));
    const max = Number(await inputs.first().getAttribute("max"));
    for (let i = 0; i < n; i += 1) await inputs.nth(i).fill("");
    if (n > 1) await inputs.nth(1).fill(String(max + 1));
    await page.getByRole("button", { name: "Submit scores" }).click();
    await page
      .getByText("Fix the highlighted fields")
      .waitFor({ timeout: 15000 });
    await shot(page, "04-score-form-errors");
    record(
      "blank score shows 'Enter a score.'",
      (await page.getByText("Enter a score.").count()) > 0,
    );
    if (n > 1) {
      record(
        "out-of-range score shows its error",
        (await page.getByText("outside the event's scale").count()) > 0,
      );
      record(
        "typed value is kept after a failed submit",
        (await inputs.nth(1).inputValue()) === String(max + 1),
      );
    }

    // Valid submit
    for (let i = 0; i < n; i += 1)
      await inputs.nth(i).fill(String(min + (i % (max - min + 1))));
    await page.locator("textarea").fill("Browser check: clear demo.");
    await page.getByRole("button", { name: "Submit scores" }).click();
    await page.waitForURL((url) => url.pathname === judgeHref, {
      timeout: 15000,
    });
    await shot(page, "05-judge-list-after-submit");
    const submittedNow = await page
      .locator(`main ul li a[href="${teamPath}"]`, { hasText: "Submitted" })
      .count();
    record("the scored team now shows Submitted", submittedNow === 1);

    // Team page before release
    await page.goto(`${BASE}${teamHref}`);
    await shot(page, "06-team-before-release");
    record(
      "team page hides results before release",
      (await page
        .getByText("Results appear here after the organizers release them.")
        .count()) === 1,
    );

    // Organizer closes judging; the form becomes read-only
    await page.goto(`${BASE}${eventPath}/manage`);
    await page.getByRole("button", { name: "Close judging" }).click();
    await page
      .getByText("Status: Closed")
      .first()
      .waitFor({ timeout: 15000 })
      .catch(() => {});
    await page.goto(`${BASE}${teamPath}`);
    await shot(page, "07-score-form-closed");
    record(
      "form is read-only after close",
      (await inputs.first().isDisabled()) &&
        (await page.getByRole("button", { name: "Submit scores" }).count()) ===
          0,
    );

    // Organizer releases; the team page shows results
    await page.goto(`${BASE}${eventPath}/manage`);
    await page.getByRole("button", { name: "Release results" }).click();
    await page.waitForTimeout(2000);
    await page.goto(`${BASE}${teamHref}`);
    await shot(page, "08-team-after-release");
    record(
      "team page shows the ranking after release",
      (await page.getByRole("heading", { name: "Ranking" }).count()) === 1,
    );
    record(
      "own team is marked",
      (await page.getByText("(your team)").count()) === 1,
    );
    record(
      "averages section shown",
      (await page
        .getByRole("heading", { name: "Your scores by criterion" })
        .count()) === 1,
    );
    const body = await page.locator("main").innerText();
    record(
      "no judge user IDs on the team page",
      !/user_demo_|user_[A-Za-z0-9]{20,}/.test(body),
    );
  } catch (error) {
    record("run completed", false, String(error).slice(0, 300));
    await page
      .screenshot({ path: path.join(outDir, "error.png"), fullPage: true })
      .catch(() => {});
  } finally {
    fs.writeFileSync(
      path.join(outDir, "results.json"),
      JSON.stringify(results, null, 2),
    );
    const failed = results.filter((r) => !r.ok).length;
    console.log(`DONE: ${results.length - failed} passed, ${failed} failed`);
    await context.close();
  }
})();
