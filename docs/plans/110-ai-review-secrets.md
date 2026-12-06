# Plan: #110, keep secrets out of the AI review's reach

Issue: <https://github.com/Odiethebest/Fair-n-Square/issues/110>. Explore note: [`../explore/110-ai-review-secrets.md`](../explore/110-ai-review-secrets.md). Written in the session, not by plan mode.

1. **Docs:** this plan, the explore note, and the plan index row.
2. **Test first:**
   - Add `.github/tests/ai-review.test.mjs` and add its folder to the `test:hooks` glob.
   - It checks the exact allow list, the deny rules, `--setting-sources user`, the scrub, and that full output stays off.
   - It checks the `post` guard: random fake tokens (never printed) are refused, an ordinary review is not, and the guard runs quietly before `gh pr review`.
   - Check: it fails against `main`'s workflow.
3. **Workflow:**
   - In `ai-review.yml`: `--setting-sources user`, the new allow and deny lists, `CLAUDE_CODE_SUBPROCESS_ENV_SCRUB: "1"` on `review`, the prompt changes, and the token guard in `post`.
   - Check: the test passes, and `npx prettier --check` passes.
4. **Docs:**
   - README: the AI review section and the `test:hooks` row.
   - `docs/claude/security.md`: what the AI review can reach.
   - CLAUDE.md: the `test:hooks` line.
   - `docs/explore/56-ai-review.md`: a pointer to #110 at its decision.
5. **PR:**
   - Open it with "Closes #110".
   - Its own AI review run must log `"settingSources": ["user"]` and the new tool lists, and post a review.
   - If `gh` can't authenticate under the scrub, report it and decide with Ziqi before changing anything.
