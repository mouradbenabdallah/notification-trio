# Records the real panel icon in the headless test shell into $FRAMES.
# FRAMES=/some/empty/dir tests/shell/run.sh tools/record.sh
ev "const S = imports.gi.St.Settings.get(); for (let i = 0; i < 5 && !S.enable_animations; i++) S.uninhibit_animations(); true" >/dev/null
mock() { gdbus call --system --dest "$1" --object-path "$2" --method "$3" "${@:4}" >/dev/null; }
UP=org.freedesktop.UPower
NM=org.freedesktop.NetworkManager
NMO=/org/freedesktop/NetworkManager
BAT=/org/freedesktop/UPower/devices/DisplayDevice
mock $UP /org/freedesktop/UPower org.freedesktop.DBus.Mock.SetupDisplayDevice 2 2 75.0 75.0 100.0 10.0 3600 3600 true battery-good-symbolic 1
mock $NM $NMO org.freedesktop.DBus.Mock.AddWiFiDevice wifi0 wlan0 100
mock $NM $NMO org.freedesktop.DBus.Mock.AddAccessPoint $NMO/Devices/wifi0 ap0 Home 00:11:22:33:44:55 2 2425 54000 90 256
mock $NM $NMO org.freedesktop.DBus.Mock.AddWiFiConnection $NMO/Devices/wifi0 c0 Home wpa-psk
mock $NM $NMO org.freedesktop.DBus.Mock.AddActiveConnection "['$NMO/Devices/wifi0']" $NMO/Settings/c0 $NMO/AccessPoint/ap0 a0 2
# The mock lacks ActiveAccessPoint, which real NetworkManager always has. libnm only
# notices it through a change signal, so add it empty and then set it.
mock $NM $NMO/Devices/wifi0 org.freedesktop.DBus.Mock.AddProperty $NM.Device.Wireless ActiveAccessPoint "<objectpath '/'>"
mock $NM $NMO/Devices/wifi0 org.freedesktop.DBus.Mock.UpdateProperties $NM.Device.Wireless "{'ActiveAccessPoint': <objectpath '$NMO/AccessPoint/ap0'>}"
# reload: a fresh libnm client reads the properties the mock never signalled
ev "Main.extensionManager.disableExtension('$UUID'); true" >/dev/null; sleep 1
ev "Main.extensionManager.enableExtension('$UUID'); true" >/dev/null
pactl set-sink-volume test 40%
sleep 3
n=0
# where the icon sits in the panel
X=$(ev "Math.round(Main.extensionManager.lookup('$UUID').stateObj._indicator._area.get_transformed_position()[0])" | grep -oE "[0-9]+" | head -1)
film() { # seconds
    local end=$(($(date +%s%N) + $1 * 1000000000))
    while (($(date +%s%N) < end)); do
        shot $((X - 2)) 0 32 32 "$FRAMES/$(printf %04d $n)-$(date +%s%3N).png"
        n=$((n + 1))
    done
}
film 1
mock $UP $BAT org.freedesktop.DBus.Mock.UpdateProperties $UP.Device "{'State': <uint32 1>}"
film 5
pactl set-sink-volume test 80%
film 3
# full and still plugged in: the ring goes to the volume
mock $UP $BAT org.freedesktop.DBus.Mock.UpdateProperties $UP.Device "{'State': <uint32 4>, 'Percentage': <100.0>}"
film 2
mock $UP $BAT org.freedesktop.DBus.Mock.UpdateProperties $UP.Device "{'State': <uint32 2>, 'Percentage': <12.0>}"
film 2
