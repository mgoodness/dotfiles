# mlb-systems

Notes for repos under `~/Code/emu.github.com/mlb-systems/`.

## Release automation

`mlb-systems` repos use the org-owned App `mlb-systems-automation`:
`vars.AUTOMATION_APP_CLIENT_ID` and `secrets.AUTOMATION_APP_PRIVATE_KEY`, both
provided by the org. An org owner installs it per repo (org Settings → GitHub
Apps → `mlb-systems-automation` → Configure), so `setup-release-please-app`
does not apply there. Scope each mint with `permission-*`, and keep the App out
of every ruleset's bypass list: its private key is an org secret readable by any
writer's workflow. `mlb-renovate` is the Renovate-only App behind the shared
`mlb-systems/renovate` workflow; use it for nothing else.

## Runners

Set `runs-on: mlb-systems-ghec` on every job (and `runner: mlb-systems-ghec` on
the shared Renovate workflow); declare the label under
`self-hosted-runner.labels` in `.github/actionlint.yaml` so actionlint accepts
it.

## Repo-hardening audit criteria

When running `repo-hardening` over repos in the org carrying the `renovate` topic, also check:

- **CODEOWNERS.** `.github/CODEOWNERS` holds `* @mlb-systems/mlb-gh-emu-systems-core`, so `core`
  is notified on every change. A repo with path-specific owners keeps them and passes when
  `core` owns the catch-all or the owners are deliberate. `cluster-services-config` is the known
  deliberate case: it assigns only `/.github/` to `core` and the rest to other teams.
- **`CI` check and pins.** Each repo has a workflow with a job named `CI` that runs
  `mlb-systems/shared-actions` (`lint-workflows`, plus `lint-yaml` where the repo has YAML to
  lint, and `ci-gate` when `CI` gates other jobs). Use a shared action where one fits; add a
  repo-specific job only where none does. Every `uses:` is pinned to a commit SHA with a
  `# vX.Y.Z` comment, and `zizmor --no-online-audits .github` reports no findings. Only then
  turn on `sha_pinning_required`, set the `default-branch-protection` property, or require `CI`
  in a ruleset. `github-migration-tools` is the known exception: the repo is nearly retired, so it
  keeps no `CI` job, unpinned artifact actions, and no org ruleset rather than fixing its ~200
  `zizmor` findings.
- **Self-merge.** A workflow that opens a PR as the `mlb-systems-automation` App (deploy, release,
  image bump) ends at opening it, and a person approves and merges, as in `gar-proxy` and
  `cluster-services-config`: the org ruleset requires an approval and `CI`, and the App is not a
  bypass actor. Before setting a repo's `default-branch-protection` property, search its workflows
  for `pulls.merge` and `gh pr merge`; done when no match remains.
- **Lint versions.** A tool run outside CI (`mise`, `prek`, a local install) matches the release
  that `mlb-systems/shared-actions/lint-workflows/requirements.txt` pins for `actionlint`, `zizmor`
  and `shellcheck`, so a local pass means a CI pass. Done when each tool's version command reports
  the pinned release.
- **Review layer.** A repo with the `core` catch-all in CODEOWNERS carries `code-owners`, so a `core`
  member reviews every merge. Non-core write access is the rare case, granted one of two ways: a
  CODEOWNERS path owned by that team (as `dnscontrol-conf` does for the TDC zones), or `standard` for
  a repo whose merges non-core members may approve, named here with its reason. No repo the command
  below lists is named today. Done when `gh api repos/mlb-systems/<repo>/properties/values` shows
  `code-owners` for every repo the command below lists, except `github-migration-tools`, which
  carries no layer.
- **Bypass grants.** `branch-protection-bypass` (see Temporary self-merge) is a standing exception, so
  list its holders per repo: `gh api repos/mlb-systems/<repo>/collaborators --jq '.[]|select(.role_name=="branch-protection-bypass")|.login'`.
  Done when the user confirms each holder still needs the role.
- **Preset opt-in.** A repo that opts in to `local>mlb-systems/renovate:automerge` does so in `renovate.json`: the shared workflow sets `RENOVATE_EXTENDS`, which replaces a top-level `extends` in `.github/renovate-config.js`. Done when `grep -n '^  extends' */.github/renovate-config.js` prints nothing (an `extends` nested in a `packageRules` entry is fine).
- **Release rule.** A repo with release-please and dependency pins in a file consumers receive (`action.yml`, a reusable workflow, a chart's `values.yaml`) titles those bumps `fix(deps)` with a `matchFileNames` rule, as the `renovate` README's Recipes show. Done when each such file is matched by a rule and CI-only pins are not.

List the repos with `gh repo list mlb-systems --topic renovate --no-archived`.

## Temporary self-merge

`branch-protection-bypass` is an org custom role (`write` plus `bypass_branch_protection`). Both
org rulesets, `protect-default-branch` and its code-owners layer, list it with
`bypass_mode: pull_request`, so a holder merges their own PR with "Merge without waiting for
requirements" and every use leaves an audit entry. Grant it on one repo, to one person, with an end
date, and ask the user to ping you at that date:

    gh api -X PUT repos/mlb-systems/<repo>/collaborators/<user> -f permission=branch-protection-bypass

Revert with `-f permission=write`; done when `gh api repos/mlb-systems/<repo>/collaborators/<user>/permission --jq .role_name`
prints `write`. Repo rulesets such as `main` omit the role, so `evaluate` and `preview` still apply.
