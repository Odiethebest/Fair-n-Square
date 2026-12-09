// Screenshots a public GitHub page, logged out, for the Project 3 report.
//   node docs/p3-report/tools/shot.mjs <out-name.png> <url> [css-selector] [width]
// With a selector, only that element is captured; otherwise the viewport.
// Saves into docs/p3-report/img/github/ and logs every capture in
// captured.jsonl with its URL and time (PST). The report uses crops of some
// captures (the *-crop.png and *-top.png files), made with ImageMagick.
import { chromium } from "@playwright/test";
import { appendFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

const OUT = fileURLToPath(new URL("../img/github/", import.meta.url));
const LOG = fileURLToPath(new URL("./captured.jsonl", import.meta.url));
const HIDE_CSS = `
  .js-cookie-consent-banner, #cookie-consent-banner, ghcc-consent, .cookie-consent,
  .signup-prompt-bg, .signup-prompt, [data-testid="signup-prompt"],
  .js-notice, .flash-full.js-notice, .js-flash-container .flash-warn,
  .footer, footer[role="contentinfo"], header.HeaderMktg, .AppHeader { display: none !important; }
`;

const [name, url, selector, width = "1280"] = process.argv.slice(2);
const browser = await chromium.launch();
try {
  const context = await browser.newContext({
    viewport: { width: Number(width), height: 900 },
    deviceScaleFactor: 2,
    colorScheme: "light",
    locale: "en-US",
    timezoneId: "America/Los_Angeles",
  });
  const page = await context.newPage();
  await page.goto(url, { waitUntil: "domcontentloaded", timeout: 60000 });
  await page
    .waitForLoadState("networkidle", { timeout: 30000 })
    .catch(() => {});
  await page.addStyleTag({ content: HIDE_CSS }).catch(() => {});
  await page.waitForTimeout(1500);
  if (selector) {
    const el = page.locator(selector).first();
    await el.scrollIntoViewIfNeeded();
    await page.waitForTimeout(800);
    await el.screenshot({ path: `${OUT}${name}` });
  } else {
    await page.screenshot({ path: `${OUT}${name}` });
  }
} finally {
  await browser.close();
}
const pst = new Date(Date.now() - 8 * 3600 * 1000)
  .toISOString()
  .replace(/\.\d+Z$/, "-08:00");
appendFileSync(
  LOG,
  JSON.stringify({
    file: name,
    url,
    selector: selector ?? null,
    capturedAt: pst,
  }) + "\n",
);
console.log("saved", name);
