# SSH: 1Password's agent holds the keys; ssh honours IdentityAgent in ~/.ssh/config,
# but Rex exports its own per-tab agent socket that holds none. Point the env var at
# the real agent so `ssh-add -l` and anything reading SSH_AUTH_SOCK agree with ssh
# instead of reporting "the agent has no identities".
#
# Above the login guard on purpose: a Rex tab is interactive but not a login shell,
# so anything below the guard never runs there.
set -gx SSH_AUTH_SOCK "$HOME/Library/Group Containers/2BUA8C4S2C.com.1password/t/agent.sock"

status is-login || exit
# Non-interactive logins (e.g. `rex run`) only need what conf.d sets up; skip
# fnox (a 1Password round trip) and the rest of the interactive setup.
status is-interactive || exit

# fnox: automatically load/unload secrets per directory (replaces opah)
fnox activate fish | source

# Environment
set -gx EDITOR hx

set -gx GIT_MERGE_AUTOEDIT no # accept default merge commit message
set -gx GIT_WORKSPACE ~/Code

set -gx LESS "--incsearch --ignore-case --jump-target=.5 --LONG-PROMPT --raw-control-chars --quit-if-one-screen"
set -gx LESSCHARSET utf-8
set -gx LS_COLORS $(vivid generate catppuccin-latte)
set -gx PAGER less

set -gx USE_GKE_GCLOUD_AUTH_PLUGIN True

set -g fish_features all
set -g fish_greeting
set -g fish_key_bindings fish_default_key_bindings

command -q delta || set -gx GIT_PAGER $PAGER

# Daily update
# up --auto
