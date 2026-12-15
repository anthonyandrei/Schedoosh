# GitHub Issues

Publish specs, tickets and bugs as issues in `anthonyandrei/Schedoosh`.
Use `gh` with the explicit repository on every operation. Verify the active
account and run `gh repo view --json nameWithOwner` before filing. Stop if
the target differs from `anthonyandrei/Schedoosh`. Never file in the upstream fork.

**PRs as a request surface: no.**

## Common operations

Set `repo=anthonyandrei/Schedoosh` in the shell. Check for an existing issue
before creating one. Use a file or heredoc for multiline descriptions.

- List work with `gh issue list -R "$repo" --state open --json number,title,labels`. Filter with `--label` or `--search`.
- Fetch a ticket with `gh issue view "$n" -R "$repo" --json number,title,body,labels,comments`.
- Publish a completed spec with `gh issue create -R "$repo" --title "$title" --body-file "$file" --label ready-for-agent`. For other issues, choose a label from `triage-labels.md`.
- Update labels with `gh issue edit "$n" -R "$repo" --add-label "$new" --remove-label "$old"`.
- Explain a resolution with `gh issue comment "$n" -R "$repo" --body "$reason"` before running `gh issue close "$n" -R "$repo"`.

## Relationships

Use native GitHub sub-issues for child tickets and native dependencies for
blockers. With gh 2.94 or newer, use `--parent "$parent"` on creation and
`gh issue edit "$child" -R "$repo" --add-blocked-by "$blocker"` for dependencies.
For older clients, use the GitHub API with the related issue's numeric database ID.
If the tracker lacks these features, use `Part of #123` or `Blocked by: #123` in the body.

Check open blockers with
`gh api "repos/$repo/issues/$n" --jq .issue_dependencies_summary.blocked_by`.
Start a blocked ticket only after every blocker closes.
