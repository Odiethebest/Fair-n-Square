# GitHub MCP setup

Use the [official GitHub MCP server](https://github.com/github/github-mcp-server/blob/main/docs/installation-guides/install-claude.md) over HTTP. Yunhong supplies a repository-scoped GitHub token in `YUNHONG_GITHUB_MCP_PAT` in the environment that launches Claude Code. Grant the repository access needed to read PRs, linked issues and checks, and post PR comments. Keep the token out of prompts, screenshots, session exports, and repository files.

After the shared configuration change is approved, run from the repository root in PowerShell:

```powershell
claude mcp add github-yunhong --scope project --transport http https://api.githubcopilot.com/mcp/ -H 'Authorization: Bearer ${YUNHONG_GITHUB_MCP_PAT}'
```

Verify that the `github-yunhong` header in `.mcp.json` contains the literal placeholder and that the existing `playwright` entry is intact. Restart Claude Code in the same environment, approve the project server, and check its connection in `/mcp`. Use manual permission mode. Keep the comment tool subject to per-call approval.

For the demonstration, run `/clear-review <pr-number>` on a real PR. Save the draft and approval in the original conversation. After Yunhong approves the exact draft and target, allow the single comment call and confirm the posted body and URL by reading it back through MCP. Export before clearing or compacting the session. Capture connection and review screenshots with only the evidence needed in view.
