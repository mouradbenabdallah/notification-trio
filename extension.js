import GLib from 'gi://GLib';

import * as Main from 'resource:///org/gnome/shell/ui/main.js';
import {Extension, gettext as _} from 'resource:///org/gnome/shell/extensions/extension.js';

import {Battery} from './src/battery.js';
import {Headphones} from './src/headphones.js';
import {TrioIndicator} from './src/icon.js';
import {DefaultIcons} from './src/indicators.js';
import {Details} from './src/menu.js';
import {Network} from './src/network.js';
import {detailLines} from './src/state.js';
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
        this._indicator = new TrioIndicator(this._settings, steps => this._volume.scroll(steps), _);
        qs.addExternalIndicator(this._indicator);

        this._details = new Details(qs);
        const update = volumeByUser => {
            // Sources report while being built, before all three exist.
            if (this._battery && this._network && this._volume && this._headphones) {
                this._indicator.update({
                    battery: this._battery.value,
                    net: this._network.value,
                    volume: this._volume.value,
                }, volumeByUser);
                this._details.update(this._settings.get_boolean('details') ? detailLines({
                    battery: this._battery.value,
                    net: this._network.value,
                    headphones: this._headphones.value,
                }, _) : []);
            }
        };
        this._battery = new Battery(() => update(false));
        this._network = new Network(() => update(false));
        this._volume = new Volume(byUser => update(byUser));
        this._headphones = new Headphones(() => update(false), device => {
            if (this._settings.get_boolean('headphones'))
                this._indicator.announceHeadphones(device.percent);
        });
        this._settings.connectObject('changed', () => update(false), this);
        update(false);

        this._icons = new DefaultIcons();
        this._icons.hide(qs);
    }

    disable() {
        if (this._waitId)
            GLib.source_remove(this._waitId);
        this._waitId = 0;
        this._icons?.restore();
        this._settings?.disconnectObject(this);
        this._headphones?.destroy();
        this._details?.destroy();
        this._battery?.destroy();
        this._network?.destroy();
        this._volume?.destroy();
        this._indicator?.destroy();
        this._icons = this._battery = this._network = this._volume = this._indicator = null;
        this._headphones = this._details = this._settings = null;
    }
}
