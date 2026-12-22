# Headless 1Password for fnox: where a service account token sits at
# ~/.config/op/service-account-token (the Mac mini), fnox reads secrets through
# it instead of the desktop app, which needs an interactive unlock. The token
# is scoped to the "Mac mini" vault and is read-only. Machines without the file
# skip this and keep using the desktop-app session.
#
# FNOX_OP_SERVICE_ACCOUNT_TOKEN rather than OP_SERVICE_ACCOUNT_TOKEN, so only
# fnox uses it and a bare `op` still goes through the desktop app.
set -l _op_token_file ~/.config/op/service-account-token
if test -r $_op_token_file
    set -gx FNOX_OP_SERVICE_ACCOUNT_TOKEN (string trim < $_op_token_file)
end
set -e _op_token_file
