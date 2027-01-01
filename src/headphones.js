import Gio from 'gi://Gio';
import GLib from 'gi://GLib';

const NAME = 'org.freedesktop.UPower';
const HEADSET = 17;
const HEADPHONES = 19;

// Battery of connected headphones, as UPower reports it. No polling.
export class Headphones {
    // onConnect(device) runs for headphones connected after start.
    constructor(onChange, onConnect) {
        this._onChange = onChange;
        this._onConnect = onConnect;
        this._devices = new Map();
        this._cancellable = new Gio.Cancellable();
        Gio.bus_get(Gio.BusType.SYSTEM, this._cancellable, (_source, result) => {
            try {
                this._bus = Gio.bus_get_finish(result);
            } catch {
                return;
            }
            const subscribe = (signal, callback) => this._bus.signal_subscribe(NAME, NAME, signal,
                '/org/freedesktop/UPower', null, Gio.DBusSignalFlags.NONE,
                (...args) => callback(args[5].deepUnpack()[0]));
            this._ids = [
                subscribe('DeviceAdded', path => this._add(path, true)),
                subscribe('DeviceRemoved', path => this._remove(path)),
            ];
            this._bus.call(NAME, '/org/freedesktop/UPower', NAME, 'EnumerateDevices', null,
                new GLib.VariantType('(ao)'), Gio.DBusCallFlags.NONE, -1, this._cancellable, (bus, res) => {
                    try {
                        bus.call_finish(res).deepUnpack()[0].forEach(path => this._add(path, false));
                    } catch {
                        // No UPower, or disabled meanwhile.
                    }
                });
        });
    }

    get value() {
        return [...this._devices.values()].map(d => d.info).filter(Boolean);
    }

    _add(path, isNew) {
        if (this._devices.has(path))
            return;
        const device = {announce: isNew, info: null};
        this._devices.set(path, device);
        Gio.DBusProxy.new(this._bus, Gio.DBusProxyFlags.NONE, null, NAME, path,
            `${NAME}.Device`, this._cancellable, (_source, result) => {
                try {
                    device.proxy = Gio.DBusProxy.new_finish(result);
                } catch {
                    return;
                }
                if (this._devices.get(path) !== device)
                    return;
                device.id = device.proxy.connect('g-properties-changed', () => this._read(device));
                this._read(device);
            });
    }

    _read(device) {
        const get = name => device.proxy.get_cached_property(name)?.unpack();
        const percent = get('Percentage') ?? 0;
        const found = [HEADSET, HEADPHONES].includes(get('Type')) && percent > 0;
        const before = device.info;
        device.info = found ? {name: get('Model') || 'Headphones', percent} : null;
        if (device.info && device.announce) {
            device.announce = false;
            this._onConnect(device.info);
        }
        if (before || device.info)
            this._onChange();
    }

    _remove(path) {
        const device = this._devices.get(path);
        if (!device)
            return;
        device.proxy?.disconnect(device.id);
        this._devices.delete(path);
        this._onChange();
    }

    destroy() {
        this._cancellable.cancel();
        this._ids?.forEach(id => this._bus.signal_unsubscribe(id));
        this._devices.forEach(d => d.id && d.proxy.disconnect(d.id));
        this._devices.clear();
    }
}
