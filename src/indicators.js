// Hides GNOME's Wi-Fi, volume and battery icons and puts them back.
// Only these are touched: VPN, microphone, camera, screen sharing, location,
// Bluetooth and airplane mode stay visible. These are private shell APIs.

// [part, actor, function that asks GNOME to recompute its visibility]
function targets(qs) {
    const network = qs._network;
    const output = qs._volumeOutput;
    const system = qs._system;
    return [
        ['network', network?._primaryIndicator, () => network._client && network._syncConnectivity()],
        ['volume', output?._indicator, () => output._onControlStateChanged()],
        ['battery', system?._percentageLabel, () => system._sync()],
        ['battery', system?._indicator, () => system._sync()],
    ].filter(([, actor]) => actor);
}

export class DefaultIcons {
    constructor() {
        this._hidden = [];
    }

    // parts: Set of 'network', 'volume', 'battery' whose GNOME icon to hide.
    hide(qs, parts) {
        const key = [...parts].join();
        if (key === this._key)
            return;
        this.restore();
        this._key = key;
        for (const [part, actor, resync] of targets(qs)) {
            if (!parts.has(part))
                continue;
            const entry = {actor, resync, visible: actor.visible};
            // GNOME shows the icons again after state changes.
            entry.id = actor.connect('notify::visible', () => {
                if (actor.visible)
                    actor.hide();
            });
            actor.hide();
            this._hidden.push(entry);
        }
    }

    restore() {
        for (const {actor, id, visible, resync} of this._hidden) {
            actor.disconnect(id);
            actor.visible = visible;
            // The saved value can be stale, so let GNOME decide again.
            try {
                resync();
            } catch (e) {
                console.warn(`[status-trio] could not resync an icon: ${e.message}`);
            }
        }
        this._hidden = [];
        this._key = null;
    }
}
