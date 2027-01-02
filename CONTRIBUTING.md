# Contributing

Thank you for helping. Open an issue before a large change, and keep one change per pull request.

## Test without risking your session

    gjs -m tests/unit/state.test.js   # unit tests
    tests/shell/run.sh                # headless GNOME Shell with mock battery and network
    npm ci && npm run lint

The shell test needs `gnome-shell`, `gjs`, `python3-dbusmock`, `pulseaudio` and `pulseaudio-utils`.
It is written for Ubuntu 24.04. See [docs/TESTING.md](docs/TESTING.md).

## Which file does what

| File | Job |
| :--- | :--- |
| `extension.js` | `enable()` and `disable()` |
| `src/battery.js`, `network.js`, `volume.js` | Live data from UPower, NetworkManager and the shell mixer |
| `src/indicators.js` | Hides and restores GNOME's icons ([private APIs](docs/INDICATORS.md)) |
| `src/icon.js` | The panel widget, animations and scroll |
| `src/draw.js` | The drawing, in plain Cairo |
| `src/charging.js`, `state.js` | Pure logic with unit tests |
| `src/devices.js`, `menu.js` | Device batteries and the Quick Settings part |
| `src/thermal.js`, `updates.js`, `speed.js` | Temperature, updates and network speed |
| `prefs.js`, `schemas/` | Preferences |
| `po/` | Translations |
| `tools/` | Packaging, benchmark, recording, icon sheet and README art |

## Rules

- `disable()` undoes everything `enable()` does: signals, timers and widgets.
- Never hide a privacy indicator.
- Never block the shell: no synchronous D-Bus or network calls.
- Original artwork only.
- Add a GNOME version to `metadata.json` only after testing it.
- You should understand every line you submit.
