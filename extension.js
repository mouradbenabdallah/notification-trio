import Gio from 'gi://Gio';
import GLib from 'gi://GLib';
import St from 'gi://St';

import * as Main from 'resource:///org/gnome/shell/ui/main.js';
import {Extension, gettext as _} from 'resource:///org/gnome/shell/extensions/extension.js';

import {Battery} from './src/battery.js';
import {Devices} from './src/devices.js';
import {TrioIndicator} from './src/icon.js';
import {DefaultIcons} from './src/indicators.js';
import {Panel} from './src/menu.js';
import {Network} from './src/network.js';
import {Speed} from './src/speed.js';
import {detailLines} from './src/state.js';
import {Thermal} from './src/thermal.js';
import {Updates} from './src/updates.js';
import {Volume} from './src/volume.js';

export default class StatusTrioExtension extends Extension {
    enable() {
        this._waitId = 0;
        this._start(50);
    }

    // At login the shell builds Quick Settings asynchronously.
    _start(attempts) {
        const qs = Main.panel.statusArea.quickSettings;
        if (!qs?._system) {
            if (attempts > 0) {
                this._waitId = GLib.timeout_add(GLib.PRIORITY_DEFAULT, 100, () => {
                    this._waitId = 0;
                    this._start(attempts - 1);
                    return GLib.SOURCE_REMOVE;
                });
            } else {
                console.warn('[status-trio] Quick Settings not found, doing nothing');
            }
            return;
        }

        this._settings = this.getSettings();
        const on = key => this._settings.get_boolean(key);
        const update = volumeByUser => this._update(volumeByUser);
        const refresh = () => update(false);

        this._indicator = new TrioIndicator(this._settings, {
            onScroll: steps => on('scroll-volume') && this._volume.scroll(steps),
            onMiddleClick: () => this._volume.toggleMute(),
        }, _);
        qs.addExternalIndicator(this._indicator);
        this._panel = new Panel(qs, {
            setOutput: id => this._volume.setOutput(id),
            openSettings: () => {
                qs.menu.close();
                this.openPreferences();
            },
        }, _);
        this._icons = new DefaultIcons();

        this._notifications = new Gio.Settings({schema_id: 'org.gnome.desktop.notifications'});
        this._notifications.connectObject('changed::show-banners', refresh, this);
        this._battery = new Battery(refresh);
        this._network = new Network(refresh);
        this._volume = new Volume(update);
        this._devices = new Devices(refresh, device => {
            if (on('headphones') && device.kind === 'headphones')
                this._indicator.announceHeadphones(device.percent);
        });
        this._thermal = new Thermal(refresh);
        this._updates = new Updates(refresh);
        this._speed = new Speed(refresh);
        qs.menu.connectObject('open-state-changed', (_menu, open) => {
            this._speed.setRunning(open && on('network-speed'));
            if (open && on('animations') && St.Settings.get().enable_animations)
                this._panel.animateIn();
            update(false);
        }, this);
        this._qs = qs;
        this._settings.connectObject('changed', refresh, this);
        this._ready = true;
        update(false);
    }

    _update(volumeByUser) {
        // Sources report while being built, before all of them exist.
        if (!this._ready)
            return;
        const on = key => this._settings.get_boolean(key);
        this._thermal.setEnabled(on('temperature-warning'));
        this._updates.setEnabled(on('updates-mark'));
        this._icons.hide(this._qs, new Set(on('hide-gnome-icons')
            ? ['network', 'volume', 'battery'].filter(part => on(`show-${part}`)) : []));

        let battery = this._battery.value;
        if (battery?.ups && !on('ups'))
            battery = null;
        const celsius = this._thermal.celsius;
        // Once hot, stay marked until it has cooled a few degrees.
        this._hot = celsius !== null &&
            celsius >= this._settings.get_int('temperature-limit') - (this._hot ? 3 : 0);
        const notices = {
            hot: this._hot ? celsius : 0,
            micMuted: on('mic-mark') && this._volume.micMuted,
            dnd: on('dnd-mark') && !this._notifications.get_boolean('show-banners'),
            updates: this._updates.count,
        };
        this._indicator.setNotices(notices);
        this._indicator.update({battery, net: this._network.value, volume: this._volume.value}, volumeByUser);

        const {outputs} = this._volume;
        const details = on('details');
        this._panel.update({
            lines: details ? detailLines({
                battery,
                net: this._network.value,
                devices: this._devices.value.filter(d => d.kind === 'headphones' || on('peripherals')),
                output: on('output-name') ? outputs.find(o => o.active)?.name : null,
                speed: this._speed.value,
                notices,
            }, _) : [],
            outputs: on('output-switcher') && outputs.length > 1 ? outputs : [],
            settingsButton: on('settings-button'),
        });
    }

    disable() {
        if (this._waitId)
            GLib.source_remove(this._waitId);
        this._waitId = 0;
        this._ready = false;
        this._icons?.restore();
        this._settings?.disconnectObject(this);
        this._notifications?.disconnectObject(this);
        this._qs?.menu.disconnectObject(this);
        for (const part of [this._speed, this._updates, this._thermal, this._devices, this._panel,
            this._battery, this._network, this._volume, this._indicator])
            part?.destroy();
        this._speed = this._updates = this._thermal = this._devices = this._panel = null;
        this._battery = this._network = this._volume = this._indicator = null;
        this._icons = this._notifications = this._settings = this._qs = null;
        this._hot = false;
    }
}
