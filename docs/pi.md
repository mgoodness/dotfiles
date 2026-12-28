# pi (`pi-coding-agent`) in this repo

Reference for editing anything under `dot_pi/`, `.chezmoidata/pi-packages.toml`, the pi-related keys in the fnox/mise templates, or the homegrown skills. Installed via Homebrew (`brew "pi-coding-agent"`).

## Settings seed

`dot_pi/agent/modify_settings.json` → `~/.pi/agent/settings.json` is a `chezmoi:modify-template`. It **merges** into pi's existing file, so runtime state pi writes itself survives `chezmoi apply`. Its header comment is the source of truth for the seed rules (profile-scoped model, `enabledModels`, `theme`, `defaultTools`, packages); read it before editing. Gotchas it does not spell out:

- The marker file must _not_ carry the `.tmpl` suffix, which would suppress the modify handling.
- Seeds fill in only when absent, so an already-seeded machine keeps whatever model it last saved. A profile whose seed differs needs one manual change per machine.
- Bump the mlb model pins (settings seed, `enabledModels`, per-agent `model:` lines) together when a newer model lands: the Copilot catalog has no aliases and `findInitialModel` matches the saved default by exact id.

## Tree-wide model override

`dot_pi/agent/extensions/directory-default-model.ts` reads `PI_DEFAULT_PROVIDER`, `PI_DEFAULT_MODEL` and optionally `PI_DEFAULT_THINKING` (its header comment has the rules). mise supplies them per directory, so the extension needs no directory logic. `Code/github.com/mise.toml` sets `radius`/`deepseek-v4.1-flash`/`high`: an mlb machine starts on Radius in the personal tree while Copilot stays the default elsewhere.

`PI_MODEL_REMAP` (`glob=provider/id,…`, first match wins) redirects a model that a non-interactive `-p` run asked for. The subagent extension starts every child as `pi -p --model <agent pin>`, and on mlb the pin is a Copilot model that beats the session's model, so without a remap subagents dispatched from the personal tree bill to MLB. `Code/github.com/mise.toml` maps Opus pins to `radius/kimi-k3.1-pro` and everything else to `radius/deepseek-v4.1-flash`. Children keep their pinned thinking level (pi clamps it to what the target supports). Interactive runs are never remapped, and a child inherits its parent's env, so a worktree dispatched from a personal-tree session is covered whatever its path.

The env route is the one that spans a whole tree. Pi reads project `.pi/settings.json` from the working directory only, never a parent, and a fish `pi` wrapper reaches only fish.

## Packages

Packages are declared once in `.chezmoidata/pi-packages.toml` and unioned into `packages` by `modify_settings.json`. Declaring one only makes pi load it once it is fetched, so `run_onchange_after_13-reconcile-pi-packages.sh.tmpl` runs `pi install` for each declared package on every apply where that data file changes. Current set: `@upstash/context7-pi` (the `context7-docs` skill), `pi-exa` (web search/fetch, deep research), `@narumitw/pi-usage` (footer quota status), `@narumitw/pi-starship` (the footer that renders it).

- `dot_pi/agent/private_pi-starship.toml` → `~/.pi/agent/pi-starship.toml` is that footer's one config file, a plain managed copy (`0600`). `/starship` edits are replaced on the next apply, so change it in the repo. The package's `pi-starship/profiles/` and `history/` are runtime state and stay unmanaged.
- **Removing a package takes a second edit.** Move its id from `[[piPackages]]` to `[[retiredPiPackages]]`; that script uninstalls it everywhere. Deleting the entry alone leaves `settings.json` naming it, because the modify template only unions ids in and never prunes. Retired today: `@gotgenes/pi-anthropic-auth`, `@amaster.ai/pi-image-gen`, `pi-usage-live`.
- `run_once_after_18-prune-pi-anthropic-oauth.sh` deletes the Claude OAuth credential that first extension existed to make workable, only where that `auth.json` entry is OAuth rather than an API key and `settings.json` does not default to provider `anthropic` (pruning there would change which model pi starts with).

## Provider keys

Radius, the personal default, authenticates with `/login radius` (stored in `auth.json`), so it has no key in fnox. Run it once per machine; the seeds only name the provider.

Nothing is a default provider on an mlb box, so no provider key needs a global scope. `GEMINI_API_KEY`, `OPENCODE_API_KEY` and `OPENROUTER_API_KEY` follow one split:

- the personal branch of `dot_config/fnox/config.toml.tmpl` for personal machines;
- a copy in `Code/github.com/fnox.toml.tmpl`, so on an mlb box the personal-billed key is exported only inside the personal-repos tree, never in an `emu.github.com` or `github.mlbam.net` tree.

That tree file also overrides `EXA_API_KEY` and `CONTEXT7_API_KEY` with the personal-vault values, so pi's web search and docs lookups in personal repos bill to you rather than MLB.

## MCP servers

`dot_pi/agent/modify_mcp.json` → `~/.pi/agent/mcp.json` merges the same way: it sets `mcpServers.home-assistant` (`.personal` only) and `mcpServers.akuity` (`.mlb` only; endpoint, auth and exposure are in the template's header comment) and preserves every other server and top-level key, so entries added with `pi mcp add` survive an apply. Edit a server in the template, as with `theme`; each entry is profile-gated inside it, so `.chezmoiignore` does not list the file.

The Home Assistant entry:

- points at the Home Assistant Cloud host, not the `home.opsgoodness.net` custom domain. HA advertises an OAuth `issuer` only for hosts matching its own configured external URL; the custom domain returns relative endpoints and no `issuer`, which a conforming client rejects as `Invalid authorization server issuer`. The cloud host also works away from the LAN, needing no Local Network grant for Rex.
- carries `oauth.clientRegistration: "cimd"`, since HA advertises `client_id_metadata_document_supported` and no RFC 7591 dynamic registration.
- sets `exposure: "direct"` for HA's 22 tools.

## Themes and unmanaged files

Managed: `dot_pi/agent/themes/` — `catppuccin-frappe` (dark) and `catppuccin-latte` (light), auto-selected by the `"<light>/<dark>"` `theme` setting on terminal appearance.

Unmanaged: `auth.json` (secrets, apart from the one-time OAuth prune), `mcp-auth.json` (MCP OAuth tokens, one set per machine, seeded by `pi mcp login home-assistant`), `models-store.json` (generated cache), `sessions/`, and extension files other tools install themselves (`worktrunk.ts`).

## Homegrown skills

`argocd-akuity`, `cleanup-branch`, `fan-out`, `github-app-token`, `go-ci`, `jira`, `release-please`, `repo-hardening`, `split-commits` live at `dot_agents/skills/<name>/SKILL.md` (→ `~/.agents/skills/<name>/`, one of pi's global skill-discovery locations, so no `settings.json` entry is needed). Keeping them here means edits land as ordinary chezmoi commits, and `up skills`' blanket `skills update -g -y` cannot overwrite a local tweak with the upstream version.

`argocd-akuity` and `jira` are mlb-only: `.chezmoiignore` ignores them when `not .mlb` (the `Brewfile.mlb` pattern). Ignoring a path is permanent for already-deployed copies, since `.chezmoiremove` cannot remove an ignored target.

## Subagents

Delegation runs through pi's bundled `subagent` example extension. `dot_pi/agent/extensions/subagent/{symlink_index.ts,symlink_agents.ts}` symlink into the extension shipped inside the `pi-coding-agent` Homebrew formula (`$(brew --prefix pi-coding-agent)/libexec/.../examples/extensions/subagent/`), so a `brew upgrade` picks up improvements.

`dot_pi/agent/agents/*.md.tmpl` are real, owned templates (rendered to `~/.pi/agent/agents/*.md`):

- `code-review-spec`, `code-review-standards`: the two axes of the `code-review` skill's parallel dispatch.
- `research`: the `research` skill's background investigation.
- `implement-spec-implementer`, `implement-spec-merger`: one ticket per worktree, then merging each finished branch, for an `/implement-spec` run.
- `survey`: broad, source-labelled web surveys usable in any plain directory, so it carries no `write` tool.

The upstream sample agents (`scout`, `planner`, `reviewer`, `worker`) and its bundled workflow prompts (`/implement`, `/scout-and-plan`, `/implement-and-review`) were dropped on purpose; add new `agents/*.md` as real needs come up.

No `settings.json` entry is needed: `~/.pi/agent/extensions/*/index.ts` is auto-discovered, and `~/.pi/agent/agents/*.md` is read by the extension's own `discoverAgents()`. A new agent inherits the dispatching session's model and thinking level, so omit `model:`. On mlb, pin a tier with `{{- if .mlb }}model: github-copilot/<id>:<thinking>{{- end }}`. Current pins: `code-review-spec` opus-5.5:medium; `code-review-standards` and `implement-spec-implementer` sonnet-5.5:medium; `research` haiku-5.5:medium; `implement-spec-merger` and `survey` haiku-5.5:low.

## Session trigger

`dot_pi/agent/extensions/session-trigger.ts` is a real, owned extension (not a symlink). A background process appends a line to `~/.cache/pi-triggers/<REX_SESSION>.txt` to wake that one Rex session's pi, which receives the line as a notification rather than a user instruction. Without `REX_SESSION` it stays inert.
