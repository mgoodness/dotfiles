status is-interactive || status is-login || return

# hass-cli: the Home Assistant CLI, for the registry work the MCP server has no
# tools for (`entity delete`, `integration delete`). Personal machines only — this
# file and HASS_TOKEN (the personal fnox branch) are gated on .personal, and the
# binary itself comes from Brewfile.personal.
#
# The Cloud remote-UI host rather than home.opsgoodness.net, for the same reason
# modify_mcp.json uses it: it resolves anywhere and needs no LAN access.
set -gx HASS_SERVER https://nlnxn14gitl4kd5tloexvihlfzxnewdb.ui.nabu.casa
