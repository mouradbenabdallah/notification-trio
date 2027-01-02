// Every main state of the icon, large and at panel size: gjs -m tools/sheet.js out.png
import Cairo from 'cairo';
import System from 'system';
import {drawIcon} from '../src/draw.js';

const colors = {fg: [1, 1, 1], low: [1, 0.27, 0.23], charging: [0.2, 0.82, 0.39]};
const base = {
    battery: {level: 0.76, charging: false, plugged: false, low: false},
    net: {kind: 'wifi', level: 3, phase: 0, limited: false},
    volume: {level: 0.75, muted: false},
    dots: true, number: '76', thickness: 0.08,
};
const battery = extra => ({...base.battery, ...extra});
const states = [
    ['on battery', {}],
    ['charging', {battery: battery({charging: true})}],
    ['plugged in, full', {battery: battery({level: 1, plugged: true}), number: '100'}],
    ['low', {battery: battery({level: 0.15, low: true}), number: '15'}],
    ['desktop PC', {battery: null, number: '75'}],
    ['muted', {volume: {level: 0.75, muted: true}}],
    ['wired', {net: {kind: 'wired'}}],
    ['volume changed', {overlay: {text: '75', alpha: 1}}],
];
const surface = new Cairo.ImageSurface(Cairo.Format.ARGB32, 4 * 200, 2 * 220);
const cr = new Cairo.Context(surface);
cr.setSourceRGB(0.1, 0.1, 0.11);
cr.paint();
states.forEach(([label, change], i) => {
    const x = (i % 4) * 200;
    const y = Math.floor(i / 4) * 220;
    for (const [dx, dy, size] of [[30, 20, 140], [166, 140, 28]]) {
        cr.save();
        cr.translate(x + dx, y + dy);
        drawIcon(cr, size, {...base, ...change}, colors);
        cr.restore();
    }
    cr.setSourceRGB(0.8, 0.8, 0.8);
    cr.selectFontFace('Cantarell', 0, 0);
    cr.setFontSize(16);
    cr.moveTo(x + 30, y + 196);
    cr.showText(label);
    cr.newPath();
});
surface.writeToPNG(System.programArgs[0]);
cr.$dispose();
