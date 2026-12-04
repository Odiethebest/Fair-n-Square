# GitHub MCP setup

Use the [official GitHub MCP server](https://github.com/github/github-mcp-server/blob/main/docs/installation-guides/install-claude.md) over HTTP. Yunhong sets `YUNHONG_GITHUB_MCP_PAT` in the PowerShell process that launches Claude Code. Use read-only access to the public repository for the PR, linked issue, and check data available to that credential. Keep the token out of prompts, screenshots, session exports, and repository files.

## Registration record

Codex executed the following command from the repository root after Yunhong approved the shared configuration change. The command exited with code 0 and reported that it added the HTTP server `github-yunhong` to project configuration and modified `.mcp.json`. A follow-up check verified the literal placeholder and preserved Playwright entry. Run the same command to register the server in a checkout where it is absent:

```powershell
claude mcp add github-yunhong --scope project --transport http https://api.githubcopilot.com/mcp/ -H 'Authorization: Bearer ${YUNHONG_GITHUB_MCP_PAT}'
```

## Reproduce the demonstration

In a private PowerShell window, use masked input to set the token for that process:

```powershell
$hw5PatInput = Read-Host 'GitHub token' -AsSecureString
try {
    $env:YUNHONG_GITHUB_MCP_PAT = [System.Net.NetworkCredential]::new('', $hw5PatInput).Password
} finally {
    $hw5PatInput.Dispose()
    Remove-Variable hw5PatInput
}
claude
```

Launch Claude Code from the same window, approve the `github-yunhong` project server, and check its connection in `/mcp`. In the recorded [connection screenshot](screenshots/01-github-mcp-connected.png), Claude Code reported 47 tools.

Run `/clear-review 69` from the repository root using v2. The read-only configuration uses MCP for the PR, diff, linked issue, and check reads and stops after showing the complete draft and audit. Export before clearing or compacting the session. See the [original demonstration](../sessions/2026-12-03-yunhong-v2-run3-pr69.md), [expanded MCP call](screenshots/v2-run3-pr69-mcp-call.png), and [audit and export screenshot](screenshots/v2-run3-pr69-audit.png). The draft handoff is the endpoint of the demonstrated workflow.

### Separate publication

If Yunhong explicitly approves the exact draft, repository, PR, and full head SHA, the operator may use the separately authenticated GitHub CLI. Recheck the PR state and head immediately before publishing. If either changed, stop for a fresh review and approval. Put the approved Markdown in a temporary file and run `gh pr comment <pr-number> --repo Odiethebest/Fair-n-Square --body-file <approved-draft-file>` once. Confirm the returned comment URL and exact body using a readback. If the outcome is ambiguous, stop and report it before any further write.

Keep the original Claude export and any separate publication approval or readback as distinct evidence. Record MCP and GitHub CLI operations accurately in the run review.

Publication is outside the HW5 demonstration. Any publication draft is kept separately from the submitted evidence.
