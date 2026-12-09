// Builds the Project 3 report PDF from report.html (#150).
//   node docs/p3-report/src/build.mjs [out.pdf]
// Needs the repo's dev dependencies (npm ci) and Chromium
// (npx playwright install chromium). Writes
// docs/p3-report/CS_6983_P3_Ziqi_Yang_Yunhong_Huang.pdf by default.
// - <!--svg:name.svg--> is replaced by that SVG file from src/ (vector in the PDF).
// - <!--html:reflections.html--> is replaced by Appendix B. When both
//   docs/reflections/yunhong.md and docs/reflections/ziqi.md exist, the build
//   regenerates src/reflections.html from them first; otherwise it uses the
//   committed copy.
// - Image paths are relative to docs/p3-report/.
// - Figures are numbered in document order; <a class="fig" href="#id"></a>
//   becomes "Figure N".
import { chromium } from "@playwright/test";
import {
  existsSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { reflectionToHtml } from "../tools/md2html.mjs";

const here = dirname(fileURLToPath(import.meta.url));
const root = resolve(here, "..");
const reflectionsDir = resolve(root, "../reflections");
const reflections = [
  ["yunhong.md", "Yunhong Huang"],
  ["ziqi.md", "Ziqi (Odie) Yang"],
];
const out = resolve(
  process.argv[2] ?? join(root, "CS_6983_P3_Ziqi_Yang_Yunhong_Huang.pdf"),
);

if (reflections.every(([file]) => existsSync(join(reflectionsDir, file)))) {
  const appendix = reflections
    .map(([file, title]) =>
      reflectionToHtml(readFileSync(join(reflectionsDir, file), "utf8"), title),
    )
    .join("\n");
  writeFileSync(join(here, "reflections.html"), `${appendix}\n`);
} else {
  console.warn(
    "docs/reflections/ is missing yunhong.md or ziqi.md; using the committed src/reflections.html",
  );
}

let html = readFileSync(join(here, "report.html"), "utf8");
html = html.replace(/<!--svg:([\w.-]+)-->/g, (_, name) =>
  readFileSync(join(here, name), "utf8").replace(/<svg width="\d+"/, "<svg"),
);
html = html.replace(/<!--html:([\w.-]+)-->/g, (_, name) =>
  readFileSync(join(here, name), "utf8"),
);
html = html.replace("<head>", `<head><base href="${pathToFileURL(root)}/">`);

const tmp = mkdtempSync(join(tmpdir(), "p3-report-"));
const rendered = join(tmp, "report.html");
writeFileSync(rendered, html);

const browser = await chromium.launch();
try {
  const page = await browser.newPage();
  await page.goto(pathToFileURL(rendered).href, { waitUntil: "load" });
  await page.evaluate(() => document.fonts.ready);
  const missingRefs = await page.evaluate(() => {
    const numbers = {};
    document.querySelectorAll("figure[id]").forEach((figure, i) => {
      numbers[figure.id] = i + 1;
      const caption = figure.querySelector("figcaption");
      if (caption) caption.innerHTML = `Figure ${i + 1}. ${caption.innerHTML}`;
    });
    const missing = [];
    document.querySelectorAll("a.fig").forEach((ref) => {
      const id = ref.getAttribute("href").slice(1);
      if (!numbers[id]) missing.push(id);
      ref.textContent = `Figure ${numbers[id] ?? "??"}`;
    });
    return missing;
  });
  if (missingRefs.length) console.warn("unknown figure refs:", missingRefs);
  const broken = await page.evaluate(() =>
    [...document.images]
      .filter((i) => !i.complete || i.naturalWidth === 0)
      .map((i) => i.getAttribute("src")),
  );
  if (broken.length) console.warn("missing images:", broken);
  await page.pdf({
    path: out,
    format: "Letter",
    printBackground: true,
    preferCSSPageSize: true,
    outline: true,
    tagged: true,
  });
} finally {
  await browser.close();
  rmSync(tmp, { recursive: true, force: true });
}
console.log("wrote", out);
