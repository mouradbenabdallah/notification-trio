# Versions (card 1.1)

| Where | GNOME Shell | OS | Session |
|---|---|---|---|
| Development tests | 46.0 (gjs 1.80.2) | Ubuntu 24.04, headless | Wayland |
| Real machine | **not recorded yet** | Fedora | |

On the Fedora machine, run:

    gnome-shell --version && cat /etc/fedora-release && echo $XDG_SESSION_TYPE

Then read the porting notes for that version at https://gjs.guide/extensions/upgrading/
and add the version to `shell-version` in `metadata.json` once it has been tested.
