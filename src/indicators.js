// Hides GNOME's Wi-Fi, volume and battery icons and puts them back.
// Only these are touched: VPN, microphone, camera, screen sharing, location,
// Bluetooth and airplane mode stay visible. These are private shell APIs.

// [actor, function that asks GNOME to recompute its visibility]
function targets(qs) {
    const network = qs._network;
    const output = qs._volumeOutput;
    const system = qs._system;
    return [
        [network?._primaryIndicator, () => network._client && network._syncConnectivity()],
        [output?._indicator, () => output._onControlStateChanged()],
        [system?._percentageLabel, () => system._sync()],
        [system?._indicator, () => system._sync()],
    ].filter(([actor]) => actor);
}

export class DefaultIcons {
    constructor() {
        this._hidden = [];
    }

    hide(qs) {
        for (const [actor, resync] of targets(qs)) {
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
    }
}
