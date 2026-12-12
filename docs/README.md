# Docs

Everything in `docs/`, by folder. The project overview and setup are in the [root README](../README.md); the rules Claude Code follows are in [CLAUDE.md](../CLAUDE.md).

## Product and process

| Path                                               | What it holds                                                                                                                                                            |
| -------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| [`prd.md`](prd.md)                                 | Product requirements: the problem, target users, and the eight user stories                                                                                              |
| [`claude/`](claude/)                               | Sections of CLAUDE.md that it imports with `@docs/claude/...`: domain rules, coding conventions, testing strategy, security, do / don't                                  |
| [`claude/clear-review.md`](claude/clear-review.md) | The C.L.E.A.R. review: the course definition, then how this repo applies it                                                                                              |
| [`sprints/`](sprints/)                             | One folder per sprint: planning and retrospective                                                                                                                        |
| [`explore/`](explore/)                             | Explore notes, one per issue, named `<issue>-<slug>.md`                                                                                                                  |
| [`plans/`](plans/)                                 | Plans saved by Claude Code's plan mode. Their names are random, so [`plans/README.md`](plans/README.md) maps each one to its issue                                       |
| [`sessions/`](sessions/)                           | Exported Claude Code sessions from Project 3 work, named `<date>-<person>-<slug>.md`                                                                                     |
| [`blog/`](blog/)                                   | The Project 3 blog post draft, [`blog/post.md`](blog/post.md), before it is published on dev.to or Medium (#65)                                                          |
| [`reflections/`](reflections/)                     | Project 3 personal reflections, one per person, named `<name>.md` (#65)                                                                                                  |
| [`p3-evidence/`](p3-evidence/)                     | Project 3 evidence checked on 12/5: 375 px browser checks with screenshots, gitleaks hook test, RED → GREEN re-run, and the scripts used (#112)                          |
| [`p3-report/`](p3-report/)                         | The Project 3 report PDF and its source: HTML, CSS, images, fact sheets, and the build. Start at [`p3-report/README.md`](p3-report/README.md) (#150)                     |
| [`showcase/`](showcase/)                           | The 480 × 270 thumbnail sent with the Project 3 Showcase form. The form links to it at commit `d74eaaa`, so keep that commit: never rebase or squash it away (#65, #157) |

## Homework

| Path                             | What it holds                                                                                                                                         |
| -------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------- |
| [`hw4/`](hw4/)                   | HW4 (Claude Code workflow and TDD): [`submission.md`](hw4/submission.md), evidence, reflection, both people's notes, screenshots, and session exports |
| [`hw5/`](hw5/)                   | Ziqi's HW5 (the `/fix-issue` skill and Playwright MCP). Start at the grading map, [`hw5/README.md`](hw5/README.md)                                    |
| [`hw5/yunhong/`](hw5/yunhong/)   | Yunhong's HW5 (the `clear-review` skill and GitHub MCP). Start at the grading map, [`hw5/yunhong/README.md`](hw5/yunhong/README.md)                   |
| [`hw5/sessions/`](hw5/sessions/) | HW5 session exports from both people, with the person's name in each file name                                                                        |

## Rules for this folder

- Session exports (`hw4/sessions/`, `hw5/sessions/`, `sessions/`) and plans are evidence. Never edit or reformat them; `.prettierignore` skips them.
- Ziqi's HW5 files keep their paths, because the submitted PDF links to them.
- Each person's HW5 belongs to that person. Don't edit or reuse the other person's files.
- Add any new folder to this index.
