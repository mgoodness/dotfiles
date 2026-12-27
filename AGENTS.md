# AGENTS.md

Guidance for coding agents working in this repo.

## What this repo is

[chezmoi](https://www.chezmoi.io/) dotfiles repo. `dot_` prefix → dotfiles in `$HOME` (e.g., `dot_config/fish/config.fish` → `~/.config/fish/config.fish`). `symlink_` prefix → symlinks. `.chezmoiscripts/` run after `chezmoi apply`.

## Chezmoi workflow

```sh
chezmoi apply              # apply dotfiles to ~
chezmoi diff               # preview what would change
chezmoi edit ~/.config/fish/config.fish   # edit source for a target file
chezmoi add ~/.config/foo  # bring an existing file under chezmoi management
chezmoi update             # pull latest + apply
```

External resources (`.chezmoiexternal.toml`) fetched from remote archives on 168-hour refresh cycle. Force refresh: `chezmoi update --force`.

## Post-apply scripts

Scripts in `.chezmoiscripts/` run in alphanumeric order after `chezmoi apply`. `run_once_*` run once per machine; `run_onchange_*` re-run when a watched file changes; `run_after_*` run on every apply. Guard with condition checks for idempotency.

| Script                                                | Does                                                                       |
| ----------------------------------------------------- | -------------------------------------------------------------------------- |
| `run_once_after_10-homebrew.sh`                       | Installs Homebrew if absent, then `brew bundle install`                    |
| `run_onchange_after_11-build-bat-cache.sh.tmpl`       | Rebuilds bat theme cache after theme changes                               |
| `run_onchange_after_12-install-gh-extensions.sh.tmpl` | Installs `gh` extensions (e.g. `gh-poi`)                                   |
| `run_onchange_after_13-reconcile-pi-packages.sh.tmpl` | Uninstalls retired, then installs declared, pi packages                    |
| `run_once_after_14-remove-claude.sh`                  | One-time removal of Claude, its Claude Code data and ClaudeBar             |
| `run_once_after_15-bootstrap-mattpocock-skills.sh`    | One-time install of mattpocock/skills' engineering + productivity skills   |
| `run_onchange_after_15-install-agent-skills.sh.tmpl`  | Installs agent skills via `skills` (vercel-labs/skills)                    |
| `run_once_after_16-remove-tailscale-lazygit.sh.tmpl`  | One-time removal of lazygit, and of Tailscale off mlb (app, receipt, VPN)  |
| `run_once_after_18-prune-pi-anthropic-oauth.sh`       | One-time removal of the retired Anthropic OAuth credential                 |
| `run_onchange_after_19-defaults.sh.tmpl`              | Writes the `defaults` settings declared in `.chezmoidata/defaults.toml`    |
| `run_onchange_after_20-macos.sh.tmpl`                 | Dock layout, Touch ID sudo (the non-`defaults` macOS setup)                |
| `run_after_21-remote-login.sh.tmpl`                   | Enables Remote Login on the Mac mini only (hostname-gated)                 |
| `run_after_22-authorized-keys.sh.tmpl`                | Authorizes the MacBook Pro's SSH key on the Mac mini only (hostname-gated) |
| `run_after_30-fish.sh`                                | Adds fish to `/etc/shells` and sets it as login shell                      |
| `run_after_31-worktrunk-setup.sh`                     | Worktrunk: fish shell integration + Pi extension                           |

## Declared `defaults` settings

macOS and app preferences (Dock, Finder, Rex, …) are data in `.chezmoidata/defaults.toml`, written by `run_onchange_after_19-defaults.sh.tmpl`. One `[defaults."<domain>"]` table per domain, one `key = value` per setting; the TOML type picks the `defaults` flag. `up defaults` (`dot_config/fish/functions/__up_defaults.fish`) reports live settings that have drifted from the declared ones (and prints nothing when they match), and for domains under `[defaultsDiscover]` (Rex) also surfaces undeclared keys with a paste-ready entry. `[defaultsMlb."<domain>"]` overrides a value on `.mlb` machines (Rex's tailnet server is off there). Change a value by editing the TOML, not the script. Settings that aren't `defaults` values stay in `run_onchange_after_20-macos.sh.tmpl`.

## Git hooks (prek)

Commits run [prek](https://prek.j178.dev) through two Git config hooks in `dot_config/git/config`: `hook "prek global"` runs the generic checks from `~/.config/prek/global-hooks.toml` (pinned with `--config`), and `hook "prek repo"` runs the repo's `prek.toml` via discovery (`PREK_ALLOW_NO_CONFIG=1`, so repos without one stay silent). These are global config hooks, not repo-local shims, so both fire for every commit in every repo.

## Architecture

### Git workspace (`Code/`)

Repos organized by git host under `~/Code/`:

- `github.com/` — personal repos
- `emu.github.com/` — MLB GitHub Enterprise (corporate)
- `github.mlbam.net/` — additional corporate host

Each directory has `.gitconfig` overriding identity and signing key. Global git config at `dot_config/git/config` uses `includeIf "gitdir/i:~/Code/{host}/"` to load automatically.

`gh repo clone` (via custom `gh.fish` function) places repos at `~/Code/{host}/{user}/{repo}` (run `mise install` yourself for clone env setup).

### worktrunk

Parallel git-worktree development via [worktrunk](https://worktrunk.dev) (`wt`, worktree lifecycle), run inside [Rex](https://www.superlogical.com/rex/docs), the terminal multiplexer.

> Rex is installed by hand (no Homebrew cask) and pinned in the mlb Dock; `rex skill setup` for pi is kept current by `run_after_23-rex-skill.sh`, and its app settings are declared in `.chezmoidata/defaults.toml`. It doesn't read the Ghostty config (`dot_config/ghostty/`), which stays for standalone Ghostty.

**Rex layout** (terms in `GLOSSARY.md`, decisions in ADR-0008): `fan-out` opens a tab per worktree and `cleanup-branch` closes it. Agents are told to leave session labels alone by the "Rex sessions" rule in `dot_pi/agent/AGENTS.md`, backed by `rex.agents.names-sessions = false`.

- **Worktrees**: worktrunk owns create/teardown. The sibling path `repo.branch` keeps each worktree under `~/Code/{host}/`, so per-host identity and signing still apply (ADR-0002). User config: `dot_config/worktrunk/config.toml`.
- **Hooks** (fire on `wt switch --create`): `pre-start` preps env (mise → direnv fallback). There's no `post-start` hook anymore — it used to open a herdr workspace at the new worktree; herdr is gone (ADR-0006), so `wt switch --create` alone opens no UI; the `fan-out` skill opens the Rex tab.
- **Shell integration**: installed by `run_after_31-worktrunk-setup.sh` (`functions/wt.fish`, unmanaged by chezmoi). The same script keeps the Pi activity extension (`~/.pi/agent/extensions/worktrunk.ts`) current; `up.fish`'s `__up_wt` does the same between applies.

Design rationale lives in `GLOSSARY.md` (glossary) and `docs/adr/` (ADRs 0001, 0002, 0004, 0006, 0008).

### Homebrew

On mlb machines the corporate MDM (Kandji/Iru) installs some apps as root-owned pkgs: the receipt is named `<App>-<version>-component.pkg`, and the bundle in `/Applications` is a real `root:admin` directory rather than Homebrew's symlink into `Caskroom/`. Declaring such an app in a Brewfile leaves two disagreeing copies, so `brew list --cask` reports the stale staged version and `brew upgrade --cask <name>` aborts with `It seems there is already an App at '…/Caskroom/<name>/<old version>/<App>.app'` — the uninstall step tries to move the old app back into `Caskroom/` before the new one lands and finds the staged copy already there. Slack, Rectangle and Discord are the current cases: Slack is MDM-provided and stays out of `Brewfile.mlb` entirely, while Rectangle and Discord live in `Brewfile.personal` so personal machines still get them from brew. Check before adding an app: `pkgutil --pkgs` for the `<App>-<version>-component.pkg` receipt and `stat -f %Su /Applications/<App>.app` for a `root` owner. Plain `brew upgrade` and `brew bundle` already skip `auto_updates` casks, so the conflict only surfaces on an explicit or `--greedy` upgrade.

### Fish shell

- `dot_config/fish/config.fish` — environment variables, tool initialization
- `dot_config/fish/conf.d/abbr.fish` — abbreviations for chezmoi, k8s, git, terraform, docker
- `dot_config/fish/fish_plugins` — Fisher plugin list (source of truth; run `fisher update` to sync)
- `dot_config/fish/functions/` — custom functions (`gh`, `gconfig`, `new-gke`, `k8s-context`, etc.)

On shell startup, `up --auto` checks for daily updates.

### Themes

Catppuccin used across bat, eza, ghostty, and Helix, fetched via `.chezmoiexternal.toml`, not committed. Rex (its own light/dark themes, set in `defaults.toml`) and Helix switch light/dark automatically on system appearance; the Ghostty theme files serve standalone Ghostty only.

### pi (`pi-coding-agent`)

Read `docs/pi.md` before touching `dot_pi/`, `.chezmoidata/pi-packages.toml`, a pi package, the model seed or tree-wide model override, an MCP server, a pi provider key in the fnox/mise templates, a subagent, or a homegrown skill under `dot_agents/skills/`.

### Secrets / signing

All SSH signing through 1Password (`op-ssh-sign`). SSH agent socket: `~/Library/Group Containers/2BUA8C4S2C.com.1password/t/agent.sock`. Corporate repos on `emu.github.com` use separate signing key in `Code/emu.github.com/dot_gitconfig`.

## Commit conventions

Follows [Conventional Commits](https://www.conventionalcommits.org/). Template at `dot_config/git/commit`. Scopes: `fish`, `git`, `homebrew`, `macos`, `ghostty`, `helix`, `skills`, `mise`, `pi`.

## Agent skills

### Issue tracker

Issues live as GitHub issues on `mgoodness/dotfiles` (via the `gh` CLI). See `docs/agents/issue-tracker.md`.

### Triage labels

Canonical five-role vocabulary, label strings unchanged. See `docs/agents/triage-labels.md`.

### Domain docs

Single-context: `GLOSSARY.md` + `docs/adr/` at the repo root. See `docs/agents/domain.md`.
