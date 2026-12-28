# Tab environment check

Run once per machine (or after changing the tab launch flags) to confirm a fan-out tab's agent
sees the secrets fnox loads in interactive fish (`JIRA_API_TOKEN`, `GH_TOKEN`):

```sh
rex window new -s "$repo" check -c <worktree-path> --focus=false --keep-open \
  --shell /opt/homebrew/bin/fish --interactive -- \
  sh -c 'test -n "$JIRA_API_TOKEN" && echo SET || echo MISSING'
```

Then `rex capture` that pane. **Done when** it says `SET`; `MISSING` means the tab ran without
`config.fish`, so re-check the `--shell` and `--interactive` flags. Close the `check` tab afterwards.
