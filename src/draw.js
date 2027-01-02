// The icon, drawn with plain Cairo.
// Outer ring: battery. Centre: network. Arc in the bottom gap: volume.
// The battery and the volume can swap places.
const RAD = Math.PI / 180;
const DIM = 0.3;

function source(cr, [r, g, b], alpha = 1) {
    cr.setSourceRGBA(r, g, b, alpha);
}

function arc(cr, x, y, radius, from, to) {
    cr.newSubPath();
    cr.arc(x, y, radius, from * RAD, to * RAD);
    cr.stroke();
}

function line(cr, ...points) {
    cr.moveTo(points[0], points[1]);
    for (let i = 2; i < points.length; i += 2)
        cr.lineTo(points[i], points[i + 1]);
    cr.stroke();
}

// The ring runs from 150 to 390 degrees, optionally split at the top to fit a
// marker. from and to are shares of the visible ring, 0 to 1.
function ringSegments(split) {
    return split ? [[150, 240], [300, 390]] : [[150, 390]];
}

function ringArc(cr, c, radius, split, from, to) {
    const segments = ringSegments(split);
    const total = segments.reduce((sum, [a, b]) => sum + b - a, 0);
    let passed = 0;
    for (const [start, end] of segments) {
        const a = Math.max(from * total - passed, 0);
        const b = Math.min(to * total - passed, end - start);
        if (b > a)
            arc(cr, c, c, radius, start + a, start + b);
        passed += end - start;
    }
}

function ringPoint(c, radius, split, fraction) {
    const segments = ringSegments(split);
    let left = fraction * segments.reduce((sum, [a, b]) => sum + b - a, 0);
    let angle = segments[segments.length - 1][1];
    for (const [start, end] of segments) {
        if (left <= end - start) {
            angle = start + left;
            break;
        }
        left -= end - start;
    }
    return [c + radius * Math.cos(angle * RAD), c + radius * Math.sin(angle * RAD)];
}

function dot(cr, [x, y], radius) {
    cr.newSubPath();
    cr.arc(x, y, radius, 0, 2 * Math.PI);
    cr.fill();
}

// The highlight flowing towards the battery level, then one heartbeat.
function drawChargingEffect(cr, c, radius, width, level, {head, beat}, color) {
    const bright = color.map(v => v + (1 - v) * 0.65);
    const position = head * level;
    const tail = Math.min(0.32, 0.78 * level);
    const fade = beat === null ? 1 : 1 - beat;
    cr.setLineWidth(width);
    // Three short arcs of rising opacity read as a soft tail.
    for (let i = 0; i < 3; i++) {
        source(cr, bright, fade * (i + 1) / 3);
        ringArc(cr, c, radius, true,
            Math.max(position - tail * (3 - i) / 3, 0), Math.max(position - tail * (2 - i) / 3, 0));
    }
    const point = ringPoint(c, radius, true, position);
    source(cr, bright, fade);
    dot(cr, point, width * 0.55);
    if (beat !== null) {
        const pulse = Math.sin(Math.PI * beat);
        source(cr, bright, pulse * 0.8);
        dot(cr, point, width * 0.95 * (1 + 0.55 * (1 - pulse)));
    }
}

// Ring thickness as a share of the icon size; set by drawIcon.
let thickness = 0.1;

function geometry(s) {
    const width = s * thickness;
    return {c: s / 2, width, radius: s / 2 - width / 2 - s * 0.03};
}

// What a gauge shows, wherever it is drawn.
function batteryGauge(battery, colors) {
    if (!battery)
        return null;
    let color = colors.fg;
    if (battery.charging)
        color = colors.charging;
    else if (battery.low)
        color = colors.low;
    return {level: battery.level, color, effect: battery.charging ? battery.effect : null};
}

function volumeGauge(volume, colors) {
    return volume && {level: Math.min(volume.level, 1), color: colors.fg, muted: volume.muted};
}

function drawRing(cr, s, gauge, marker, colors) {
    const {c, width, radius} = geometry(s);
    cr.setLineWidth(width);
    // A muted volume on the ring is a dashed, empty ring.
    if (gauge.muted)
        cr.setDash([width * 0.2, width * 2.2], 0);
    source(cr, colors.fg, gauge.muted ? 0.6 : DIM);
    ringArc(cr, c, radius, marker, 0, 1);
    cr.setDash([], 0);
    if (gauge.muted)
        return;
    source(cr, gauge.color);
    ringArc(cr, c, radius, marker, 0, gauge.level);
    if (gauge.effect)
        drawChargingEffect(cr, c, radius, width, gauge.level, gauge.effect, gauge.color);
}

function drawBottom(cr, s, gauge, colors) {
    const {c, width, radius} = geometry(s);
    cr.setLineWidth(width);
    if (gauge.muted) {
        source(cr, colors.fg);
        const y = c + radius - s * 0.06;
        const d = s * 0.08;
        line(cr, c - d, y - d, c + d, y + d);
        line(cr, c - d, y + d, c + d, y - d);
        return;
    }
    source(cr, colors.fg, DIM);
    arc(cr, c, c, radius, 65, 115);
    source(cr, gauge.color);
    if (gauge.level > 0)
        arc(cr, c, c, radius, 115 - 50 * gauge.level, 115);
}

// The bolt or "!" at the top. A shape, so colour is not the only signal.
function drawMarker(cr, s, battery, ringLevel, colors) {
    const {c, width} = geometry(s);
    const color = battery.charging ? colors.charging : colors.low;
    if (!battery.charging) {
        source(cr, color);
        cr.setLineWidth(width);
        line(cr, c, s * 0.05, c, s * 0.12);
        cr.rectangle(c - width / 2, s * 0.21, width, width);
        cr.fill();
        return;
    }
    // The bolt swells as the highlight passes under the gap.
    const effect = ringLevel === null ? null : battery.effect;
    const near = effect && effect.beat === null
        ? Math.max(1 - Math.abs(effect.head * ringLevel - 0.5) / 0.15, 0) : 0;
    cr.save();
    cr.translate(c, s * 0.155);
    cr.scale(1 + 0.2 * near, 1 + 0.2 * near);
    cr.translate(-c, -s * 0.155);
    source(cr, color.map(v => v + (1 - v) * 0.65 * near));
    cr.moveTo(s * 0.56, 0);
    cr.lineTo(s * 0.40, s * 0.17);
    cr.lineTo(s * 0.49, s * 0.17);
    cr.lineTo(s * 0.44, s * 0.31);
    cr.lineTo(s * 0.61, s * 0.12);
    cr.lineTo(s * 0.51, s * 0.12);
    cr.closePath();
    cr.fill();
    cr.restore();
}

function drawHeadphones(cr, s, alpha, colors) {
    source(cr, colors.fg, alpha);
    cr.setLineWidth(s * 0.05);
    arc(cr, s / 2, s * 0.36, s * 0.13, 180, 360);
    line(cr, s * 0.37, s * 0.36, s * 0.37, s * 0.42);
    line(cr, s * 0.63, s * 0.36, s * 0.63, s * 0.42);
}

function drawWifi(cr, x, y, unit, net, colors) {
    const lit = {wifi: net.level, connecting: net.phase}[net.kind] ?? 0;
    source(cr, colors.fg, lit >= 1 ? 1 : DIM);
    cr.newSubPath();
    cr.arc(x, y, unit * 0.075, 0, 2 * Math.PI);
    cr.fill();
    cr.setLineWidth(unit * 0.085);
    [0.19, 0.34].forEach((radius, i) => {
        source(cr, colors.fg, lit >= i + 2 ? 1 : DIM);
        arc(cr, x, y, unit * radius, 225, 315);
    });
    if (net.kind === 'off') {
        source(cr, colors.fg);
        line(cr, x - unit * 0.22, y - unit * 0.36, x + unit * 0.22, y + unit * 0.05);
    }
}

function drawWired(cr, x, y, unit, colors) {
    // A screen with a stand, like GNOME's wired symbol.
    source(cr, colors.fg);
    cr.setLineWidth(unit * 0.075);
    cr.rectangle(x - unit * 0.2, y - unit * 0.34, unit * 0.4, unit * 0.25);
    cr.stroke();
    line(cr, x, y - unit * 0.09, x, y + unit * 0.02);
    line(cr, x - unit * 0.14, y + unit * 0.04, x + unit * 0.14, y + unit * 0.04);
}

function drawNetwork(cr, s, net, big, colors) {
    const unit = big ? s * 1.4 : s;
    const x = s / 2;
    const y = s / 2 + unit * 0.13;
    if (net.kind === 'wired')
        drawWired(cr, x, y, unit, colors);
    else
        drawWifi(cr, x, y, unit, net, colors);
    if (net.limited) {
        source(cr, colors.fg);
        cr.setLineWidth(s * 0.08);
        line(cr, x + s * 0.23, y - s * 0.13, x + s * 0.23, y);
        cr.rectangle(x + s * 0.19, y + s * 0.04, s * 0.08, s * 0.08);
        cr.fill();
    }
}

function drawNumber(cr, s, {text, alpha, glyph}, colors) {
    const size = s * (text.length > 2 || glyph ? 0.32 : 0.42);
    if (glyph === 'headphones')
        drawHeadphones(cr, s, alpha, colors);
    source(cr, colors.fg, alpha);
    cr.selectFontFace('Cantarell', 0, 1);
    cr.setFontSize(size);
    cr.moveTo(s / 2 - text.length * size * 0.29, s / 2 + size * (glyph ? 0.85 : 0.36));
    cr.showText(text);
    cr.newPath();
}

// One mark in the lower right corner. Each has its own shape, not only a colour.
function drawBadge(cr, s, badge, colors) {
    const x = s * 0.83;
    const y = s * 0.83;
    const r = s * 0.16;
    // A gap around the mark, so it does not merge with the ring.
    cr.save();
    cr.setOperator(0); // clear
    dot(cr, [x, y], r * 1.35);
    cr.restore();
    if (badge === 'hot') {
        source(cr, colors.low);
        cr.moveTo(x, y - r);
        cr.lineTo(x + r, y + r * 0.8);
        cr.lineTo(x - r, y + r * 0.8);
        cr.closePath();
        cr.fill();
    } else if (badge === 'mic') {
        source(cr, colors.low);
        cr.setLineWidth(s * 0.08);
        line(cr, x - r * 0.75, y - r * 0.75, x + r * 0.75, y + r * 0.75);
        line(cr, x - r * 0.75, y + r * 0.75, x + r * 0.75, y - r * 0.75);
    } else if (badge === 'dnd') {
        // A crescent moon.
        source(cr, colors.fg);
        cr.newSubPath();
        cr.arc(x, y, r, 50 * RAD, 310 * RAD);
        cr.curveTo(x - r * 0.2, y - r * 0.4, x - r * 0.2, y + r * 0.4,
            x + r * Math.cos(50 * RAD), y + r * Math.sin(50 * RAD));
        cr.fill();
    } else {
        source(cr, colors.charging);
        dot(cr, [x, y], r * 0.8);
    }
}

/**
 * @param cr - a Cairo context, origin at the top left of an s by s square
 * @param model - {battery: {level, charging, low, effect}|null,
 *     net: {kind, level, phase, limited}, volume: {level, muted}|null,
 *     overlay: {text, alpha, glyph}|undefined, swap: boolean, reveal: 0..1,
 *     badge: 'hot'|'mic'|'dnd'|'update'|null, thickness}. net may be null.
 * @param colors - {fg, low, charging} as [r, g, b] in 0..1
 */
export function drawIcon(cr, s, model, colors) {
    const {battery, net, volume, overlay, swap} = model;
    thickness = model.thickness ?? 0.1;
    cr.setLineCap(1); // round
    cr.setLineJoin(1);
    const gauges = [batteryGauge(battery, colors), volumeGauge(volume, colors)];
    // Without a battery to show, the volume gets the big ring.
    const volumeOnRing = swap || !battery;
    const [ring, bottom] = volumeOnRing ? gauges.reverse() : gauges;
    const reveal = model.reveal ?? 1;
    const marker = Boolean(battery && (battery.charging || battery.low));
    if (ring)
        drawRing(cr, s, {...ring, level: ring.level * reveal}, marker, colors);
    if (bottom)
        drawBottom(cr, s, bottom, colors);
    if (marker)
        drawMarker(cr, s, battery, volumeOnRing ? null : battery.level, colors);
    drawCentre(cr, s, net, overlay, !ring, colors);
    if (model.badge)
        drawBadge(cr, s, model.badge, colors);
}

// The network symbol, cross-fading to a number.
function drawCentre(cr, s, net, overlay, big, colors) {
    const mix = overlay?.alpha ?? 0;
    if (mix <= 0) {
        // The common case: no off-screen buffer.
        if (net)
            drawNetwork(cr, s, net, big, colors);
        return;
    }
    if (mix < 1 && net) {
        cr.pushGroup();
        drawNetwork(cr, s, net, big, colors);
        cr.popGroupToSource();
        cr.paintWithAlpha(1 - mix);
    }
    drawNumber(cr, s, overlay, colors);
}
