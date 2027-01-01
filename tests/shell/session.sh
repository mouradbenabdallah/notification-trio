#!/bin/bash
# Inside the private session bus: mock system services, audio, then the shell.
set -u
SYS=$(dbus-daemon --session --fork --print-address=1 --print-pid=1)
export DBUS_SYSTEM_BUS_ADDRESS=$(echo "$SYS" | head -1)
PIDS=$(echo "$SYS" | tail -1)
PY=/usr/bin/python3
[ -x /usr/bin/python3.12 ] && PY=/usr/bin/python3.12
start() { "$@" >> "$T/services.log" 2>&1 & PIDS="$PIDS $!"; }
start "$PY" -m dbusmock --system --template upower
start "$PY" -m dbusmock --system --template networkmanager
start pulseaudio -n --exit-idle-time=-1 -L module-native-protocol-unix -L "module-null-sink sink_name=test"
sleep 2
pactl set-default-sink test

gsettings set org.gnome.shell disable-user-extensions false
gsettings set org.gnome.shell welcome-dialog-last-shown-version '999'
gsettings set org.gnome.shell enabled-extensions "['unsafe@test', '$UUID']"
gnome-shell --headless --virtual-monitor 1280x800 --wayland > "$T/shell.log" 2>&1 &
SHELL_PID=$!
PIDS="$PIDS $SHELL_PID"

# Evaluate JavaScript in the shell; prints the JSON result.
ev() {
    gdbus call --session --dest org.gnome.Shell --object-path /org/gnome/Shell \
        --method org.gnome.Shell.Eval "$1"
}
shot() {
    gdbus call --session --dest org.gnome.Shell.Screenshot --object-path /org/gnome/Shell/Screenshot \
        --method org.gnome.Shell.Screenshot.ScreenshotArea "$1" "$2" "$3" "$4" false "$5" >/dev/null
}
FAIL=0
check() { # name, expression that must be true
    local out
    out=$(ev "$2")
    if [[ $out == "(true, 'true')" ]]; then echo "PASS $1"; else echo "FAIL $1 -> $out"; FAIL=1; fi
}
for _ in $(seq 60); do
    [[ $(ev 'Main.layoutManager._startingUp === false' 2>/dev/null) == "(true, 'true')" ]] && break
    sleep 0.5
done
sleep 2
source "$1"
kill $PIDS 2>/dev/null
echo "logs: $T"
exit $FAIL
