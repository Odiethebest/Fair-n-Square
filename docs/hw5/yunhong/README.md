# Yunhong's HW5

Project work is tracked in [issue #52](https://github.com/Odiethebest/Fair-n-Square/issues/52). The grading checklist below follows the original assignment rubric as checked by Yunhong.

| Rubric                                          | Evidence                                                                                                                                                                                                                                                                                                                         | Status             |
| ----------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------ |
| Reusable skill and iteration (25 points)        | [Current v2 skill](../../../.claude/skills/clear-review/SKILL.md), [v1 used in both experiments](../../../.claude/skills/clear-review/history/SKILL.v1-read-only.md), [iteration changelog](../../../.claude/skills/clear-review/CHANGELOG.md), and three real tasks below                                                       | Evidence complete. |
| MCP integration and demonstration (17.5 points) | [Registration and reproducible setup](mcp-setup.md), [project configuration from PR #72](https://github.com/Odiethebest/Fair-n-Square/blob/d9a296b806f327f370ddfdb610e4a80282c726de/.mcp.json), [connection screenshot](screenshots/01-github-mcp-connected.png), and the [complete read-only workflow in Run 3](run3-review.md) | Evidence complete. |
| Personal retrospective (7.5 points)             | [Yunhong's personal retrospective](retrospective.md)                                                                                                                                                                                                                                                                             | Complete.          |

## CLEAR prompt design and C.L.E.A.R. code review

[Leo S. Lo's 2023 CLEAR framework](https://leoslo.com/clear/) describes prompt design through **Concise, Logical, Explicit, Adaptive, and Reflective**. The two v1 experiments used those five labels as PR review headings.

[John Guerra's Fall 2026 Week 11 lecture](https://johnguerra.co/lectures/aiCoding_fall2026/11_Claude_Code_Extensibility/) presents **Context, Logic, Evidence, Architecture, and Risk** for reviewing AI-generated code. [PR #69](https://github.com/Odiethebest/Fair-n-Square/pull/69) documented how Fair-n-Square applies those criteria. The v2 experiment used that project review checklist.

## Formal runs

| Run                             | Real task                                                      | Original export                                             | Independent review                                      |
| ------------------------------- | -------------------------------------------------------------- | ----------------------------------------------------------- | ------------------------------------------------------- |
| 1, v1 with read-only adaptation | [PR #68](https://github.com/Odiethebest/Fair-n-Square/pull/68) | [Run 1 log](../sessions/2026-12-03-yunhong-v1-run1-pr68.md) | [Run 1 review](run1-review.md)                          |
| 2, same v1 adaptation           | [PR #71](https://github.com/Odiethebest/Fair-n-Square/pull/71) | [Run 2 log](../sessions/2026-12-03-yunhong-v1-run2-pr71.md) | [Run 2 review](run2-review.md)                          |
| 3, v2 with read-only MCP        | [PR #69](https://github.com/Odiethebest/Fair-n-Square/pull/69) | [Run 3 log](../sessions/2026-12-03-yunhong-v2-run3-pr69.md) | [Run 3 review and three-run comparison](run3-review.md) |

The original v1 remains available at the local `yunhong-skill-v1` tag (`4fadbdf`). The archive above preserves the exact read-only adaptation used for both v1 runs. The current v2 is the version used in Run 3. The changelog separates the configuration decision from changes prompted by experimental evidence.

## Submission checklist

- [x] Include the skill metadata, instructions, constraints, original and adapted v1 references, v2, and changelog.
- [x] Include all three original session exports, linked screenshots, and independent run reviews. Use Run 3 as the primary MCP demonstration: PR and diff retrieval, linked issue and check reads, traceable review, and a complete draft handoff.
- [x] Include the project MCP config and setup guide, with the literal environment-variable reference in place of credentials.
- [x] Include Yunhong's personal retrospective on how the skill changed her workflow, what MCP enabled, and what she would build next.
- [x] Assemble the submission evidence through this index. Keep relative links resolvable if submitting a bundle.
- [ ] Submit in the format requested by Canvas.

The read-only draft handoff completes the demonstrated workflow. A PR comment, broader credential permissions, manual permission mode, and Git tags are outside the assignment rubric. Issue #52 still lists a v2 tag and a small shared-config PR as project deliverables. Repository publication and versioning actions require separate approval.
