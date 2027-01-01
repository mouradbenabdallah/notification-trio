#!/bin/bash
# Runs a scenario against a private, headless GNOME Shell.
# Usage: tests/shell/run.sh [scenario.sh]
# Your own session, settings and system services are never touched.
set -u
ROOT=$(cd "$(dirname "$0")/../.." && pwd)
SCENARIO=${1:-$ROOT/tests/shell/smoke.sh}
UUID=status-trio@mouradbenabdallah
export T=$(mktemp -d)
export ROOT UUID
export HOME=$T/home XDG_RUNTIME_DIR=$T/run
export XDG_CONFIG_HOME=$HOME/.config XDG_DATA_HOME=$HOME/.local/share XDG_CACHE_HOME=$HOME/.cache
export GSETTINGS_BACKEND=keyfile
# Compile the translations where a development install looks for them.
for po in "$ROOT"/po/*.po; do
    lang=$(basename "$po" .po)
    mkdir -p "$ROOT/locale/$lang/LC_MESSAGES"
    msgfmt -o "$ROOT/locale/$lang/LC_MESSAGES/$UUID.mo" "$po"
done
export LANGUAGE=${TEST_LANG:-}
mkdir -p "$XDG_RUNTIME_DIR" "$XDG_DATA_HOME/gnome-shell/extensions/unsafe@test" /tmp/.X11-unix
chmod 1777 /tmp/.X11-unix 2>/dev/null
chmod 700 "$XDG_RUNTIME_DIR"
ln -s "$ROOT" "$XDG_DATA_HOME/gnome-shell/extensions/$UUID"
cp "$ROOT/tests/shell/unsafe-helper.js" "$XDG_DATA_HOME/gnome-shell/extensions/unsafe@test/extension.js"
echo '{"uuid":"unsafe@test","name":"unsafe","description":"test","shell-version":["46","47","48","49","50","51"]}' \
    > "$XDG_DATA_HOME/gnome-shell/extensions/unsafe@test/metadata.json"
[ -d "$ROOT/schemas" ] && ls "$ROOT"/schemas/*.xml >/dev/null 2>&1 && glib-compile-schemas "$ROOT/schemas"
dbus-run-session -- bash "$ROOT/tests/shell/session.sh" "$SCENARIO" 2>"$T/noise.log"
