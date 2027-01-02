// gjs -m tests/unit/state.test.js
import System from 'system';
import {chargingFrame, BURST_MS, CYCLE_MS, BEAT_MS} from '../../src/charging.js';
import {describe, detailLines, formatDuration, formatSpeed, networkBytes, pickBadge, isLow, shownBattery, wifiLevel} from '../../src/state.js';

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
}), 'battery 12 percent, low; Wi-Fi Home, good signal, no internet; volume 40 percent');
equal('nothing', describe({battery: null, net: {kind: 'off'}, volume: null}),
    'no battery; Wi-Fi off; no audio output');

equal('effect starts at the beginning', chargingFrame(0).head, 0);
equal('effect loops', chargingFrame(CYCLE_MS).head, 0);
equal('no beat while travelling', chargingFrame(100).beat, null);
equal('beat at the end', chargingFrame(CYCLE_MS - BEAT_MS / 2).beat, 0.5);
equal('burst is quicker', chargingFrame(BURST_MS - BEAT_MS, true).head, 1);
equal('steady after burst', chargingFrame(BURST_MS, true).head, 0);

equal('custom low level', isLow(battery(25), 30), true);
equal('duration', formatDuration(5400), '1 h 30 min');
equal('short duration', formatDuration(600), '10 min');
equal('whole hours', formatDuration(7200), '2 h');
equal('details', detailLines({
    battery: battery(40, {seconds: 3600}),
    net: {kind: 'wifi', name: 'Home'},
    devices: [{name: 'Buds', percent: 80}],
}).join(' | '), 'Battery 40% · 1 h left | Wi-Fi: Home | Buds: 80%');

const on = {rest: true, swap: false, low: false};
equal('full battery rests', shownBattery(battery(100, {full: true}), on), null);
equal('held battery rests', shownBattery(battery(80, {holding: true}), on), null);
equal('charging battery shows', shownBattery(battery(80, {charging: true}), on).percent, 80);
equal('low held battery shows', shownBattery(battery(9, {holding: true}), {...on, low: true}).percent, 9);
equal('rest can be turned off', shownBattery(battery(100, {full: true}), {...on, rest: false}).percent, 100);
equal('swapped layout keeps it', shownBattery(battery(100, {full: true}), {...on, swap: true}).percent, 100);

equal('speed in bytes', formatSpeed(12), '12 B/s');
equal('speed in KB', formatSpeed(1536), '1.5 KB/s');
equal('speed in MB', formatSpeed(25 * 1024 * 1024), '25 MB/s');
equal('network bytes skip loopback', JSON.stringify(networkBytes(
    'Inter-| Receive\n lo: 9 0 0 0 0 0 0 0 9 0\n enp3s0: 100 1 0 0 0 0 0 0 40 1\n wlan0: 5 1 0 0 0 0 0 0 6 1\n')),
    '{"down":105,"up":46}');
equal('hot beats the rest', pickBadge({hot: 90, micMuted: true, dnd: true, updates: 3}), 'hot');
equal('updates last', pickBadge({updates: 3}), 'update');
equal('no badge', pickBadge({hot: 0, updates: 0}), null);

print(failed ? `${failed} failed` : 'all unit tests passed');
System.exit(failed ? 1 : 0);
