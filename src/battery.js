import Gio from 'gi://Gio';

const CHARGING = 1;
const FULL = 4;
const UPS = 3;
const PENDING_CHARGE = 5; // plugged in, held at a charge limit

// Watches UPower's DisplayDevice. No polling.
export class Battery {
    constructor(onChange) {
        this.value = null;
        this._onChange = onChange;
        this._cancellable = new Gio.Cancellable();
        Gio.DBusProxy.new_for_bus(Gio.BusType.SYSTEM, Gio.DBusProxyFlags.NONE, null,
            'org.freedesktop.UPower', '/org/freedesktop/UPower/devices/DisplayDevice',
            'org.freedesktop.UPower.Device', this._cancellable, (_source, result) => {
                try {
                    this._proxy = Gio.DBusProxy.new_for_bus_finish(result);
                } catch (e) {
                    if (!e.matches(Gio.IOErrorEnum, Gio.IOErrorEnum.CANCELLED))
                        console.warn(`[status-trio] no UPower: ${e.message}`);
                    return;
                }
                this._ids = [
                    this._proxy.connect('g-properties-changed', () => this._sync()),
                    this._proxy.connect('notify::g-name-owner', () => this._sync()),
                ];
                this._sync();
            });
    }

    _get(name) {
        return this._proxy.get_cached_property(name)?.unpack();
    }

    _sync() {
        const state = this._get('State');
        this.value = this._proxy.g_name_owner && this._get('IsPresent')
            ? {percent: this._get('Percentage') ?? 0, charging: state === CHARGING, full: state === FULL,
                ups: this._get('Type') === UPS,
                holding: state === PENDING_CHARGE,
                seconds: this._get(state === CHARGING ? 'TimeToFull' : 'TimeToEmpty') ?? 0}
            : null;
        this._onChange();
    }

    destroy() {
        this._cancellable.cancel();
        this._ids?.forEach(id => this._proxy.disconnect(id));
        this._proxy = null;
    }
}
