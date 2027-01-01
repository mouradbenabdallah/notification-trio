import Gio from 'gi://Gio';
import Gvc from 'gi://Gvc';

import {getMixerControl} from 'resource:///org/gnome/shell/ui/status/volume.js';

// Follows the default output, using the shell's own mixer.
export class Volume {
    constructor(onChange) {
        this.value = null;
        this._onChange = onChange;
        this._sound = new Gio.Settings({schema_id: 'org.gnome.desktop.sound'});
        this._control = getMixerControl();
        this._control.connectObject(
            'state-changed', () => this._readSink(),
            'default-sink-changed', () => this._readSink(),
            this);
        this._readSink();
    }

    _readSink() {
        this._sink?.disconnectObject(this);
        this._sink = this._control.get_state() === Gvc.MixerControlState.READY
            ? this._control.get_default_sink() : null;
        this._sink?.connectObject(
            'notify::volume', () => this._sync(),
            'notify::is-muted', () => this._sync(),
            this);
        // A different device is not a volume change the user made.
        this._sync(false);
    }

    _sync(byUser = true) {
        const sink = this._sink;
        this.value = sink
            ? {level: sink.volume / this._control.get_vol_max_norm(), muted: sink.is_muted || sink.volume === 0}
            : null;
        this._onChange(byUser);
    }

    // steps is positive to raise the volume; one mouse notch is 1.
    scroll(steps) {
        const sink = this._sink;
        if (!sink)
            return;
        const norm = this._control.get_vol_max_norm();
        const max = this._sound.get_boolean('allow-volume-above-100-percent')
            ? this._control.get_vol_max_amplified() : norm;
        sink.volume = Math.round(Math.min(Math.max(sink.volume + steps * 0.06 * norm, 0), max));
        if (sink.is_muted && steps > 0)
            sink.change_is_muted(false);
        sink.push_volume();
    }

    destroy() {
        this._sink?.disconnectObject(this);
        this._control.disconnectObject(this);
        this._sink = null;
    }
}
