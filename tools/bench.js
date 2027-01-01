// Cost of drawing one frame of the icon: gjs -m tools/bench.js
import Cairo from 'cairo';
import GLib from 'gi://GLib';
import System from 'system';
import {drawIcon} from '../src/draw.js';

const FRAMES = 5000;
const colors = {fg: [1, 1, 1], low: [1, 0.35, 0.3], charging: [0.35, 0.85, 0.45]};
const model = (effect, alpha) => ({
    battery: {level: 0.75, charging: effect !== null, low: false, effect},
    net: {kind: 'wifi', level: 3, phase: 0, limited: false},
    volume: {level: 0.5, muted: false},
    overlay: {text: '50', alpha},
});
for (const [name, m] of [['idle', model(null, 0)], ['charging', model({head: 0.5, beat: null}, 0)],
    ['volume fade', model(null, 0.5)]]) {
    const surface = new Cairo.ImageSurface(Cairo.Format.ARGB32, 40, 40);
    const start = GLib.get_monotonic_time();
    for (let i = 0; i < FRAMES; i++) {
        const cr = new Cairo.Context(surface);
        drawIcon(cr, 40, m, colors);
        cr.$dispose();
        if (i % 500 === 0)
            System.gc();
    }
    print(`${name}: ${((GLib.get_monotonic_time() - start) / FRAMES).toFixed(1)} µs per frame`);
}
