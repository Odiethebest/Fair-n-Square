// Renders the root README's two Mermaid diagrams to SVG files in ../src/
// (arch.svg and status.svg). Run it again after changing either diagram:
//   node docs/p3-report/tools/mermaid.mjs [path-to-README.md]
// Loads Mermaid 11 from the jsDelivr CDN inside headless Chromium.
import { chromium } from "@playwright/test";
import { readFileSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

const README =
  process.argv[2] ??
  fileURLToPath(new URL("../../../README.md", import.meta.url));
const SRC = fileURLToPath(new URL("../src/", import.meta.url));
const names = { flowchart: "arch.svg", stateDiagram: "status.svg" };

const readme = readFileSync(README, "utf8");
const blocks = [...readme.matchAll(/```mermaid\n([\s\S]*?)```/g)].map(
  (m) => m[1],
);

const browser = await chromium.launch();
try {
  const page = await browser.newPage();
  await page.setContent(`<html><body>
<script src="https://cdn.jsdelivr.net/npm/mermaid@11/dist/mermaid.min.js"></script>
</body></html>`);
  await page.waitForFunction(() => window.mermaid);
  for (const [i, code] of blocks.entries()) {
    const kind = code.trim().split(/\s/)[0].replace(/-v2$/, "");
    const svg = await page.evaluate(
      async ({ code, i }) => {
        window.mermaid.initialize({
          startOnLoad: false,
          theme: "base",
          themeVariables: {
            fontFamily: "Helvetica, Arial, sans-serif",
            fontSize: "14px",
            primaryColor: "#eef3f7",
            primaryBorderColor: "#1b3349",
            primaryTextColor: "#161b21",
            lineColor: "#4a5a68",
            clusterBkg: "#f7fafc",
            clusterBorder: "#9fb0bf",
          },
          flowchart: { htmlLabels: true, curve: "basis" },
        });
        const { svg } = await window.mermaid.render(`d${i}`, code);
        return svg;
      },
      { code, i },
    );
    const file = names[kind] ?? `diagram-${i}.svg`;
    writeFileSync(SRC + file, svg);
    console.log("wrote", file, svg.length);
  }
} finally {
  await browser.close();
}
