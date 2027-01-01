# Test loop (card 1.3)

## Automated, headless

    tests/shell/run.sh [scenario.sh]

Starts a private GNOME Shell with a mock UPower and NetworkManager (needs
`python3-dbusmock`) and its own PulseAudio. It does not touch your session,
settings or services.

On GNOME 49 to 51 the same script runs inside a chroot of a newer Ubuntu. Set `GSK_RENDERER=cairo`
there, or the preferences window is very slow without a GPU.

`tests/shell/french.sh` checks the translations; it needs the French language packs.

## By hand, on your machine

    # GNOME 49+ (needs mutter-devkit)
    dbus-run-session gnome-shell --devkit --wayland
    # GNOME 48 or older
    dbus-run-session gnome-shell --nested --wayland

    journalctl -f -o cat /usr/bin/gnome-shell

Emergency: `gnome-extensions disable status-trio@mouradbenabdallah` from a terminal or TTY.
