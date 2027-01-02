import Clutter from 'gi://Clutter';
import GLib from 'gi://GLib';
import GObject from 'gi://GObject';
import St from 'gi://St';

import {SystemIndicator} from 'resource:///org/gnome/shell/ui/quickSettings.js';

import {chargingFrame, FRAME_MS, LOOP_FRAME_MS, PLAY_MS} from './charging.js';
import {drawIcon} from './draw.js';
import {describe, isLow, noticeLines, pickBadge, shownBattery, wifiLevel} from './state.js';

const GLIDE_MS = 350;
const SWEEP_MS = 450;
const OVERLAY_MS = 1500;
const PHASE_MS = 300;
const INTRO_MS = 900;
const WAVE_MS = 600;
const POP_MS = 420;
const SHINE_MS = 1300;
const SHINE_EVERY_MS = 6000;

function parseColor(text) {
    const match = /^#([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})$/i.exec(text);
    return match ? match.slice(1).map(h => parseInt(h, 16) / 255) : [1, 0.35, 0.3];
}

export const TrioIndicator = GObject.registerClass(
class TrioIndicator extends SystemIndicator {
    constructor(settings, {onScroll, onMiddleClick}, translate) {
        super();
        this._t = translate;
        this._colors = null;
        this._overlayOverride = null;
        this._settings = settings;
        this._onScroll = onScroll;
        this._notices = {};
        this._model = {battery: null, net: {kind: 'unavailable'}, volume: null};
        this._phase = 0;
        this._charge = null; // {loop, elapsed} while the charging effect plays
        this._key = null;
        this._ringRole = null;
        this._timers = new Map();
        this._scrollRest = 0;

        this._area = new St.DrawingArea({
            style_class: 'system-status-icon',
            y_align: Clutter.ActorAlign.CENTER,
        });
        this._area.set_pivot_point(0.5, 0.5);
        this._area.connect('repaint', () => this._repaint());
        this.add_child(this._area);
        this._resize();

        this._label = new St.Label({y_align: Clutter.ActorAlign.CENTER});
        this.add_child(this._label);

        const adjustment = upper => {
            const a = new St.Adjustment({actor: this._area, lower: 0, upper});
            a.connect('notify::value', () => this._area.queue_repaint());
            return a;
        };
        this._batteryLevel = adjustment(1);
        this._volumeLevel = adjustment(2);
        this._overlay = adjustment(1);
        this._reveal = adjustment(1);
        this._reveal.value = 1;
        this._wave = adjustment(1);
        this._wave.value = 1;
        this._pop = adjustment(2); // springs overshoot 1
        this._pop.value = 1;
        this._shine = null; // 0..1 while the highlight is running

        this.track_hover = true;
        this.connect('notify::hover', () => this._grow(this.hover ? 1.14 : 1));

        this.connect('scroll-event', (_actor, event) => this._scroll(event));
        this.connect('button-press-event', (_actor, event) => {
            if (event.get_button() !== Clutter.BUTTON_MIDDLE || !this._settings.get_boolean('middle-click-mute'))
                return Clutter.EVENT_PROPAGATE;
            onMiddleClick();
            return Clutter.EVENT_STOP;
        });
        this._settings.connectObject('changed', () => {
            this._colors = null;
            this._key = null;
            this._resize();
            this._refresh();
        }, this);
        St.Settings.get().connectObject('notify::enable-animations', () => this._refresh(), this);

        this.visible = true;
    }

    get _animate() {
        return St.Settings.get().enable_animations && this._settings.get_boolean('animations');
    }

    _glide(adjustment, value, duration = GLIDE_MS) {
        const moving = adjustment.get_transition('value') !== null;
        // Nothing to move: do not start a transition that redraws for nothing.
        if (!moving && adjustment.value === value)
            return;
        adjustment.remove_transition('value');
        if (this._animate && duration && this._area.mapped) {
            adjustment.ease(value, {duration, mode: Clutter.AnimationMode.EASE_OUT_CUBIC});
        } else {
            adjustment.value = value;
        }
    }

    _after(name, ms, callback) {
        this._cancel(name);
        this._timers.set(name, GLib.timeout_add(GLib.PRIORITY_DEFAULT, ms, () => {
            this._timers.delete(name);
            callback();
            return GLib.SOURCE_REMOVE;
        }));
    }

    _cancel(name) {
        if (this._timers.has(name))
            GLib.source_remove(this._timers.get(name));
        this._timers.delete(name);
    }

    _grow(scale) {
        if (!this._animate || !this._settings.get_boolean('hover-animation'))
            scale = 1;
        this._area.ease({
            scale_x: scale, scale_y: scale, duration: 220,
            mode: Clutter.AnimationMode.EASE_OUT_BACK,
        });
    }

    // Runs an adjustment from 0 to 1.
    _play(adjustment, duration, mode = Clutter.AnimationMode.EASE_OUT_CUBIC) {
        adjustment.remove_transition('value');
        if (!this._animate || !this._area.mapped) {
            adjustment.value = 1;
            return;
        }
        adjustment.value = 0;
        adjustment.ease(1, {duration, mode});
    }

    // The little shake of "no": used when the sound is muted.
    _shake() {
        if (!this._animate)
            return;
        const steps = [-3, 3, -2, 2, 0];
        const next = () => {
            if (!steps.length)
                return;
            this._area.ease({
                translation_x: steps.shift(), duration: 60,
                mode: Clutter.AnimationMode.EASE_IN_OUT_QUAD, onComplete: next,
            });
        };
        next();
    }

    // Every few seconds a highlight runs round the ring.
    _scheduleShine() {
        const wanted = this._animate && this._settings.get_boolean('ambient-animation');
        if (!wanted) {
            this._cancel('shine');
            this._cancel('shine-frame');
            this._shine = null;
            return;
        }
        if (this._timers.has('shine'))
            return;
        this._after('shine', SHINE_EVERY_MS, () => {
            if (this._charge === null && this._area.mapped)
                this._runShine();
            this._scheduleShine();
        });
    }

    _runShine() {
        this._shine = 0;
        this._animation('shine-frame', LOOP_FRAME_MS, elapsed => {
            const t = elapsed / SHINE_MS;
            this._shine = t < 1 ? (1 - Math.cos(Math.PI * t)) / 2 : null;
            return t < 1;
        });
    }

    // What changed since the last report, turned into movement.
    _react(old, model) {
        if (!old.volume || !model.volume) {
            // First full report: everything draws itself in.
            if (model.volume) {
                this._play(this._reveal, INTRO_MS);
                this._play(this._wave, INTRO_MS, Clutter.AnimationMode.LINEAR);
                this._play(this._pop, INTRO_MS, Clutter.AnimationMode.EASE_OUT_BACK);
            }
            return;
        }
        const wifi = net => net.kind === 'wifi' ? wifiLevel(net.strength) : net.kind;
        if (wifi(old.net) !== wifi(model.net))
            this._play(this._wave, WAVE_MS, Clutter.AnimationMode.LINEAR);
        if (!old.volume.muted && model.volume.muted)
            this._shake();
        const state = b => [b?.charging, b?.full, b?.holding, b !== null].join();
        if (state(old.battery) !== state(model.battery))
            this._play(this._pop, POP_MS, Clutter.AnimationMode.EASE_OUT_BACK);
        if (model.battery?.full && old.battery && !old.battery.full)
            this._pulse();
    }

    _pulse() {
        if (!this._animate)
            return;
        const ease = (scale, duration, mode, onComplete) => this._area.ease({
            scale_x: scale, scale_y: scale, duration, mode, onComplete,
        });
        // Grow, then settle with a small overshoot, like a spring.
        ease(1.2, 160, Clutter.AnimationMode.EASE_OUT_CUBIC,
            () => ease(1, 340, Clutter.AnimationMode.EASE_OUT_BACK));
    }

    _resize() {
        const size = this._settings.get_int('icon-size');
        this._area.style = `width: ${size}px; height: ${size}px; padding: 0;`;
    }

    // notices: {hot, micMuted, dnd, updates}, only those that are on.
    setNotices(notices) {
        this._notices = notices;
        this._refresh();
    }

    // model: {battery, net, volume} as reported by the sources.
    // volumeByUser: the volume was changed, so show its value for a moment.
    update(model, volumeByUser = false) {
        const old = this._model;
        this._model = model;
        const {battery, volume} = model;

        if (battery)
            this._glide(this._batteryLevel, Math.round(battery.percent) / 100, old.battery ? GLIDE_MS : 0);
        if (volume)
            this._glide(this._volumeLevel, volume.level, old.volume ? GLIDE_MS : 0);

        if (battery?.charging && old.battery && !old.battery.charging) {
            this._pulse();
            this._playCharging(false);
        }
        else if (this._isLow(battery) && old.battery && !this._isLow(old.battery))
            this._pulse();

        this._react(old, model);
        const changed = volume && old.volume &&
            (volume.level !== old.volume.level || volume.muted !== old.volume.muted);
        if (volumeByUser && changed && !volume.muted && this._animate && this._settings.get_boolean('show-volume')) {
            this._showOverlay(null);
        } else if (volume?.muted) {
            this._cancel('overlay');
            this._glide(this._overlay, 0, 0);
        }
        this._refresh();
    }

    _isLow(battery) {
        return isLow(battery, this._settings.get_int('low-level'));
    }

    // Shows a number in the centre for a moment; null means the volume.
    _showOverlay(override) {
        this._overlayOverride = override;
        this._glide(this._overlay, 1, 150);
        this._after('overlay', OVERLAY_MS, () => this._glide(this._overlay, 0));
        this._area.queue_repaint();
    }

    announceHeadphones(percent) {
        this._showOverlay({text: `${Math.round(percent)}`, glyph: 'headphones'});
    }

    _refresh() {
        const {battery, net} = this._model;
        // Runs only while connecting, so an idle panel costs nothing.
        if (net.kind === 'connecting' && this._animate) {
            if (!this._timers.has('phase'))
                this._nextPhase();
        } else {
            this._cancel('phase');
            this._phase = 0;
        }
        // Plays when plugged in (see update), or for as long as it charges if asked to.
        const loop = this._settings.get_boolean('charging-loop');
        const playing = battery?.charging && this._animate && this._settings.get_boolean('show-battery');
        if (playing && loop && !this._charge?.loop)
            this._playCharging(true);
        else if (this._charge && (!playing || (!loop && this._charge.loop)))
            this._stopCharging();
        this._label.visible = battery !== null && this._settings.get_boolean('show-percentage');
        this._label.text = battery ? `${Math.round(battery.percent)}%` : '';
        this.accessible_name = [describe(this._model, this._settings.get_int('low-level'), this._t),
            ...noticeLines(this._notices, this._t)].join('; ');
        this._sweepOnNewRole();
        this._scheduleShine();
        this._repaintIfChanged();
    }

    get _shownBattery() {
        const {battery} = this._model;
        if (!this._settings.get_boolean('show-battery'))
            return null;
        return shownBattery(battery, {
            rest: this._settings.get_boolean('rest-when-full'),
            swap: this._settings.get_boolean('swap-gauges'),
            low: this._isLow(battery),
        });
    }

    // The ring fills from empty when it changes what it shows.
    _sweepOnNewRole() {
        if (!this._model.volume)
            return;
        const role = this._settings.get_boolean('swap-gauges') || !this._shownBattery ? 'volume' : 'battery';
        if (this._ringRole && role !== this._ringRole) {
            this._play(this._reveal, SWEEP_MS);
            this._play(this._pop, POP_MS, Clutter.AnimationMode.EASE_OUT_BACK);
        }
        this._ringRole = role;
    }

    // The figure at the top of the ring: of whatever the ring shows.
    get _number() {
        if (!this._settings.get_boolean('ring-number'))
            return null;
        const battery = this._shownBattery;
        const volume = this._settings.get_boolean('show-volume') ? this._model.volume : null;
        if (battery && !this._settings.get_boolean('swap-gauges'))
            return `${Math.round(battery.percent)}`;
        return volume ? `${Math.round(volume.level * 100)}` : null;
    }

    // Sources report often (signal strength, battery readings). Redraw only when
    // something visible differs; levels and the overlay redraw by themselves.
    _repaintIfChanged() {
        const {net, volume} = this._model;
        const battery = this._shownBattery;
        const key = [
            battery?.charging, battery && this._isLow(battery), battery !== null,
            net.kind, net.kind === 'wifi' ? wifiLevel(net.strength) : 0, net.limited,
            volume?.muted, volume !== null, this._number, battery?.full || battery?.holding, pickBadge(this._notices), this._phase, this._animate, this._charge !== null,
        ].join();
        if (key !== this._key) {
            this._key = key;
            this._area.queue_repaint();
        }
    }

    _nextPhase() {
        this._after('phase', PHASE_MS, () => {
            this._phase = (this._phase + 1) % 4;
            this._area.queue_repaint();
            this._nextPhase();
        });
    }

    // Calls draw(elapsed ms) at a fixed rate until it returns false. A timer, not
    // a Clutter timeline: a running timeline keeps the whole screen rendering.
    _animation(name, interval, draw) {
        const start = GLib.get_monotonic_time();
        const next = () => this._after(name, interval, () => {
            if (draw((GLib.get_monotonic_time() - start) / 1000))
                next();
            this._area.queue_repaint();
        });
        next();
    }

    _playCharging(loop) {
        this._stopCharging();
        if (!this._animate)
            return;
        this._charge = {loop, elapsed: 0};
        this._animation('charge', loop ? LOOP_FRAME_MS : FRAME_MS, elapsed => {
            if (!loop && elapsed >= PLAY_MS) {
                this._charge = null;
                return false;
            }
            this._charge.elapsed = elapsed;
            return true;
        });
    }

    _stopCharging() {
        this._cancel('charge');
        this._charge = null;
    }

    _scroll(event) {
        if (event.get_flags() & Clutter.EventFlags.FLAG_POINTER_EMULATED)
            return Clutter.EVENT_STOP;
        let steps = 0;
        switch (event.get_scroll_direction()) {
        case Clutter.ScrollDirection.UP: steps = 1; break;
        case Clutter.ScrollDirection.DOWN: steps = -1; break;
        case Clutter.ScrollDirection.SMOOTH: {
            // Touchpads send many small deltas.
            steps = -event.get_scroll_delta()[1];
            break;
        }
        default:
            return Clutter.EVENT_PROPAGATE;
        }
        if (steps)
            this._onScroll(steps);
        return Clutter.EVENT_STOP;
    }

    _parsedColors() {
        this._colors ??= {
            low: parseColor(this._settings.get_string('low-color')),
            charging: parseColor(this._settings.get_string('charging-color')),
        };
        return this._colors;
    }

    _repaint() {
        const cr = this._area.get_context();
        const [width, height] = this._area.get_surface_size();
        const size = Math.min(width, height);
        const fg = this._area.get_theme_node().get_foreground_color();
        const {net, volume} = this._model;
        const battery = this._shownBattery;
        cr.translate((width - size) / 2, (height - size) / 2);
        const effect = this._charge === null ? null
            : chargingFrame(this._charge.elapsed, !this._charge.loop);
        drawIcon(cr, size, {
            battery: battery && {
                level: this._batteryLevel.value, charging: battery.charging,
                plugged: Boolean(battery.full || battery.holding), low: this._isLow(battery), effect,
            },
            net: this._settings.get_boolean('show-network') ? {
                kind: net.kind,
                level: net.kind === 'wifi' ? wifiLevel(net.strength) : 0,
                phase: this._animate ? this._phase : 3,
                limited: net.limited ?? false,
                wave: this._wave.value,
            } : null,
            volume: this._settings.get_boolean('show-volume') && volume
                ? {level: this._volumeLevel.value, muted: volume.muted} : null,
            badge: pickBadge(this._notices),
            thickness: this._settings.get_int('ring-thickness') / 100,
            overlay: {
                ...this._overlayOverride ?? {text: `${Math.round((volume?.level ?? 0) * 100)}`},
                alpha: this._overlay.value,
            },
            swap: this._settings.get_boolean('swap-gauges'),
            reveal: this._reveal.value,
            dots: this._settings.get_boolean('volume-dots'),
            number: this._number,
            pop: this._pop.value,
            shine: this._shine,
        }, {fg: [fg.red / 255, fg.green / 255, fg.blue / 255], ...this._parsedColors()});
        cr.$dispose();
    }

    destroy() {
        [...this._timers.keys()].forEach(name => this._cancel(name));
        this._stopCharging();
        [this._batteryLevel, this._volumeLevel, this._overlay, this._reveal,
            this._wave, this._pop].forEach(a => a.remove_transition('value'));
        this._area.remove_all_transitions();
        this._settings.disconnectObject(this);
        St.Settings.get().disconnectObject(this);
        super.destroy();
    }
});
