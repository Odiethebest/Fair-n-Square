# Project 3 report

The Project 3 report, [`CS_6983_P3_Ziqi_Yang_Yunhong_Huang.pdf`](CS_6983_P3_Ziqi_Yang_Yunhong_Huang.pdf) (32 pages, US Letter), and everything it is built from (#150). It follows the format of our Project 2 report: HTML and CSS printed to PDF by headless Chromium.

- **Snapshot:** most numbers are as of 2026-12-09, 14:30–15:00 PST, with `main` at `507bcad` and #146–#148 still open. After Yunhong's second review, the standups, PR reviews (sections 3.7 and 6.5), contribution balance, Stryker score, deliverables' status and the artifact account in 5.5 were recounted on 2026-12-10 on the final `main`, `df84f3c`; the note below the rubric map in section 1 lists them, and `data/facts-pair-process.md` ends with the recount. The Showcase form's status is as of 2026-12-12, when it was submitted. No red **TBD** labels are left: the Showcase form was the last (see [Open items](#open-items-at-the-snapshot)).
- **How it was made:** Claude Code (Claude Opus 5.5) wrote the report in Ziqi's session, at Ziqi's request. It worked from the fact sheets in `data/`, which it collected read-only from git and GitHub. The reflections in Appendix B are the authors' own words.

## Rebuild

Once per clone, run `npm ci` and `npx playwright install chromium` (the E2E tests need both too). Then:

```sh
node docs/p3-report/src/build.mjs
```

It writes the PDF in this folder (pass a path to write it elsewhere) and warns about unknown figure references or missing images. Commit the PDF with the source change, so the two match.

## What's where

| Path                             | What it holds                                                                                                                                                                                                                                                                                                                    |
| -------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `src/report.html`                | All the text. The sections follow the rubric: 1 Overview (with the rubric map), 2 Application, 3 Claude Code, 4 Testing and TDD, 5 CI/CD, 6 Pair process, 7 Documentation and demo, 8 Bonus, 9 Limitations, Appendix A (RED → GREEN pairs), Appendix B (reflections)                                                             |
| `src/report.css`                 | Print styles: page size, header and footer, tables, figure layouts (`half`, `narrow`, `pair`, `phones`, `figrow`), and the `pill` and `tbd` labels                                                                                                                                                                               |
| `src/build.mjs`                  | The build                                                                                                                                                                                                                                                                                                                        |
| `src/arch.svg`, `src/status.svg` | The root README's two Mermaid diagrams, rendered by `tools/mermaid.mjs`. Run it again after changing either diagram                                                                                                                                                                                                              |
| `src/reflections.html`           | Appendix B, generated from `docs/reflections/yunhong.md` and `ziqi.md`. Don't edit it: change the reflection and rebuild. Until #147 merges, `ziqi.md` isn't on `main`, so the build keeps this copy                                                                                                                             |
| `img/crop/`                      | App screenshots, cropped: the organizer pages and the 375 px judge and team pages from the browser checks in [`docs/p3-evidence/`](../p3-evidence/) (Dec 5–7), and the organizer's results page, captured locally from the seeded demo event on Dec 9. Three uncropped ones come straight from `docs/p3-evidence/browser-check/` |
| `img/github/`                    | GitHub pages captured logged out on Dec 9 with `tools/shot.mjs`. `tools/captured.jsonl` logs the URL and time of every capture, including uncropped originals and captures the report doesn't use, which aren't committed. The `*-crop.png` and `*-top.png` files are crops                                                      |
| `data/facts-*.md`                | The fact sheets behind sections 3–6. Each fact gives its command or source                                                                                                                                                                                                                                                       |
| `tools/md2html.mjs`              | The Markdown → HTML converter for Appendix B. It keeps the text word for word                                                                                                                                                                                                                                                    |

## Editing

- Figures are numbered when the PDF is built. Give a figure an `id`, and refer to it with `<a class="fig" href="#id"></a>`, which becomes "Figure N".
- Mark an open item with `<span class="tbd">TBD</span>`. When it's done, replace the label with the fact and its source, and update section 9 and the rubric map in section 1 if they mention it.
- If you update a number past the snapshot, update the snapshot note in section 1 too, so the report says which numbers are newer.
- Keep this folder safe to publish, like `docs/hw5/hw5-fair-n-square.pdf` (#33): no secrets, email addresses, Clerk instance host, or avatars, in text or screenshots. The course's assignment text isn't copied here.

## Open items at the snapshot

Nothing is still open. Done after the snapshot:

- The Showcase form: Ziqi submitted it on Dec 12 (#65), with the video's slides on Google Slides (report sections 1, 7 and 9). #156 records it in the report, and #157 adds the form's thumbnail to [`docs/showcase/`](../showcase/) at the commit the form links to. Like the four PRs below, both merged without a partner approval: the approval requirement was removed for each merge and then restored (report section 5.3)
- The README's links to the blog post, the video and this report, at the top (#154, #155, #64). #155 also fixes the one CodeQL alert, in a test helper (section 5.4). #151, #153, #154 and #155 merged on Dec 10 without a partner approval: the approval requirement was removed for those merges and then restored (report section 5.3)
- The demo video: on YouTube (<https://www.youtube.com/watch?v=eIhgoV8AgU4>, 9 min 35 s), linked in the title block, section 1, section 7 and section 9
- The blog post: published on DEV on Dec 10 under @odiethebest, and the report links it (title block, section 1, section 7, section 9). The source is `docs/blog/post.md`; the pre-publication fixes are in #154
- Yunhong's Sprint 2 standups in #126: Dec 8 and Dec 9 (section 6.4)
- Yunhong's approval of #146–#149 (Dec 9, 18:55 PST), their merges, and the contribution numbers in section 6.6, recounted at `df84f3c`
- The `playwright-report` artifacts: #152 stopped the upload on Dec 9, and none is left (section 5.5)
