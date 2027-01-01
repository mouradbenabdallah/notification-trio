# Versions (card 1.1)

| Where | GNOME Shell | OS | Session |
|---|---|---|---|
| Automated tests | 46.0 | Ubuntu 24.04, headless | Wayland |
| Automated tests | 49.0 | Ubuntu 25.10, headless | Wayland |
| Automated tests | 50.1 | Ubuntu 26.04, headless | Wayland |
| Automated tests | 51.0 | Ubuntu 26.10, headless | Wayland |
| Real machine | **not recorded yet** | Fedora | |

On the Fedora machine, run:

    gnome-shell --version && cat /etc/fedora-release && echo $XDG_SESSION_TYPE

Then read the porting notes for that version at https://gjs.guide/extensions/upgrading/
and add the version to `shell-version` in `metadata.json` once it has been tested.
