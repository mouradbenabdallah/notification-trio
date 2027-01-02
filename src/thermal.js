import Gio from 'gi://Gio';
import GLib from 'gi://GLib';

const SECONDS = 20;
const CPU_SENSORS = ['coretemp', 'k10temp', 'zenpower', 'cpu_thermal'];

function read(path) {
    return new Promise(resolve => {
        Gio.File.new_for_path(path).load_contents_async(null, (file, result) => {
            try {
                resolve(new TextDecoder().decode(file.load_contents_finish(result)[1]).trim());
            } catch {
                resolve(null);
            }
        });
    });
}

function list(path) {
    return new Promise(resolve => {
        Gio.File.new_for_path(path).enumerate_children_async('standard::name',
            Gio.FileQueryInfoFlags.NONE, GLib.PRIORITY_DEFAULT, null, (dir, result) => {
                try {
                    const children = dir.enumerate_children_finish(result);
                    const names = [];
                    let info;
                    while ((info = children.next_file(null)))
                        names.push(info.get_name());
                    resolve(names);
                } catch {
                    resolve([]);
                }
            });
    });
}

// The processor temperature. There is no signal for it, so this is the one thing
// that is read on a timer, and only while the warning is switched on.
export class Thermal {
    constructor(onChange) {
        this.celsius = null;
        this.root = '/sys/class';
        this._onChange = onChange;
        this._timer = 0;
    }

    setEnabled(enabled) {
        if (enabled && !this._timer) {
            this._timer = GLib.timeout_add_seconds(GLib.PRIORITY_LOW, SECONDS, () => {
                this.check();
                return GLib.SOURCE_CONTINUE;
            });
            this.check();
        } else if (!enabled && this._timer) {
            GLib.source_remove(this._timer);
            this._timer = 0;
            this.celsius = null;
        }
    }

    async _sensor() {
        for (const name of await list(`${this.root}/hwmon`)) {
            if (CPU_SENSORS.includes(await read(`${this.root}/hwmon/${name}/name`)))
                return `${this.root}/hwmon/${name}/temp1_input`;
        }
        for (const name of await list(`${this.root}/thermal`)) {
            const type = await read(`${this.root}/thermal/${name}/type`);
            if (type === 'x86_pkg_temp' || type?.startsWith('cpu'))
                return `${this.root}/thermal/${name}/temp`;
        }
        return null;
    }

    async check() {
        this._path ??= await this._sensor();
        const text = this._path && await read(this._path);
        const celsius = text ? Number(text) / 1000 : null;
        if (this._timer && celsius !== this.celsius) {
            this.celsius = celsius;
            this._onChange();
        }
    }

    destroy() {
        this.setEnabled(false);
    }
}
