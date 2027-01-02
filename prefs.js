import Adw from 'gi://Adw';
import Gdk from 'gi://Gdk';
import Gio from 'gi://Gio';
import Gtk from 'gi://Gtk';

import {ExtensionPreferences, gettext as _} from 'resource:///org/gnome/Shell/Extensions/js/extensions/prefs.js';

function toggle(settings, key, title) {
    const row = new Adw.SwitchRow({title});
    settings.bind(key, row, 'active', Gio.SettingsBindFlags.DEFAULT);
    return row;
}

function number(settings, key, title, low, high, step) {
    const row = Adw.SpinRow.new_with_range(low, high, step);
    row.title = title;
    settings.bind(key, row, 'value', Gio.SettingsBindFlags.DEFAULT);
    return row;
}

function color(settings, key, title) {
    const button = new Gtk.ColorDialogButton({
        dialog: new Gtk.ColorDialog({with_alpha: false}),
        valign: Gtk.Align.CENTER,
    });
    const load = () => {
        const rgba = new Gdk.RGBA();
        rgba.parse(settings.get_string(key));
        button.set_rgba(rgba);
    };
    load();
    const id = settings.connect(`changed::${key}`, load);
    button.connect('destroy', () => settings.disconnect(id));
    button.connect('notify::rgba', () => {
        const {red, green, blue} = button.get_rgba();
        const hex = [red, green, blue]
            .map(v => Math.round(v * 255).toString(16).padStart(2, '0')).join('');
        if (hex !== settings.get_string(key).slice(1).toLowerCase())
            settings.set_string(key, `#${hex}`);
    });
    const row = new Adw.ActionRow({title});
    row.add_suffix(button);
    return row;
}

function page(title, icon, groups) {
    const result = new Adw.PreferencesPage({title, icon_name: icon});
    for (const [heading, rows] of groups) {
        const group = new Adw.PreferencesGroup({title: heading});
        rows.forEach(row => group.add(row));
        result.add(group);
    }
    return result;
}

function resetRow(settings) {
    const button = new Gtk.Button({label: _('Reset'), valign: Gtk.Align.CENTER});
    button.add_css_class('destructive-action');
    button.connect('clicked', () => settings.settings_schema.list_keys().forEach(key => settings.reset(key)));
    const row = new Adw.ActionRow({title: _('Reset all settings')});
    row.add_suffix(button);
    return row;
}

export default class StatusTrioPreferences extends ExtensionPreferences {
    fillPreferencesWindow(window) {
        const s = this.getSettings();
        window.add(page(_('Icon'), 'preferences-desktop-appearance-symbolic', [
            [_('What the icon shows'), [
                toggle(s, 'show-network', _('Network')),
                toggle(s, 'show-volume', _('Volume')),
                toggle(s, 'show-battery', _('Battery')),
                toggle(s, 'swap-gauges', _('Show volume on the outer ring')),
                toggle(s, 'rest-when-full', _('Show volume on the ring when plugged in and full')),
                toggle(s, 'show-percentage', _('Show battery percentage')),
                toggle(s, 'hide-gnome-icons', _('Hide the GNOME icons it replaces')),
            ]],
            [_('Look'), [
                number(s, 'icon-size', _('Icon size'), 16, 32, 1),
                number(s, 'ring-thickness', _('Ring thickness'), 6, 14, 1),
                toggle(s, 'ring-number', _('Number at the top of the ring')),
                toggle(s, 'volume-dots', _('Volume as dots')),
                color(s, 'charging-color', _('Charging colour')),
                color(s, 'low-color', _('Low battery colour')),
            ]],
            [_('Animations'), [
                toggle(s, 'animations', _('Animations')),
                toggle(s, 'charging-loop', _('Repeat the charging animation')),
                toggle(s, 'ambient-animation', _('Light running round the ring')),
                toggle(s, 'hover-animation', _('Grow under the pointer')),
            ]],
        ]));
        window.add(page(_('Menu and mouse'), 'input-mouse-symbolic', [
            [_('Mouse'), [
                toggle(s, 'scroll-volume', _('Scroll to change the volume')),
                toggle(s, 'middle-click-mute', _('Middle-click to mute')),
            ]],
            [_('Quick Settings'), [
                toggle(s, 'details', _('Details in Quick Settings')),
                toggle(s, 'output-name', _('Name of the sound output')),
                toggle(s, 'output-switcher', _('Switch sound output')),
                toggle(s, 'network-speed', _('Network speed')),
                toggle(s, 'peripherals', _('Mouse and keyboard battery')),
                toggle(s, 'settings-button', _('Settings button')),
            ]],
        ]));
        window.add(page(_('Alerts'), 'dialog-warning-symbolic', [
            [_('Marks on the icon (the most urgent one shows)'), [
                toggle(s, 'temperature-warning', _('Computer running hot')),
                number(s, 'temperature-limit', _('Hot from (°C)'), 60, 100, 5),
                toggle(s, 'mic-mark', _('Microphone muted')),
                toggle(s, 'dnd-mark', _('Do Not Disturb')),
                toggle(s, 'updates-mark', _('Updates waiting')),
            ]],
            [_('Battery and devices'), [
                number(s, 'low-level', _('Low battery level (%)'), 5, 50, 5),
                toggle(s, 'headphones', _('Show headphone battery when they connect')),
                toggle(s, 'ups', _('Show the battery of a UPS')),
            ]],
            ['', [resetRow(s)]],
        ]));
    }
}
