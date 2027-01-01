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
ev "$EXT.stateObj.getSettings().reset('charging-loop'); true" >/dev/null

# a full, plugged-in PC: the ring goes to the volume
bat "{'State': <uint32 4>, 'Percentage': <100.0>}"; sleep 1
check "full battery leaves the ring to the volume" "$TRIO._shownBattery === null && $TRIO._ringRole === 'volume'"
shot 1080 0 200 32 "$T/resting.png"
bat "{'State': <uint32 5>, 'Percentage': <80.0>}"
check "charge limit counts as resting" "$TRIO._shownBattery === null && $EXT.stateObj._details._label.text.includes('not charging')"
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
DETAILS="$EXT.stateObj._details._label.text"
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
check "details can be turned off" "!$EXT.stateObj._details._item.visible"
setting "reset('details')"
ev "$QS.menu.open(0); true" >/dev/null; sleep 2; shot 0 0 1280 800 "$T/menu.png"; ev "$QS.menu.close(0); true" >/dev/null
bat "{'IsPresent': <false>}"

# preferences window opens
ev "Main.extensionManager.openExtensionPrefs('$UUID', '', {}); true" >/dev/null; sleep 4
check "preferences window opened" "global.get_window_actors().some(a => a.meta_window.title === 'Status Trio')"
shot 0 0 1280 800 "$T/prefs.png"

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
