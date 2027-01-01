import GLib from 'gi://GLib';

import * as Main from 'resource:///org/gnome/shell/ui/main.js';
import {Extension} from 'resource:///org/gnome/shell/extensions/extension.js';

import {Battery} from './src/battery.js';
import {TrioIndicator} from './src/icon.js';
import {DefaultIcons} from './src/indicators.js';
import {Network} from './src/network.js';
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

        this._indicator = new TrioIndicator(this.getSettings(), steps => this._volume.scroll(steps));
        qs.addExternalIndicator(this._indicator);

        const update = volumeByUser => {
            // Sources report while being built, before all three exist.
            if (this._battery && this._network && this._volume) {
                this._indicator.update({
                    battery: this._battery.value,
                    net: this._network.value,
                    volume: this._volume.value,
                }, volumeByUser);
            }
        };
        this._battery = new Battery(() => update(false));
        this._network = new Network(() => update(false));
        this._volume = new Volume(byUser => update(byUser));
        update(false);

        this._icons = new DefaultIcons();
        this._icons.hide(qs);
    }

    disable() {
        if (this._waitId)
            GLib.source_remove(this._waitId);
        this._waitId = 0;
        this._icons?.restore();
        this._battery?.destroy();
        this._network?.destroy();
        this._volume?.destroy();
        this._indicator?.destroy();
        this._icons = this._battery = this._network = this._volume = this._indicator = null;
    }
}
