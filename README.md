# Status Trio for GNOME

One animated top-bar icon for **Wi-Fi, battery and volume** on Fedora GNOME.

![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg)
![Status: in development](https://img.shields.io/badge/status-in%20development-orange)

> **Status:** early development. Nothing is released yet.

## v1 scope

Hide GNOME's three icons, draw one icon, show live data, restore cleanly.
See [docs/SCOPE.md](docs/SCOPE.md).

## Requirements

- GNOME Shell 46 (the only version tested so far, on Ubuntu 24.04)

## Install (for development)

```bash
git clone https://github.com/mouradbenabdallah/notification-trio.git
cd notification-trio
ln -s "$PWD" ~/.local/share/gnome-shell/extensions/status-trio@mouradbenabdallah
```

Log out and back in, then:

```bash
gnome-extensions enable status-trio@mouradbenabdallah
```

To remove it:

```bash
gnome-extensions disable status-trio@mouradbenabdallah
rm ~/.local/share/gnome-shell/extensions/status-trio@mouradbenabdallah
```

## Development

Test in a separate shell, not your main session. See [docs/TESTING.md](docs/TESTING.md).

## Contributing

Issues and pull requests are welcome.

1. Open an issue before a large change.
2. Keep one change per pull request.
3. Include your GNOME Shell and Fedora versions in bug reports.
4. Check that `disable()` undoes everything `enable()` does.

## Credits

Inspired by [Status Trio](https://github.com/lingyired/status-trio) for macOS by lingyired.
This is an independent project written from scratch. It is not affiliated with that project, Apple or GNOME.

## License

[MIT](LICENSE) © 2026 Mourad Ben Abdallah
