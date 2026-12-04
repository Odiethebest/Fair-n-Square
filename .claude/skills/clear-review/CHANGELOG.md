# Changelog

## v2 — validated on PR #69

[Run 3](../../../docs/hw5/yunhong/run3-review.md) confirmed the project headings, per-criterion trace, one-page patch accounting, separate audit, and STOP. The verdict still needed calibration for execution-only evidence and historical process findings. The empty-body fallback and oversized artifact recovery were exercised in v1 and were not re-exercised in this v2 run.

### Project template and branch policy

- **Problem:** The output used the handoff's interim headings and could recommend a workflow that violates project rules.
- **Evidence:** Both v1 drafts used Concise, Logical, Explicit, Adaptive, Reflective. Run 2 proposed rebasing a pushed branch and an author self-review. See the [Run 1 review](../../../docs/hw5/yunhong/run1-review.md) and [Run 2 review](../../../docs/hw5/yunhong/run2-review.md).
- **Change:** Use Context, Logic, Evidence, Architecture, and Risk. Check the project's merge-history and independent-review rules before making process recommendations.
- **Expected Benefit:** Drafts fit the current project template and preserve the intended history and review gates.

### Issue discovery and acceptance evidence

- **Problem:** An empty PR body can hide the issue link, and static evidence can be conflated with execution.
- **Evidence:** Run 1 claimed all criteria were met despite author-only AC4 execution evidence. Run 2 recovered #39 from commits despite an empty PR body, but did not inspect the unchanged authorization source.
- **Change:** Keep the commit-based issue fallback, record its source, flag missing PR metadata, trace each criterion to head-relative code and tests, and label what was observed, reported, or remains unknown. Read relevant unchanged source at a pinned ref when needed.
- **Expected Benefit:** The reviewer can recover legitimate criteria without inventing any and state a verdict supported by the available evidence.

### Large responses and MCP provenance

- **Problem:** Collapsed exports obscure provenance, and oversized patches may be unavailable inline.
- **Evidence:** Both exports collapsed MCP calls. Run 2 used a saved artifact for an oversized response and claimed full patch coverage without a visible coverage inventory.
- **Change:** Page file reads, recover only the MCP-produced artifact if needed, account for missing or truncated patches, and report a sanitized call audit and coverage count outside the exact comment.
- **Expected Benefit:** A later reviewer can identify which refs and files support the draft and what was left unverified.

## v1 configuration adaptation

- **Problem:** Yunhong configured a read-only GitHub PAT. The tagged v1 assumes its MCP connection can also publish comments.
- **Evidence:** Yunhong confirmed the credential scope before the first formal run. This is a configuration decision, with no findings from experimental runs yet.
- **Change:** Keep PR, diff, and issue reads on GitHub MCP. Hand the draft to a separately authorized GitHub CLI workflow for publication. The original `yunhong-skill-v1` tag remains the baseline. Label runs using these instructions as v1 with the read-only configuration adaptation.

## v1

- **Problem:** Issue #52 needs a repeatable independent PR review, with explicit approval before publishing.
- **Evidence:** Issue #52 defines the workflow and `docs/claude/clear-review.md` defines the five review headings. Formal v1 run evidence is pending.
- **Change:** Add a manually invoked review skill with GitHub MCP reads, a head-pinned draft, an explicit approval gate, one comment write, readback, and original session export instructions.
