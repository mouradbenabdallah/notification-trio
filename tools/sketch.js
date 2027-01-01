// Renders every icon state to a PNG: gjs -m tools/sketch.js docs/icon-states.png
import Cairo from 'cairo';
import System from 'system';
import {drawIcon} from '../src/draw.js';

const bat = (level, extra = {}) => ({level, charging: false, low: level < 0.2, ...extra});
const wifi = (level, extra = {}) => ({kind: 'wifi', level, phase: 0, limited: false, ...extra});
const vol = (level, muted = false) => ({level, muted});
const base = {battery: bat(0.75), net: wifi(3), volume: vol(0.5)};
const STATES = [
    ['normal', {}],
    ['weak signal', {net: wifi(1)}],
    ['muted', {volume: vol(0.5, true)}],
    ['Wi-Fi off', {net: wifi(0, {kind: 'off'})}],
    ['disconnected', {net: wifi(0, {kind: 'disconnected'})}],
    ['connecting', {net: wifi(0, {kind: 'connecting', phase: 2})}],
    ['Ethernet', {net: wifi(0, {kind: 'wired'})}],
    ['no internet', {net: wifi(3, {limited: true})}],
    ['charging', {battery: bat(0.6, {charging: true, low: false})}],
    ['low battery', {battery: bat(0.12)}],
    ['no battery', {battery: null}],
    ['volume changed', {overlay: {text: '50', alpha: 1}}],
];
const THEMES = [
    ['dark panel', [0, 0, 0], {fg: [1, 1, 1], low: [1, 0.35, 0.3], charging: [0.35, 0.85, 0.45]}],
    ['light panel', [0.96, 0.96, 0.96], {fg: [0.18, 0.2, 0.21], low: [0.75, 0.1, 0.1], charging: [0.1, 0.55, 0.25]}],
];
const CELL = 150;
const ROW = 150;
const surface = new Cairo.ImageSurface(Cairo.Format.ARGB32, CELL * 4, ROW * 3 * THEMES.length);
const cr = new Cairo.Context(surface);

THEMES.forEach(([, bg, colors], t) => {
    const top = t * ROW * 3;
    cr.setSourceRGB(...bg);
    cr.rectangle(0, top, CELL * 4, ROW * 3);
    cr.fill();
    STATES.forEach(([label, change], i) => {
        const x = (i % 4) * CELL;
        const y = top + Math.floor(i / 4) * ROW;
        const icon = (dx, dy, size) => {
            cr.save();
            cr.translate(x + dx, y + dy);
            drawIcon(cr, size, {...base, ...change}, colors);
            cr.restore();
        };
        icon(15, 15, 90);
        icon(115, 30, 20); // real panel size
        icon(110, 60, 40); // 200% scaling
        cr.setSourceRGB(...colors.fg);
        cr.selectFontFace('Cantarell', 0, 0);
        cr.setFontSize(14);
        cr.moveTo(x + 15, y + 132);
        cr.showText(label);
        cr.newPath();
    });
});
surface.writeToPNG(System.programArgs[0] ?? 'icon-states.png');
cr.$dispose();
