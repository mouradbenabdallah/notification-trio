// gjs -m tests/unit/state.test.js
import System from 'system';
import {chargingFrame, BURST_MS, CYCLE_MS, BEAT_MS} from '../../src/charging.js';
import {describe, isLow, wifiLevel} from '../../src/state.js';

let failed = 0;
function equal(name, actual, expected) {
    if (actual === expected)
        return;
    failed++;
    print(`FAIL ${name}: got ${JSON.stringify(actual)}, expected ${JSON.stringify(expected)}`);
}

const battery = (percent, extra = {}) => ({percent, charging: false, full: false, ...extra});

equal('wifi weak', wifiLevel(0), 1);
equal('wifi fair', wifiLevel(30), 2);
equal('wifi good', wifiLevel(65), 3);
equal('19 is low', isLow(battery(19)), true);
equal('20 is not low', isLow(battery(20)), false);
equal('charging is not low', isLow(battery(5, {charging: true})), false);
equal('no battery is not low', isLow(null), false);
equal('sentence', describe({
    battery: battery(12),
    net: {kind: 'wifi', strength: 80, name: 'Home', limited: true},
    volume: {level: 0.4, muted: false},
}), 'battery 12 percent, low; Wi-Fi Home, signal good, no internet; volume 40 percent');
equal('nothing', describe({battery: null, net: {kind: 'off'}, volume: null}),
    'no battery; Wi-Fi off; no audio output');

equal('effect starts at the beginning', chargingFrame(0).head, 0);
equal('effect loops', chargingFrame(CYCLE_MS).head, 0);
equal('no beat while travelling', chargingFrame(100).beat, null);
equal('beat at the end', chargingFrame(CYCLE_MS - BEAT_MS / 2).beat, 0.5);
equal('burst is quicker', chargingFrame(BURST_MS - BEAT_MS, true).head, 1);
equal('steady after burst', chargingFrame(BURST_MS, true).head, 0);

print(failed ? `${failed} failed` : 'all unit tests passed');
System.exit(failed ? 1 : 0);
