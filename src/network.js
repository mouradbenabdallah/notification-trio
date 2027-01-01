import Gio from 'gi://Gio';
import NM from 'gi://NM';

const WIFI = '802-11-wireless';
const WIRED = '802-3-ethernet';

// Watches NetworkManager asynchronously. VPN keeps GNOME's own icon, so this
// reports the connection underneath it.
export class Network {
    constructor(onChange) {
        this.value = {kind: 'unavailable'};
        this._onChange = onChange;
        this._cancellable = new Gio.Cancellable();
        NM.Client.new_async(this._cancellable, (_source, result) => {
            try {
                this._client = NM.Client.new_finish(result);
            } catch (e) {
                if (!e.matches(Gio.IOErrorEnum, Gio.IOErrorEnum.CANCELLED))
                    console.warn(`[status-trio] no NetworkManager: ${e.message}`);
                return;
            }
            const sync = () => this._sync();
            this._client.connectObject(
                'notify::nm-running', sync,
                'notify::state', sync,
                'notify::connectivity', sync,
                'notify::primary-connection', sync,
                'notify::activating-connection', sync,
                'notify::active-connections', sync,
                'notify::wireless-enabled', sync,
                'notify::wireless-hardware-enabled', sync,
                'device-added', sync,
                'device-removed', sync,
                this);
            this._sync();
        });
    }

    _mainConnection() {
        const usable = c => c && [WIFI, WIRED].includes(c.get_connection_type());
        const client = this._client;
        return [client.get_primary_connection(), ...client.get_active_connections(),
            client.get_activating_connection()].find(usable) ?? null;
    }

    // Follow the connection, its device and its access point.
    _watch(objects) {
        this._watched?.forEach(([object]) => object.disconnectObject(this));
        this._watched = objects.filter(([object]) => object);
        this._watched.forEach(([object, signal]) =>
            object.connectObject(signal, () => this._sync(), this));
    }

    _sync() {
        const client = this._client;
        const connection = client.get_nm_running() ? this._mainConnection() : null;
        const device = connection?.get_devices()[0] ?? null;
        const wifi = connection?.get_connection_type() === WIFI;
        const ap = wifi ? device?.get_active_access_point() ?? null : null;
        this._watch([
            [connection, 'notify::state'],
            [device, 'notify::state'],
            [wifi ? device : null, 'notify::active-access-point'],
            [ap, 'notify::strength'],
        ]);

        const limited = [NM.ConnectivityState.PORTAL, NM.ConnectivityState.LIMITED]
            .includes(client.get_connectivity());
        const hasWifi = client.get_devices().some(d => d.get_device_type() === NM.DeviceType.WIFI);
        let value;
        if (!client.get_nm_running())
            value = {kind: 'unavailable'};
        else if (connection?.get_state() === NM.ActiveConnectionState.ACTIVATING)
            value = {kind: 'connecting'};
        else if (connection && wifi)
            value = {kind: 'wifi', strength: ap?.get_strength() ?? 0, name: connection.get_id(), limited};
        else if (connection)
            value = {kind: 'wired', limited};
        else if (hasWifi && !(client.wireless_enabled && client.wireless_hardware_enabled))
            value = {kind: 'off'};
        else
            value = {kind: 'disconnected'};

        this.value = value;
        this._onChange();
    }

    destroy() {
        this._cancellable.cancel();
        this._watch([]);
        this._client?.disconnectObject(this);
        this._client = null;
    }
}
