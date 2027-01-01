// Pure helpers: no GNOME imports, so they can be unit tested.
export const LOW_BATTERY = 20;

export function wifiLevel(strength) {
    if (strength >= 65)
        return 3;
    return strength >= 30 ? 2 : 1;
}

export function isLow(battery) {
    return battery !== null && !battery.charging && !battery.full && battery.percent < LOW_BATTERY;
}

function describeBattery(battery) {
    if (!battery)
        return 'no battery';
    let text = `battery ${Math.round(battery.percent)} percent`;
    if (battery.charging)
        text += ', charging';
    else if (battery.full)
        text += ', full';
    else if (isLow(battery))
        text += ', low';
    return text;
}

function describeNetwork(net) {
    const limited = net.limited ? ', no internet' : '';
    switch (net.kind) {
    case 'wifi': {
        const name = net.name ? ` ${net.name}` : '';
        return `Wi-Fi${name}, signal ${['weak', 'fair', 'good'][wifiLevel(net.strength) - 1]}${limited}`;
    }
    case 'wired': return `wired network${limited}`;
    case 'connecting': return 'network connecting';
    case 'off': return 'Wi-Fi off';
    case 'disconnected': return 'disconnected';
    default: return 'network unavailable';
    }
}

function describeVolume(volume) {
    if (!volume)
        return 'no audio output';
    if (volume.muted)
        return 'sound muted';
    return `volume ${Math.round(volume.level * 100)} percent`;
}

// The sentence a screen reader announces.
export function describe({battery, net, volume}) {
    return [describeBattery(battery), describeNetwork(net), describeVolume(volume)].join('; ');
}
