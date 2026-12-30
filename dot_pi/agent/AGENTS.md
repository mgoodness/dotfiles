# Global agent notes

## Changing a skill's behaviour

Skills under `~/.agents/skills/` are vendored from upstream (mostly
`mattpocock/skills`); a lockfile records their hashes, so local edits are lost on
update. To change how a skill behaves, in preference order:

1. Extend the repo's `docs/agents/` config — issue tracker, triage labels, domain
   docs, ticket slicing.
2. Add the rule to the repo's `AGENTS.md`.
3. Add it to this file, if it holds in every project.
4. Package it as a skill in your dotfiles under `dot_agents/skills/<name>/`.

Then run `/writing-for-agents` over the edit before committing. Its levers — one meaning
in one place, positive framing, a checkable completion criterion — are what make a skill
fire reliably, and no linter catches any of them.

Upstream it only when it is generally useful and you will maintain it.

## Explicit-invocation skills

Skills with `disable-model-invocation: true` are the user's to run and are absent from the skill
list; `grep -l 'disable-model-invocation: true' ~/.agents/skills/*/SKILL.md` lists them (`handoff`,
`retro`, `to-spec`, `implement` and others). When a request matches one, name the skill and ask the
user to run it, then wait. Done when the reply names the skill and no hand-written substitute
exists.

## Editing files

Change existing files with the `edit` tool, one `edits[]` entry per site, repeated replacements
included: the user reads an inline diff, and a missing or ambiguous match fails loudly. Keep `sed`
and scripts for tooling that runs unattended; macOS ships BSD `sed`, so write
`sed -i.bak ... && rm file.bak`. Merge edits that touch the same or neighbouring lines into one
entry, and call `edit` in a later batch than the command that produces its file (checkout, pull,
build).

`edit` needs a unique match, so a batch of identical lines cannot be expressed this way: sixteen
identical `entity_id:` values, a repeated `name:`. Script that substitution in one shot and show
`git diff --stat` for review; the inline diff is what the rule protects, not the tool.

## Secrets

- Find a field by listing keys (`jq 'keys'`); print a value only when you know it holds no secret.
- Read a secret with `fnox get <NAME>`, never with `op read`: every `op read` is a new process and
  asks 1Password to unlock again, so a loop of script runs becomes a loop of prompts. fnox's daemon
  holds the resolved value in memory instead. Where a script only knows how to shell out to `op`,
  export the name it wants from fnox rather than calling `op` yourself.
- Choose the `op` account per task and pass `--account`: `mlb.1password.com` for work, the personal
  account otherwise. A bare `op` reaches the personal account.
- Hand a secret to a person as a one-time link for one recipient.

## GitHub hosts

The directory under `~/Code/<host>/<owner>/` selects the SSH key, git identity, and signing key.

- **Personal**: `~/Code/github.com/<owner>/`, with its own config.
- **EMU** (github.com, orgs such as `mlb-systems` and `mlb-nextgen`; more may follow):
  `~/Code/emu.github.com/<org>/`.
- **GHES**: `~/Code/github.mlbam.net/`.
- `gh` on an MLB machine: plain `gh` is the EMU account (`Michael-Goodness_mlb`) on github.com.
  For personal github.com work use `gh-personal` (account `mgoodness`); for GHES use `gh-ghes`
  (account `mgoodness` on `github.mlbam.net`). Both wrappers take `gh`'s arguments and work from
  any directory.
- `gh` on a personal machine: plain `gh` is `mgoodness`.
- **SSH agent.** 1Password's agent holds the keys and `~/.ssh/config` points
  `IdentityAgent` at it; `config.fish` pins `SSH_AUTH_SOCK` to the same socket,
  above its login guard, because a Rex tab is interactive but not a login shell
  and Rex exports a per-tab agent that holds no identities. So `ssh-add -l` in a
  stale tab saying "no identities" means the tab predates that line, not that the
  keys are gone.
- **`agent refused operation` / `Load key … invalid format` / `Permission denied
(publickey)`** means 1Password's agent is locked: ask the user to unlock it and
  retry. The key files beside `~/.ssh` are public keys offered to the agent, so a
  "key format" complaint is never a corrupt key.

## Waiting

You act only on user messages and watcher events. When work waits on a person or a date, name the
dependency and ask the user to ping you; commit to a check-in only where a watcher will fire it.

CI is different: it finishes on its own, so wait for it with one call. A repo that ships a
`scripts/watch-ci.sh` (good-dive does) blocks until the run completes and prints one line per job;
where it does not, write the loop once per session rather than polling by hand each merge.

## Skills that name tools this harness lacks

Skills written for other harnesses tell you to "call the Skill tool with `tdd`" or "run `/setup-mattpocock-skills`". Here the skill body is a file: read `~/.agents/skills/<name>/SKILL.md` and follow it, and treat a `disable-model-invocation` skill as one only the user may start (name it and wait).

## Subagent dispatch

- **Code review.** `/code-review` splits into two axes. Dispatch both in parallel
  with the `subagent` tool, passing the skill's step-4 brief as each task's
  `task`: standards → `code-review-standards`, spec → `code-review-spec`. The two
  agents are read-only and role-scoped. Without a `subagent` tool, run both axes
  inline in sequence and say so in the report.
- **Research.** Dispatch to the `research` agent with the `subagent` tool, passing
  the question and any constraints (trusted sources, destination path, output
  format) as the task. It leaves one cited Markdown artefact, reports the path,
  and writes nothing else in the worktree.
- **Survey.** Dispatch to the `survey` agent with the `subagent` tool for breadth
  over proof: general web searching and ideation, in any directory. Pass the
  topic, the angle, and today's date as the task; dispatch several in parallel
  for different angles. It returns a dated, source-labelled digest and writes
  nothing. Use **Research** when every claim needs a primary source.
- **`/implement-spec`.** Its **exploration subagent** is the `research` agent —
  dispatch it the same way. Its **implementer** and **merger** subagents are
  `implement-spec-implementer` and `implement-spec-merger`: dispatch one
  implementer per ticket (in that ticket's worktree/branch) across the ready
  frontier, then a merger per completed branch onto the integration branch.
  Pass ticket/branch/worktree pointers as the task, not restated ticket
  content — the protocol (worktree checks, `tdd`, merge-before-reporting) is
  already baked into each agent.

## Rex sessions

Rex is the terminal multiplexer. Layout: one **session** per repo, labelled
with the repo's name; one **tab** per worktree, labelled with its branch name;
**panes** (shells, the agent, test runners) inside the tab. The CLI calls a tab
a `window` (`rex window new`, `window_id`); the macOS app's own windows are
frames that no agent touches.

- **Session labels stay as they are.** The `rex` skill tells agents to rename
  their session after the task; here several agents share one session and the
  label is how skills find it, so target by label and ignore that step. A new
  tab is named for its branch.
- **Close tabs; sessions close only when the user asks** (`rex kill`,
  `rex session kill`).

## Ticket slicing

Before presenting or publishing tickets — and before calling any group parallel
— run the **wave check** on every ticket in the group:

- **Foundation collision.** Two tickets create the same foundation (module
  manifest, lockfile, package layout, CI workflow, config root). Land the
  foundation first, then stack the dependents on it; one foundation cannot ride
  two branches.
- **Undecided shared interface.** Two tickets must agree on a path, name, or
  surface that no ticket or spec decides. Widen the foundation ticket to own it,
  or add a contract ticket and the blocking edges.

Then **state the wave as it actually is** — "one ticket alone, then two in
parallel" — not as it appears by domain. Claimed three-way parallelism that is
really one-plus-two invites worktree collisions.

For the full checklist and worked examples, see the `fan-out` skill's
`TICKET-SLICING.md`. A repo with its own slicing conventions overrides it at
`docs/agents/ticket-slicing.md`.
