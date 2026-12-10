# Reflection: Ziqi

## 1. Reviewing

In Sprint 1, I was responsible for the data model, the integration test setup, and some of the release workflow. In Sprint 2, I spent more time reviewing Yunhong's PRs. On the team-results E2E PR, I went through the test fixture and worked out the rankings by hand. When we temporarily switched to raw averages, Comet dropped from second to third. Seeing the test fail on that row gave me a concrete reason to trust it. That was the kind of decision I had to get comfortable making as the reviewer.

## 2. Codex at the STOPs

I had Codex answer the STOPs in all three HW5 runs of `/fix-issue`. Claude altered pages before taking screenshots, searched for a C.L.E.A.R. definition I'd intentionally left out, and planned a `curl` command that our permissions denied. I changed v2 to save screenshots of the actual browser state and record the relevant tool output in text. It also had to say when C.L.E.A.R. was undefined. The security-header run gave me a concrete example. Playwright could read the response headers after the shell command was denied. The header values and console messages belonged in the run notes as text. If I ran it again, I'd answer the implementation STOP myself. I want to see the diff and the reason a test failed before I agree to commit the change.

## 3. The token incident

The token incident made me look more closely at the tools I was giving Claude. GitHub withheld the automated review output on PR #108, and we never got the full text back to check what triggered it. I rotated the token. In the follow-up, we confirmed that even `rg --hidden` could read `.git/config`. The reviewer needed the diff and the issue context, so we had the workflow prepare those files in advance. Claude could read them, and the job could check afterward that Read was the only tool available.

## 4. Worktrees and hooks

I used two worktrees for event status transitions and team invites. I expected the separate checkouts to make it easier to work on both. What caught me was that Claude's hooks kept using the directory where the session started. After I moved into a worktree, Prettier missed the files there and the other hooks still looked at the main checkout. Next time, I'd start a new Claude session in each worktree and check that a hook actually runs there before I start changing files.

## 5. Review and branch protection

On December 6, I merged six of my own PRs without Yunhong's review. I wanted to clear the Sprint 1 backlog and thought she already had enough to review. The next day, I put feature reviews and the deadline ahead of setting up branch protection. On PR #142, I reviewed Yunhong's parts and then merged before she'd reviewed mine. We finally enabled branch protection on December 9. If I started over, I'd do that before the first PR and put review time on the sprint schedule for both of us. I can see how easily I let reviews slide when they were the last thing on my list.

---

_AI disclosure: Codex helped me draft this reflection. Claude Code (Claude Opus 5.5) suggested the five topics as questions with pointers to the repository, put the text in this file under section headings it added, formatted commands and file names as code, checked the facts against the repository and GitHub, and wrote this note. The experiences, opinions, and conclusions are mine._
