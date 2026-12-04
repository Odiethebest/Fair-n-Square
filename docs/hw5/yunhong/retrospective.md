# HW5 Retrospective: Custom Skill and MCP Integration

## 1. How the Custom Skill Changed My Workflow

For our P3 project, Fair-n-Square, I developed a custom Claude Code skill called `/clear-review` to make pull request reviews more structured, consistent, and evidence-based. Instead of writing a new prompt every time I needed to review a PR, I could define the review process, constraints, and expected output in a reusable skill.

I tested the skill on three real pull requests: PR #68 and PR #71 using v1, and PR #69 using v2. Each task involved different changes, including database migrations, PostgreSQL integration testing, and project documentation.

One important lesson from the first two runs was that a well-written review is not necessarily a well-supported review. For example, a PR author might report that all tests passed, but this does not mean the reviewer has independently verified those results. Since our repository did not yet have CI checks available for these PRs, the skill needed to distinguish between author-reported results, directly observed evidence, and unverified claims.

I also found that the review structure in v1 did not fully match the project's official C.L.E.A.R. framework. Based on these observations, v2 adopted the project's code-review categories from Guerra's Fall 2026 Week 11 lecture: Context, Logic, Evidence, Architecture, and Risk. It also introduced more explicit acceptance criteria tracing, evidence coverage checks, and a separate audit summary.

The third run demonstrated a more transparent review process. It was easier to understand what Claude had inspected, what evidence supported its conclusions, and what remained unverified. However, because the three runs involved different PRs, I cannot conclude that v2 is universally more accurate based on these experiments alone.

## 2. What MCP Integration Enabled

I integrated the official GitHub MCP server into Claude Code using a personal access token with read-only access to public repositories.

Previously, reviewing a pull request with an AI assistant required manually providing repository information, copying diffs, or using separate GitHub CLI commands. With MCP, Claude Code could directly retrieve PR metadata, changed files, commits, linked issues, comments, and check statuses within the same workflow.

This was particularly useful when reviewing PR #71, which contained 18 changed files and six commits. The response containing the file changes was too large to display directly, so Claude read the MCP response saved locally by the tool environment. This experience helped me understand that tool integration also introduces practical challenges, such as large responses, incomplete evidence, and context management.

Another important consideration was security. I intentionally kept the GitHub token read-only and designed the skill to stop after generating a review draft. My first run was accidentally performed in auto permission mode, while the following two runs used manual mode. This made me more aware of the difference between tool permissions and application-level access restrictions.

MCP reduced the amount of manual information collection, but it did not eliminate the need for human judgment. I believe its greatest value is providing AI agents with direct access to relevant evidence while maintaining clear operational boundaries.

## 3. What I Would Build Next

My next step would be to introduce hooks that automatically check whether a review includes sufficient evidence, identifies unverified claims, and follows the project's C.L.E.A.R. framework.

I would also like to develop an independent review sub-agent that separates implementation from code review. This could reduce the risk of an agent accepting its own implementation assumptions without sufficient verification.

Another improvement would be to create a small evaluation dataset containing PRs with known issues, allowing different skill versions to be tested against the same tasks. This would make future improvements more measurable and reproducible.

Finally, I would consider adding a human-approved comment publication workflow without giving the review skill unrestricted write access.

Overall, this assignment changed how I think about AI-assisted software development. A useful AI workflow is not simply about generating results faster. It also requires reusable instructions, reliable evidence, appropriate permissions, and clear boundaries between automation and human responsibility.
