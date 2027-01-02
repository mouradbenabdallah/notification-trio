QS='Main.panel.statusArea.quickSettings'
EXT="Main.extensionManager.lookup('$UUID')"
TRIO="$EXT.stateObj._indicator"
HIDDEN="!$QS._system._indicator.visible && !$QS._network._primaryIndicator.visible && !$QS._volumeOutput._indicator.visible"
OBJ=/org/freedesktop/UPower
mock() { gdbus call --system --dest "$1" --object-path "$2" --method "$3" "${@:4}" >/dev/null; }

# A shell without a GPU turns animations off; force them on to test them.
ev "const S = imports.gi.St.Settings.get(); for (let i = 0; i < 5 && !S.enable_animations; i++) S.uninhibit_animations(); true" >/dev/null
check "animations on" "imports.gi.St.Settings.get().enable_animations"
check "extension is active" "$EXT.state === 1"
check "default size fills the bar" "$TRIO._area.width >= 28"
# the checks below expect these, not the defaults
ev "const s = $EXT.stateObj.getSettings(); s.set_boolean('ambient-animation', false); s.set_boolean('charging-loop', false); s.set_boolean('rest-when-full', true); true" >/dev/null

# 3.1 battery
mock org.freedesktop.UPower $OBJ org.freedesktop.DBus.Mock.SetupDisplayDevice 2 2 75.0 75.0 100.0 10.0 0 3600 true battery-good-symbolic 1
sleep 1
check "battery 75%" "$TRIO.accessible_name.includes('battery 75 percent')"

# 3.2 network: Wi-Fi
NM=org.freedesktop.NetworkManager
NMO=/org/freedesktop/NetworkManager
mock $NM $NMO org.freedesktop.DBus.Mock.AddWiFiDevice wifi0 wlan0 100
mock $NM $NMO org.freedesktop.DBus.Mock.AddAccessPoint $NMO/Devices/wifi0 ap0 Home 00:11:22:33:44:55 2 2425 54000 80 256
mock $NM $NMO org.freedesktop.DBus.Mock.AddWiFiConnection $NMO/Devices/wifi0 c0 Home wpa-psk
mock $NM $NMO org.freedesktop.DBus.Mock.AddActiveConnection "['$NMO/Devices/wifi0']" $NMO/Settings/c0 $NMO/AccessPoint/ap0 a0 2
# The mock lacks ActiveAccessPoint, which real NetworkManager always has. libnm only
# notices it through a change signal, so add it empty and then set it.
mock $NM $NMO/Devices/wifi0 org.freedesktop.DBus.Mock.AddProperty $NM.Device.Wireless ActiveAccessPoint "<objectpath '/'>"
mock $NM $NMO/Devices/wifi0 org.freedesktop.DBus.Mock.UpdateProperties $NM.Device.Wireless "{'ActiveAccessPoint': <objectpath '$NMO/AccessPoint/ap0'>}"
# reload: a fresh libnm client reads the properties the mock never signalled
ev "Main.extensionManager.disableExtension('$UUID'); true" >/dev/null; sleep 1
ev "Main.extensionManager.enableExtension('$UUID'); true" >/dev/null
sleep 2
echo "     $(ev "$TRIO.accessible_name")"
check "Wi-Fi shown" "$TRIO.accessible_name.includes('Wi-Fi')"
check "signal strength read" "$TRIO.accessible_name.includes('good signal')"
sleep 1
ev "const t = $TRIO; t.paints = 0; t._area.connect('repaint', () => t.paints++); true" >/dev/null
mock $NM $NMO/AccessPoint/ap0 org.freedesktop.DBus.Mock.UpdateProperties $NM.AccessPoint "{'Strength': <byte 70>}"; sleep 1
check "no redraw when nothing visible changes" "$TRIO.paints === 0"
mock $NM $NMO/AccessPoint/ap0 org.freedesktop.DBus.Mock.UpdateProperties $NM.AccessPoint "{'Strength': <byte 20>}"; sleep 1
check "signal strength follows changes" "$TRIO.accessible_name.includes('weak signal')"

# 3.3 volume
sleep 1
pactl set-sink-volume test 40%; sleep 1
check "volume follows 40%" "$TRIO.accessible_name.includes('volume 40 percent')"
pactl set-sink-mute test 1; sleep 1
check "mute" "$TRIO.accessible_name.includes('sound muted')"
pactl set-sink-mute test 0; sleep 1

# 2.2 / 2.4
check "three icons hidden" "$HIDDEN"
check "privacy indicator untouched" "$QS._volumeInput._indicator !== null && $QS._volumeInput.get_parent() !== null"
pactl load-module module-null-sink sink_name=other >/dev/null; pactl set-default-sink other; sleep 1
check "still hidden after device change" "$HIDDEN"
pactl set-default-sink test; sleep 1

# screenshot of the top-right corner
sleep 2
shot 1080 0 200 32 "$T/panel.png"
shot 0 0 1280 800 "$T/screen.png"

# 4.3 scroll
ev "$EXT.stateObj._volume.scroll(2); true" >/dev/null; sleep 1
check "scroll raises volume" "$TRIO.accessible_name.includes('volume 52 percent')"

# 2.2 disable restores, 5.2 ten times
ev "Main.extensionManager.disableExtension('$UUID'); true" >/dev/null; sleep 1
check "icons restored" "$QS._system._indicator.visible && $QS._network._primaryIndicator.visible && $QS._volumeOutput._indicator.visible"
for _ in $(seq 10); do
    ev "Main.extensionManager.enableExtension('$UUID'); true" >/dev/null; sleep 0.4
    ev "Main.extensionManager.disableExtension('$UUID'); true" >/dev/null; sleep 0.4
done
ev "Main.extensionManager.enableExtension('$UUID'); true" >/dev/null; sleep 2
check "active after 10 cycles" "$EXT.state === 1 && $HIDDEN"
check "no leftover icons" "$QS._indicators.get_children().filter(a => a.constructor.name.includes('TrioIndicator')).length === 1"


# The remaining states
BAT=$OBJ/devices/DisplayDevice
prop() { mock "$1" "$2" org.freedesktop.DBus.Properties.Set "$3" "$4" "$5"; sleep 1; }
bat() { mock org.freedesktop.UPower $OBJ org.freedesktop.DBus.Mock.SetDeviceProperties $BAT "$1" 2>/dev/null ||
    mock org.freedesktop.UPower $BAT org.freedesktop.DBus.Mock.UpdateProperties org.freedesktop.UPower.Device "$1"; sleep 1; }
name() { echo "     $(ev "$TRIO.accessible_name")"; }

bat "{'State': <uint32 1>}"
check "charging" "$TRIO.accessible_name.includes('charging')"
check "charging effect runs" "$TRIO._charge !== null"
sleep 1; shot 1080 0 200 32 "$T/charging.png"
sleep 5
check "charging effect ends by itself" "$TRIO._charge === null"
bat "{'State': <uint32 2>, 'Percentage': <12.0>}"
check "low battery" "$TRIO.accessible_name.includes('12 percent, low')"
check "no charging effect on battery" "$TRIO._charge === null"
ev "$EXT.stateObj.getSettings().set_boolean('charging-loop', true); true" >/dev/null
bat "{'State': <uint32 1>}"; sleep 5
check "charging effect can repeat" "$TRIO._charge !== null"
bat "{'State': <uint32 2>}"
check "repeating effect stops when unplugged" "$TRIO._charge === null"
ev "$EXT.stateObj.getSettings().set_boolean('charging-loop', false); true" >/dev/null

# a full, plugged-in PC: the ring goes to the volume
bat "{'State': <uint32 4>, 'Percentage': <100.0>}"; sleep 1
check "full battery leaves the ring to the volume" "$TRIO._shownBattery === null && $TRIO._ringRole === 'volume'"
shot 1080 0 200 32 "$T/resting.png"
bat "{'State': <uint32 5>, 'Percentage': <80.0>}"
check "charge limit counts as resting" "$TRIO._shownBattery === null && $EXT.stateObj._panel._label.text.includes('not charging')"
bat "{'State': <uint32 2>, 'Percentage': <12.0>}"

ev "$EXT.stateObj.getSettings().set_boolean('show-percentage', true); true" >/dev/null; sleep 1
check "percentage label" "$TRIO._label.visible && $TRIO._label.text === '12%'"
ev "$EXT.stateObj.getSettings().reset('show-percentage'); true" >/dev/null

bat "{'IsPresent': <false>}"
check "no battery" "$TRIO.accessible_name.startsWith('no battery')"
check "power icon stays hidden without battery" "!$QS._system._indicator.visible"

prop $NM $NMO $NM WirelessEnabled "<false>"
mock $NM $NMO org.freedesktop.DBus.Mock.RemoveActiveConnection $NMO/Devices/wifi0 $NMO/ActiveConnection/a0; sleep 2
name
check "Wi-Fi off" "$TRIO.accessible_name.includes('Wi-Fi off')"
prop $NM $NMO $NM WirelessEnabled "<true>"
name
check "disconnected" "$TRIO.accessible_name.includes('disconnected')"

# Ethernet, then a connection that is still connecting
mock $NM $NMO org.freedesktop.DBus.Mock.AddEthernetDevice eth0 enp0s1 30
mock $NM $NMO/Settings org.freedesktop.NetworkManager.Settings.AddConnection "{'connection': {'id': <'Wired'>, 'uuid': <'11111111-2222-3333-4444-555555555555'>, 'type': <'802-3-ethernet'>}}"
CON=$(gdbus call --system --dest $NM --object-path $NMO/Settings --method org.freedesktop.NetworkManager.Settings.ListConnections | grep -o "/org/[A-Za-z0-9_/]*" | tail -1)
mock $NM $NMO org.freedesktop.DBus.Mock.AddActiveConnection "['$NMO/Devices/eth0']" $CON / e0 1; sleep 2
name
check "connecting" "$TRIO.accessible_name.includes('network connecting')"
check "connecting animation runs" "$TRIO._timers.has('phase')"
prop $NM $NMO/ActiveConnection/e0 $NM.Connection.Active State "<uint32 2>"
name
check "Ethernet" "$TRIO.accessible_name.includes('wired network')"
check "connecting animation stopped" "!$TRIO._timers.has('phase')"

# CPU while charging, after the effect has played
bat "{'State': <uint32 1>, 'IsPresent': <true>}"; sleep 6
a=$(awk '{print $14 + $15}' /proc/$SHELL_PID/stat); sleep 10; b=$(awk '{print $14 + $15}' /proc/$SHELL_PID/stat)
echo "     shell CPU ticks in 10 s while charging: $((b - a))"
bat "{'State': <uint32 2>, 'IsPresent': <false>}"

# click-menu details, headphones, swapped gauges
DETAILS="$EXT.stateObj._panel._label.text"
bat "{'State': <uint32 2>, 'IsPresent': <true>, 'Percentage': <40.0>, 'TimeToEmpty': <int64 3600>}"
echo "     $(ev "$DETAILS")"
check "details show battery and time" "$DETAILS.includes('Battery 40%') && $DETAILS.includes('1 h left')"
HP=$OBJ/devices/buds
mock org.freedesktop.UPower $OBJ org.freedesktop.DBus.Mock.AddObject $HP org.freedesktop.UPower.Device "{'Type': <uint32 17>, 'Percentage': <80.0>, 'Model': <'Buds'>}" "@a(ssss) []"
mock org.freedesktop.UPower $OBJ org.freedesktop.DBus.Mock.EmitSignal org.freedesktop.UPower DeviceAdded o "[<objectpath '$HP'>]"
sleep 0.6
check "headphones announced in the icon" "$TRIO._overlayOverride?.glyph === 'headphones'"
check "headphones in details" "$DETAILS.includes('Buds: 80%')"
mock org.freedesktop.UPower $OBJ org.freedesktop.DBus.Mock.EmitSignal org.freedesktop.UPower DeviceRemoved o "[<objectpath '$HP'>]"; sleep 1
check "headphones removed from details" "!$DETAILS.includes('Buds')"

setting() { ev "$EXT.stateObj.getSettings().$1; true" >/dev/null; sleep 1; }
setting "set_int('low-level', 45)"
check "custom low level" "$TRIO.accessible_name.includes('40 percent, low')"
setting "set_boolean('swap-gauges', true)"
sleep 1; shot 1080 0 200 32 "$T/swapped.png"
check "swapped layout still active" "$EXT.state === 1 && $TRIO._settings.get_boolean('swap-gauges')"
setting "reset('swap-gauges')"; setting "reset('low-level')"
setting "set_boolean('details', false)"
check "details can be turned off" "!$EXT.stateObj._panel._label.visible"
setting "reset('details')"
ev "$QS.menu.open(0); true" >/dev/null; sleep 2; shot 0 0 1280 800 "$T/menu.png"; ev "$QS.menu.close(0); true" >/dev/null
bat "{'IsPresent': <false>}"

# The ten extra features
SRC="$EXT.stateObj"
named() { echo "$TRIO.accessible_name.includes('$1')"; }
bat "{'State': <uint32 2>, 'IsPresent': <true>, 'Percentage': <75.0>}"

# 1 middle click mutes, with a real pointer; a left click still opens the menu
ev "const C = imports.gi.Clutter; globalThis.ptr = (C.get_default_backend?.() ?? global.stage.context.get_backend()).get_default_seat().create_virtual_device(C.InputDeviceType.POINTER_DEVICE); true" >/dev/null
click() { # $1: 1 left, 2 middle
    # moved twice: a new virtual pointer can drop part of its first motion
    for dx in 0 1; do
        ev "const G = imports.gi.GLib; const [x, y] = $TRIO.get_transformed_position(); ptr.notify_absolute_motion(G.get_monotonic_time(), x + $TRIO.width / 2 - $dx, y + $TRIO.height / 2); true" >/dev/null; sleep 0.5
    done
    ev "const C = imports.gi.Clutter, G = imports.gi.GLib; const b = $1 === 2 ? C.BUTTON_MIDDLE : C.BUTTON_PRIMARY; ptr.notify_button(G.get_monotonic_time(), b, C.ButtonState.PRESSED); ptr.notify_button(G.get_monotonic_time() + 1000, b, C.ButtonState.RELEASED); true" >/dev/null; sleep 1
}
ev "Main.overview.hide(); true" >/dev/null; sleep 2
click 2
check "middle click mutes" "$(named 'sound muted') && !$QS.menu.isOpen"
click 2
check "middle click unmutes" "!$(named 'sound muted')"
click 1
check "left click still opens Quick Settings" "$QS.menu.isOpen"

# 5 network speed, only while the menu is open
sleep 3
check "network speed in the open menu" "$DETAILS.includes('↓') && $DETAILS.includes('B/s')"
shot 0 0 1280 800 "$T/menu2.png"
ev "$QS.menu.close(0); true" >/dev/null; sleep 1
check "speed not measured with the menu closed" "$SRC._speed._timer === 0"

# 2 mouse and keyboard batteries
MS=$OBJ/devices/mouse
mock org.freedesktop.UPower $OBJ org.freedesktop.DBus.Mock.AddObject $MS org.freedesktop.UPower.Device "{'Type': <uint32 5>, 'Percentage': <55.0>, 'Model': <'MX Mouse'>}" "@a(ssss) []"
mock org.freedesktop.UPower $OBJ org.freedesktop.DBus.Mock.EmitSignal org.freedesktop.UPower DeviceAdded o "[<objectpath '$MS'>]"; sleep 1
check "mouse battery in the menu" "$DETAILS.includes('MX Mouse: 55%')"

# 3 muted microphone
pactl load-module module-remap-source master=test.monitor source_name=mic >/dev/null; pactl set-default-source mic; sleep 1
pactl set-source-mute mic 1; sleep 1
check "muted microphone is marked" "$(named 'Microphone muted')"
shot 1080 0 200 32 "$T/badge-mic.png"
pactl set-source-mute mic 0; sleep 1
check "microphone mark goes away" "!$(named 'Microphone muted')"

# 4 sound output name and switching
check "sound output named" "$DETAILS.includes('Sound: ')"
check "outputs listed" "$SRC._panel._outputs.get_n_children() >= 2"
ev "$SRC._volume.setOutput($SRC._volume.outputs.find(o => !o.active).id); true" >/dev/null; sleep 1
[ "$(pactl get-default-sink)" = other ] && echo "PASS output switched" || { echo "FAIL output switched"; FAIL=1; }
pactl set-default-sink test; sleep 1

# 6 Do Not Disturb
NOTIF="new (imports.gi.Gio.Settings)({schema_id: 'org.gnome.desktop.notifications'})"
ev "$NOTIF.set_boolean('show-banners', false); true" >/dev/null; sleep 1
check "Do Not Disturb is marked" "$(named 'Do Not Disturb')"
shot 1080 0 200 32 "$T/badge-dnd.png"
ev "$NOTIF.reset('show-banners'); true" >/dev/null; sleep 1

# 7 hot computer, with a made-up sensor
mkdir -p "$T/sys/hwmon/hwmon0"; echo coretemp >"$T/sys/hwmon/hwmon0/name"; echo 95000 >"$T/sys/hwmon/hwmon0/temp1_input"
ev "const t = $SRC._thermal; t.root = '$T/sys'; t._path = null; t.check(); true" >/dev/null; sleep 1
check "hot computer is marked" "$(named 'Computer is hot: 95')"
shot 1080 0 200 32 "$T/badge-hot.png"
echo 83000 >"$T/sys/hwmon/hwmon0/temp1_input"; ev "$SRC._thermal.check(); true" >/dev/null; sleep 1
check "stays marked just under the limit" "$(named 'Computer is hot')"
echo 60000 >"$T/sys/hwmon/hwmon0/temp1_input"; ev "$SRC._thermal.check(); true" >/dev/null; sleep 1
check "mark gone once cool" "!$(named 'Computer is hot')"

# 8 a UPS on a desktop
bat "{'Type': <uint32 3>, 'Percentage': <66.0>}"
check "UPS battery shown" "$DETAILS.includes('UPS 66%')"
setting() { ev "$SRC.getSettings().$1; true" >/dev/null; sleep 1; }
setting "set_boolean('ups', false)"
check "UPS can be turned off" "!$DETAILS.includes('UPS')"
setting "reset('ups')"; bat "{'Type': <uint32 2>}"

# 9 updates waiting, with a made-up PackageKit
PK=org.freedesktop.PackageKit
"$PY" -m dbusmock --system $PK /org/freedesktop/PackageKit $PK >"$T/packagekit.log" 2>&1 &
PKPID=$!; sleep 1.5
pk() { mock $PK /org/freedesktop/PackageKit org.freedesktop.DBus.Mock."$@"; }
pk AddMethod $PK CreateTransaction "" o "ret = '/tx'"
pk AddObject /tx $PK.Transaction "{}" "[('GetUpdates', 't', '', 'self.EmitSignal(\"$PK.Transaction\", \"Package\", \"uss\", [8, \"a;1\", \"\"]); self.EmitSignal(\"$PK.Transaction\", \"Package\", \"uss\", [5, \"b;2\", \"\"]); self.EmitSignal(\"$PK.Transaction\", \"Finished\", \"uu\", [1, 10])')]"
pk EmitSignal $PK UpdatesChanged "" "@av []"; sleep 2
check "updates are marked" "$(named 'Updates waiting: 2')"
shot 1080 0 200 32 "$T/badge-update.png"
setting "set_boolean('updates-mark', false)"
check "updates mark can be turned off" "!$(named 'Updates waiting')"
setting "reset('updates-mark')"; kill $PKPID

# 10 size, thickness and parts
setting "set_int('icon-size', 32)"; setting "set_int('ring-thickness', 14)"
check "icon size follows the setting" "$TRIO._area.width >= 32"
shot 1080 0 200 32 "$T/big.png"
setting "reset('icon-size')"; setting "reset('ring-thickness')"
setting "set_boolean('show-network', false)"
check "GNOME network icon back when our network is off" "$QS._network._primaryIndicator.visible && !$QS._volumeOutput._indicator.visible"
setting "set_boolean('hide-gnome-icons', false)"
check "GNOME icons can stay" "$QS._system._indicator.visible && $QS._volumeOutput._indicator.visible"
setting "reset('hide-gnome-icons')"; setting "reset('show-network')"
check "hidden again" "$HIDDEN"
bat "{'IsPresent': <false>}"

# more animation
setting "set_boolean('ambient-animation', true)"
ev "const t = $TRIO; t.shines = 0; t._area.connect('repaint', () => { if (t._shine !== null) t.shines++; }); true" >/dev/null
sleep 8
check "light runs round the ring now and then" "$TRIO.shines > 3"
setting "set_boolean('ambient-animation', false)"
check "the light can be turned off" "!$TRIO._timers.has('shine') && $TRIO._shine === null"
ev "const t = $TRIO; t.moved = 0; t._area.connect('notify::translation-x', () => t.moved++); true" >/dev/null
pactl set-sink-mute test 1; sleep 1
check "muting shakes the icon" "$TRIO.moved > 3 && $TRIO._area.translation_x === 0"
pactl set-sink-mute test 0; sleep 1
ev "$TRIO.hover = false; true" >/dev/null; sleep 1
ev "const t = $TRIO; t.grown = 0; t._area.connect('notify::scale-x', () => t.grown = Math.max(t.grown, t._area.scale_x)); t.hover = true; true" >/dev/null; sleep 1
check "grows under the pointer" "$TRIO.grown > 1.1"
ev "$TRIO.hover = false; true" >/dev/null; sleep 1

# the settings button in the menu opens the preferences
ev "$QS.menu.open(0); true" >/dev/null; sleep 1
ev "$SRC._panel._settings.emit('clicked', 0); true" >/dev/null; sleep 4
check "settings button opens the window and closes the menu" "!$QS.menu.isOpen && global.get_window_actors().some(a => a.meta_window.title === 'Status Trio')"
shot 0 0 1280 800 "$T/prefs.png"

# cost of the effects that keep moving, on a software renderer
cost() { local a b; a=$(awk '{print $14 + $15}' /proc/$SHELL_PID/stat); sleep 12; b=$(awk '{print $14 + $15}' /proc/$SHELL_PID/stat); echo "     shell CPU ticks in 12 s, $1: $((b - a))"; }
setting "set_boolean('ambient-animation', true)"; cost "light round the ring"
setting "set_boolean('ambient-animation', false)"; setting "set_boolean('charging-loop', true)"
bat "{'State': <uint32 1>, 'IsPresent': <true>}"; cost "repeating charging animation"
setting "set_boolean('charging-loop', false)"; bat "{'IsPresent': <false>}"

# idle cost: CPU ticks used by the shell over 10 s with nothing changing
sleep 2
ev "const t = $TRIO; t.paints = 0; t._area.connect('repaint', () => t.paints++); true" >/dev/null
ticks() { awk '{print $14 + $15}' /proc/$SHELL_PID/stat; }
a=$(ticks); sleep 10; b=$(ticks)
echo "     shell CPU ticks in 10 idle seconds, extension on: $((b - a))"
check "an idle icon never redraws" "$TRIO.paints === 0 && $TRIO._charge === null"
ev "Main.extensionManager.disableExtension('$UUID'); true" >/dev/null; sleep 1
a=$(ticks); sleep 10; b=$(ticks)
echo "     shell CPU ticks in 10 idle seconds, extension off: $((b - a))"
grep -nE "JS ERROR|CRITICAL \*\*.*(status|St|Clutter)" "$T/shell.log" | head
