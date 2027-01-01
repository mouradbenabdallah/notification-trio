import Clutter from 'gi://Clutter';
import GLib from 'gi://GLib';
import GObject from 'gi://GObject';
import St from 'gi://St';

import {SystemIndicator} from 'resource:///org/gnome/shell/ui/quickSettings.js';

import {chargingFrame, FRAME_MS} from './charging.js';
import {drawIcon} from './draw.js';
import {describe, isLow, wifiLevel} from './state.js';

const GLIDE_MS = 350;
const OVERLAY_MS = 1500;
const PHASE_MS = 300;

function parseColor(text) {
    const match = /^#([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})$/i.exec(text);
    return match ? match.slice(1).map(h => parseInt(h, 16) / 255) : [1, 0.35, 0.3];
}

export const TrioIndicator = GObject.registerClass(
class TrioIndicator extends SystemIndicator {
    constructor(settings, onScroll, translate) {
        super();
        this._t = translate;
        this._colors = null;
        this._overlayOverride = null;
        this._settings = settings;
        this._onScroll = onScroll;
        this._model = {battery: null, net: {kind: 'unavailable'}, volume: null};
        this._phase = 0;
        this._chargeStart = null;
        this._burst = false;
        this._timers = new Map();
        this._scrollRest = 0;

        this._area = new St.DrawingArea({
            style_class: 'system-status-icon',
            style: 'width: 20px; height: 20px; padding: 0;',
            y_align: Clutter.ActorAlign.CENTER,
        });
        this._area.set_pivot_point(0.5, 0.5);
        this._area.connect('repaint', () => this._repaint());
        this.add_child(this._area);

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

        this.connect('scroll-event', (_actor, event) => this._scroll(event));
        this._settings.connectObject('changed', () => {
            this._colors = null;
            this._refresh();
        }, this);
        St.Settings.get().connectObject('notify::enable-animations', () => this._refresh(), this);

        this.visible = true;
    }

    get _animate() {
        return St.Settings.get().enable_animations && this._settings.get_boolean('animations');
    }

    _glide(adjustment, value, duration = GLIDE_MS) {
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

    _pulse() {
        if (!this._animate)
            return;
        const ease = (scale, onComplete) => this._area.ease({
            scale_x: scale, scale_y: scale, duration: 180,
            mode: Clutter.AnimationMode.EASE_OUT_CUBIC, onComplete,
        });
        ease(1.25, () => ease(1));
    }

    // model: {battery, net, volume} as reported by the sources.
    // volumeByUser: the volume was changed, so show its value for a moment.
    update(model, volumeByUser = false) {
        const old = this._model;
        this._model = model;
        const {battery, volume} = model;

        if (battery)
            this._glide(this._batteryLevel, battery.percent / 100, old.battery ? GLIDE_MS : 0);
        if (volume)
            this._glide(this._volumeLevel, volume.level, old.volume ? GLIDE_MS : 0);

        if (battery?.charging && old.battery && !old.battery.charging) {
            this._burst = true;
            this._pulse();
        }
        else if (this._isLow(battery) && old.battery && !this._isLow(old.battery))
            this._pulse();

        const changed = volume && old.volume &&
            (volume.level !== old.volume.level || volume.muted !== old.volume.muted);
        if (volumeByUser && changed && !volume.muted && this._animate) {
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
        // The charging effect runs only while charging.
        if (battery?.charging && this._animate) {
            if (this._chargeStart === null) {
                this._chargeStart = GLib.get_monotonic_time();
                this._nextFrame();
            }
        } else {
            this._cancel('charge');
            this._chargeStart = null;
            this._burst = false;
        }
        this._label.visible = battery !== null && this._settings.get_boolean('show-percentage');
        this._label.text = battery ? `${Math.round(battery.percent)}%` : '';
        this.accessible_name = describe(this._model, this._settings.get_int('low-level'), this._t);
        this._area.queue_repaint();
    }

    _nextPhase() {
        this._after('phase', PHASE_MS, () => {
            this._phase = (this._phase + 1) % 4;
            this._area.queue_repaint();
            this._nextPhase();
        });
    }

    _nextFrame() {
        this._after('charge', FRAME_MS, () => {
            this._area.queue_repaint();
            this._nextFrame();
        });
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
        const {battery, net, volume} = this._model;
        cr.translate((width - size) / 2, (height - size) / 2);
        const effect = this._chargeStart === null ? null
            : chargingFrame((GLib.get_monotonic_time() - this._chargeStart) / 1000, this._burst);
        drawIcon(cr, size, {
            battery: battery && {level: this._batteryLevel.value, charging: battery.charging, low: this._isLow(battery), effect},
            net: {
                kind: net.kind,
                level: net.kind === 'wifi' ? wifiLevel(net.strength) : 0,
                phase: this._animate ? this._phase : 3,
                limited: net.limited ?? false,
            },
            volume: volume && {level: this._volumeLevel.value, muted: volume.muted},
            overlay: {
                ...this._overlayOverride ?? {text: `${Math.round((volume?.level ?? 0) * 100)}`},
                alpha: this._overlay.value,
            },
            swap: this._settings.get_boolean('swap-gauges'),
        }, {fg: [fg.red / 255, fg.green / 255, fg.blue / 255], ...this._parsedColors()});
        cr.$dispose();
    }

    destroy() {
        [...this._timers.keys()].forEach(name => this._cancel(name));
        [this._batteryLevel, this._volumeLevel, this._overlay].forEach(a => a.remove_transition('value'));
        this._area.remove_all_transitions();
        this._settings.disconnectObject(this);
        St.Settings.get().disconnectObject(this);
        super.destroy();
    }
});
