# The default indicators (card 2.1)

Read from the GNOME Shell 46 sources (`ui/panel.js`, `ui/status/*.js`).
All are under `Main.panel.statusArea.quickSettings`. **These are private APIs**
and can change in any release; check them again for each new version.

| Icon | Object | Hidden |
|---|---|---|
| Wi-Fi / Ethernet | `_network._primaryIndicator` | yes |
| VPN | `_network._vpnIndicator` | no |
| Volume | `_volumeOutput._indicator` | yes |
| Microphone | `_volumeInput._indicator` | no |
| Battery (or power symbol) | `_system._indicator` | yes |
| Battery percentage | `_system._percentageLabel` | yes |

Camera, screen sharing and location are separate indicators and are never touched.
