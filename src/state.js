// Pure helpers: no GNOME imports, so they can be unit tested.
// t is the translate function; the tests use the English text as it is.
export const LOW_BATTERY = 20;

const same = text => text;

export function wifiLevel(strength) {
    if (strength >= 65)
        return 3;
    return strength >= 30 ? 2 : 1;
}

export function isLow(battery, threshold = LOW_BATTERY) {
    return battery !== null && !battery.charging && !battery.full && battery.percent < threshold;
}

// The battery the icon should draw. A PC that is plugged in and full (or held at
// its charge limit) has nothing to say about it, so the ring goes to the volume.
export function shownBattery(battery, {rest, swap, low}) {
    const resting = battery && (battery.full || battery.holding) && !low;
    return resting && rest && !swap ? null : battery;
}

// 5400 seconds -> "1 h 30 min"
export function formatDuration(seconds, t = same) {
    const minutes = Math.round(seconds / 60);
    const h = Math.floor(minutes / 60);
    const m = minutes % 60;
    const text = [h ? t('%s h').replace('%s', h) : '', m || !h ? t('%s min').replace('%s', m) : ''];
    return text.filter(Boolean).join(' ');
}

const percent = (template, value) => template.replace('%s', Math.round(value));

function describeBattery(battery, threshold, t) {
    if (!battery)
        return t('no battery');
    let text = percent(t('battery %s percent'), battery.percent);
    if (battery.charging)
        text += `, ${t('charging')}`;
    else if (battery.full)
        text += `, ${t('full')}`;
    else if (isLow(battery, threshold))
        text += `, ${t('low')}`;
    return text;
}

function describeNetwork(net, t) {
    const limited = net.limited ? `, ${t('no internet')}` : '';
    switch (net.kind) {
    case 'wifi': {
        const signal = [t('weak signal'), t('fair signal'), t('good signal')][wifiLevel(net.strength) - 1];
        return `${['Wi-Fi', net.name].filter(Boolean).join(' ')}, ${signal}${limited}`;
    }
    case 'wired': return `${t('wired network')}${limited}`;
    case 'connecting': return t('network connecting');
    case 'off': return t('Wi-Fi off');
    case 'disconnected': return t('disconnected');
    default: return t('network unavailable');
    }
}

function describeVolume(volume, t) {
    if (!volume)
        return t('no audio output');
    if (volume.muted)
        return t('sound muted');
    return percent(t('volume %s percent'), volume.level * 100);
}

// The sentence a screen reader announces.
export function describe({battery, net, volume}, threshold = LOW_BATTERY, t = same) {
    return [describeBattery(battery, threshold, t), describeNetwork(net, t), describeVolume(volume, t)].join('; ');
}

// The lines shown in the Quick Settings menu.
export function detailLines({battery, net, headphones}, t = same) {
    const lines = [];
    if (battery) {
        let text = percent(t('Battery %s%'), battery.percent);
        if (battery.full)
            text += ` · ${t('fully charged')}`;
        else if (battery.holding)
            text += ` · ${t('plugged in, not charging')}`;
        else if (battery.seconds > 0)
            text += ` · ${t(battery.charging ? '%s until full' : '%s left').replace('%s', formatDuration(battery.seconds, t))}`;
        lines.push(text);
    }
    if (net.kind === 'wifi' && net.name)
        lines.push(t('Wi-Fi: %s').replace('%s', net.name));
    for (const device of headphones ?? [])
        lines.push(`${device.name}: ${Math.round(device.percent)}%`);
    return lines;
}
