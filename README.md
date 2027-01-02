<div align="center">

<img src="docs/banner.svg" width="100%" alt="Status Trio: Wi-Fi, battery and volume in one animated GNOME top-bar icon.">

**Three top-bar icons become one.**<br>
Status Trio is a free GNOME Shell extension that shows your network, battery and volume in a single animated icon.

[![Lint and tests](https://github.com/mouradbenabdallah/notification-trio/actions/workflows/lint.yml/badge.svg)](https://github.com/mouradbenabdallah/notification-trio/actions/workflows/lint.yml)
[![License](https://img.shields.io/github/license/mouradbenabdallah/notification-trio?color=0a7d3b)](LICENSE)
[![GNOME Shell](https://img.shields.io/badge/GNOME_Shell-46_%7C_49--51-4a86cf?logo=gnome&logoColor=white)](#install)
![Status](https://img.shields.io/badge/status-in%20development-orange)
[![Stars](https://img.shields.io/github/stars/mouradbenabdallah/notification-trio?style=flat&color=8957e5)](https://github.com/mouradbenabdallah/notification-trio/stargazers)

[**Features**](#features) &nbsp;&middot;&nbsp; [**Install**](#install) &nbsp;&middot;&nbsp; [**Use**](#use) &nbsp;&middot;&nbsp; [**Contribute**](#contributing) &nbsp;&middot;&nbsp; [**Contact**](#contact)

</div>

> [!IMPORTANT]
> Early development: nothing is released yet. The automated tests pass on GNOME Shell 46, 49, 50 and 51,
> in a headless test shell on Ubuntu with simulated battery and network. It has **not yet been tried on
> Fedora or on real hardware**.

<p align="center"><img src="docs/line.svg" width="100%" height="4" alt=""></p>

## See it move

<div align="center">
<img src="docs/demo.gif" width="128" alt="The icon in the top bar while the charger is plugged in, the volume changes, the battery gets full and then low.">
<br><sub>The real icon, enlarged, recorded in a headless GNOME Shell with a simulated battery</sub>
</div>

## One icon, all the states

<img src="docs/states.svg" width="100%" alt="The icon while charging, connecting, changing volume, low, muted and with Wi-Fi off.">

| Part of the icon | Shows |
| :--- | :--- |
| **Outer ring** | Battery level: green when plugged in, red when low. **Volume** on a desktop PC |
| **Centre** | Wi-Fi strength, Ethernet, connecting, off, disconnected, no internet |
| **Top** | The percentage, a bolt while charging, a plug when plugged in |
| **Bottom dots** | Volume, while the ring shows the battery. A cross when muted |

<p align="center"><img src="docs/line.svg" width="100%" height="4" alt=""></p>

## Features

- **Made for PCs:** a desktop gets the volume on the big ring; a plugged-in laptop can too
- **Live** battery, network and volume
- **Mouse:** scroll to change the volume, middle-click to mute, click for Quick Settings
- **Marks on the icon:** computer running hot, microphone muted, Do Not Disturb, updates waiting
- **In Quick Settings:** battery and time left, Wi-Fi name, network speed, sound output and switching,
  mouse, keyboard and headphone batteries
- **UPS:** a desktop's backup battery shows like a battery
- **Animations:** draws itself in, charging flow, a light running round the ring, Wi-Fi wave, popping
  bolt and plug, shake on mute, growth under the pointer, and the menu sliding in
- **Your choice:** every feature has a switch, plus icon size, ring thickness and colours
- **Safe to remove:** disabling it brings GNOME's icons back
- **Privacy first:** microphone, camera, screen sharing, location and VPN icons stay visible
- **Accessible:** a spoken description, and no warning relies on colour alone
- **English, French and Arabic**

<div align="center">
<img src="docs/quick-settings.png" width="414" alt="Quick Settings with battery, network speed, sound outputs and a Status Trio settings button.">
</div>

<p align="center"><img src="docs/line.svg" width="100%" height="4" alt=""></p>

## Install

There is no release yet, so install it from the source:

```bash
git clone https://github.com/mouradbenabdallah/notification-trio.git
cd notification-trio
tools/pack.sh
gnome-extensions install --force status-trio@mouradbenabdallah.shell-extension.zip
```

Log out and back in, then:

```bash
gnome-extensions enable status-trio@mouradbenabdallah
```

<details>
<summary><b>Remove it</b></summary>
<br>

```bash
gnome-extensions uninstall status-trio@mouradbenabdallah
```

</details>

<details>
<summary><b>Something went wrong</b></summary>
<br>

From a terminal or a text console (Ctrl+Alt+F3):

```bash
gnome-extensions disable status-trio@mouradbenabdallah
journalctl -o cat /usr/bin/gnome-shell | grep -i status-trio
```

</details>

## Use

| Action | Result |
| :--- | :--- |
| Scroll on the icon | Volume up or down |
| Middle-click the icon | Mute or unmute |
| Click the icon | GNOME's Quick Settings |
| **Status Trio settings** in Quick Settings | All the settings |

<p align="center"><img src="docs/line.svg" width="100%" height="4" alt=""></p>

## Contributing

Everybody is welcome, beginners too. [CONTRIBUTING.md](CONTRIBUTING.md) explains how to test without
touching your own session and which file does what. Good first contributions:

- Try it on your Fedora or GNOME version and report what happens
- Check it with a screen reader or high contrast
- Check the French and Arabic translations in `po/`

Please follow the [code of conduct](CODE_OF_CONDUCT.md) and report security problems
[privately](SECURITY.md).

## Contact

[![Open an issue](https://img.shields.io/badge/GitHub-Open_an_issue-2da44e?style=for-the-badge&logo=github&logoColor=white)](https://github.com/mouradbenabdallah/notification-trio/issues/new/choose)
![Discord: bllobbby](https://img.shields.io/badge/Discord-bllobbby-5865f2?style=for-the-badge&logo=discord&logoColor=white)

<p align="center"><img src="docs/line.svg" width="100%" height="4" alt=""></p>

## Credits and license

Inspired by [Status Trio](https://github.com/lingyired/status-trio) for macOS by lingyired. This is an
independent project with its own code and artwork, not affiliated with that project, Apple or GNOME.

[MIT](LICENSE) © 2026 Mourad Ben Abdallah
