// Minimal Markdown → HTML for the two reflections in docs/reflections/
// (headings, paragraphs, inline code, bold, italics, rules). The text is
// otherwise kept word for word. build.mjs calls reflectionToHtml for
// Appendix B; run this file directly to print one reflection:
//   node docs/p3-report/tools/md2html.mjs <file.md> "<h3 title>"
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

const esc = (s) =>
  s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

const inline = (s) =>
  s
    .split(/(`[^`]+`)/)
    .map((p) =>
      p.startsWith("`") && p.endsWith("`")
        ? `<code>${esc(p.slice(1, -1))}</code>`
        : esc(p)
            .replace(/\*\*([^*]+)\*\*/g, "<b>$1</b>")
            .replace(/(^|[\s(])_([^_]+)_(?=$|[\s.,;:)])/g, "$1<i>$2</i>"),
    )
    .join("");

export function reflectionToHtml(markdown, title) {
  const out = [`<h3>${esc(title)}</h3>`];
  for (const raw of markdown.trim().split(/\n\s*\n/)) {
    const b = raw.trim().replace(/\n/g, " ");
    if (b.startsWith("# ")) continue; // the file's title; the h3 replaces it
    if (b === "---") continue;
    if (b.startsWith("## ")) {
      out.push(`<h4>${inline(b.slice(3))}</h4>`);
      continue;
    }
    if (/^_.*_$/.test(b)) {
      out.push(`<p class="small"><i>${inline(b.slice(1, -1))}</i></p>`);
      continue;
    }
    out.push(`<p>${inline(b)}</p>`);
  }
  return out.join("\n");
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const [file, title] = process.argv.slice(2);
  console.log(reflectionToHtml(readFileSync(file, "utf8"), title));
}
