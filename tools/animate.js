// Renders the animations as PNG frames (20 per second) for a preview:
// gjs -m tools/animate.js <directory>
import Cairo from 'cairo';
import System from 'system';
import {BURST_MS, CYCLE_MS, FRAME_MS, chargingFrame} from '../src/charging.js';
import {drawIcon} from '../src/draw.js';

const out = System.programArgs[0];
const colors = {fg: [1, 1, 1], low: [1, 0.35, 0.3], charging: [0.35, 0.85, 0.45]};
const ease = t => 1 - (1 - Math.min(Math.max(t, 0), 1)) ** 3;

const base = (extra = {}) => ({
    battery: {level: 0.75, charging: false, low: false},
    net: {kind: 'wifi', level: 3, phase: 0, limited: false},
    volume: {level: 0.5, muted: false},
    ...extra,
});

const SCENES = [
    ['Wi-Fi connecting', 2400, t => base({net: t < 1800
        ? {kind: 'connecting', level: 0, phase: Math.floor(t / 300) % 4}
        : {kind: 'wifi', level: 3}})],
    ['Charger plugged in', BURST_MS + 2 * CYCLE_MS, t => base({
        battery: {level: 0.75, charging: true, low: false, effect: chargingFrame(t, true)}})],
    ['Volume change', 2600, t => base({
        volume: {level: 0.5 + 0.3 * ease((t - 200) / 350), muted: false},
        overlay: {text: '80', alpha: t < 200 ? 0 : t < 1850 ? ease((t - 200) / 150) : 1 - ease((t - 1850) / 350)}})],
    ['Battery running low', 2000, t => base({
        battery: {level: 0.3 - 0.18 * ease((t - 500) / 350), charging: false, low: t > 500}})],
];

let frame = 0;
for (const [label, length, model] of SCENES) {
    for (let t = 0; t < length; t += FRAME_MS) {
        const surface = new Cairo.ImageSurface(Cairo.Format.ARGB32, 360, 420);
        const cr = new Cairo.Context(surface);
        cr.setSourceRGB(0.08, 0.08, 0.09);
        cr.paint();
        cr.save();
        cr.translate(60, 40);
        drawIcon(cr, 240, model(t), colors);
        cr.restore();
        cr.setSourceRGB(1, 1, 1);
        cr.selectFontFace('Cantarell', 0, 0);
        cr.setFontSize(22);
        cr.moveTo(60, 340);
        cr.showText(label);
        cr.newPath();
        cr.save();
        cr.translate(170, 370);
        drawIcon(cr, 20, model(t), colors);
        cr.restore();
        surface.writeToPNG(`${out}/${String(frame++).padStart(4, '0')}.png`);
        cr.$dispose();
    }
}
