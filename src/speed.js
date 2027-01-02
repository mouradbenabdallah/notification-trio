import Gio from 'gi://Gio';
import GLib from 'gi://GLib';

import {networkBytes} from './state.js';

// Download and upload speed. Measured only while the menu is open.
export class Speed {
    constructor(onChange) {
        this.value = null;
        this._onChange = onChange;
        this._timer = 0;
    }

    setRunning(running) {
        if (running && !this._timer) {
            this._last = null;
            this._sample();
            this._timer = GLib.timeout_add(GLib.PRIORITY_DEFAULT, 1000, () => {
                this._sample();
                return GLib.SOURCE_CONTINUE;
            });
        } else if (!running && this._timer) {
            GLib.source_remove(this._timer);
            this._timer = 0;
            this.value = null;
        }
    }

    _sample() {
        Gio.File.new_for_path('/proc/net/dev').load_contents_async(null, (file, result) => {
            let bytes;
            try {
                bytes = networkBytes(new TextDecoder().decode(file.load_contents_finish(result)[1]));
            } catch {
                return;
            }
            if (!this._timer)
                return;
            const now = GLib.get_monotonic_time() / 1e6;
            if (this._last) {
                const seconds = now - this._last.now;
                this.value = {
                    down: Math.max(bytes.down - this._last.bytes.down, 0) / seconds,
                    up: Math.max(bytes.up - this._last.bytes.up, 0) / seconds,
                };
                this._onChange();
            }
            this._last = {now, bytes};
        });
    }

    destroy() {
        this.setRunning(false);
    }
}
