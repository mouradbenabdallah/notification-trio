import Gio from 'gi://Gio';
import GLib from 'gi://GLib';

const NAME = 'org.freedesktop.PackageKit';
const PATH = '/org/freedesktop/PackageKit';
const INFO_BLOCKED = 9; // PackageKit: an update that cannot be installed

// How many updates PackageKit already knows about. It never refreshes the package
// lists itself; it only asks again when PackageKit says they changed.
export class Updates {
    constructor(onChange) {
        this.count = 0;
        this._onChange = onChange;
        this._subscriptions = [];
        this._transaction = [];
    }

    setEnabled(enabled) {
        if (enabled === Boolean(this._cancellable))
            return;
        if (enabled) {
            this._cancellable = new Gio.Cancellable();
            Gio.bus_get(Gio.BusType.SYSTEM, this._cancellable, (_source, result) => {
                try {
                    this._bus = Gio.bus_get_finish(result);
                } catch {
                    return;
                }
                this._subscriptions.push(this._bus.signal_subscribe(NAME, NAME, 'UpdatesChanged',
                    PATH, null, Gio.DBusSignalFlags.NONE, () => this._query()));
                this._query();
            });
        } else {
            this._cancellable.cancel();
            this._cancellable = null;
            this._finish();
            this._subscriptions.forEach(id => this._bus.signal_unsubscribe(id));
            this._subscriptions = [];
            this.count = 0;
        }
    }

    _query() {
        this._bus.call(NAME, PATH, NAME, 'CreateTransaction', null, new GLib.VariantType('(o)'),
            Gio.DBusCallFlags.NONE, -1, this._cancellable, (bus, result) => {
                let path;
                try {
                    [path] = bus.call_finish(result).deepUnpack();
                } catch {
                    return; // no PackageKit
                }
                this._finish();
                let count = 0;
                const on = (signal, callback) => bus.signal_subscribe(NAME, `${NAME}.Transaction`,
                    signal, path, null, Gio.DBusSignalFlags.NONE, (...args) => callback(args[5].deepUnpack()));
                this._transaction = [
                    on('Package', ([info]) => {
                        if ((info & 0xffff) !== INFO_BLOCKED)
                            count++;
                    }),
                    on('Finished', () => {
                        this._finish();
                        if (count !== this.count) {
                            this.count = count;
                            this._onChange();
                        }
                    }),
                ];
                bus.call(NAME, path, `${NAME}.Transaction`, 'GetUpdates', new GLib.Variant('(t)', [0]),
                    null, Gio.DBusCallFlags.NONE, -1, this._cancellable, null);
            });
    }

    _finish() {
        this._transaction.forEach(id => this._bus.signal_unsubscribe(id));
        this._transaction = [];
    }

    destroy() {
        this.setEnabled(false);
    }
}
