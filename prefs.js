import Adw from 'gi://Adw';
import Gdk from 'gi://Gdk';
import Gio from 'gi://Gio';
import Gtk from 'gi://Gtk';

import {ExtensionPreferences, gettext as _} from 'resource:///org/gnome/Shell/Extensions/js/extensions/prefs.js';

function switchRow(settings, key, title) {
    const row = new Adw.SwitchRow({title});
    settings.bind(key, row, 'active', Gio.SettingsBindFlags.DEFAULT);
    return row;
}

function colorRow(settings, key, title) {
    const button = new Gtk.ColorDialogButton({
        dialog: new Gtk.ColorDialog({with_alpha: false}),
        valign: Gtk.Align.CENTER,
    });
    const rgba = new Gdk.RGBA();
    rgba.parse(settings.get_string(key));
    button.set_rgba(rgba);
    button.connect('notify::rgba', () => {
        const {red, green, blue} = button.get_rgba();
        const hex = [red, green, blue]
            .map(v => Math.round(v * 255).toString(16).padStart(2, '0')).join('');
        settings.set_string(key, `#${hex}`);
    });
    const row = new Adw.ActionRow({title});
    row.add_suffix(button);
    return row;
}

export default class StatusTrioPreferences extends ExtensionPreferences {
    fillPreferencesWindow(window) {
        const settings = this.getSettings();
        const page = new Adw.PreferencesPage();
        const group = new Adw.PreferencesGroup();
        group.add(switchRow(settings, 'animations', _('Animations')));
        group.add(switchRow(settings, 'show-percentage', _('Show battery percentage')));
        group.add(switchRow(settings, 'swap-gauges', _('Show volume on the outer ring')));
        group.add(switchRow(settings, 'rest-when-full', _('Show volume on the ring when plugged in and full')));
        group.add(switchRow(settings, 'charging-loop', _('Repeat the charging animation')));
        group.add(switchRow(settings, 'details', _('Details in Quick Settings')));
        group.add(switchRow(settings, 'headphones', _('Show headphone battery when they connect')));
        const level = Adw.SpinRow.new_with_range(5, 50, 5);
        level.title = _('Low battery level (%)');
        settings.bind('low-level', level, 'value', Gio.SettingsBindFlags.DEFAULT);
        group.add(level);
        group.add(colorRow(settings, 'low-color', _('Low battery colour')));
        group.add(colorRow(settings, 'charging-color', _('Charging colour')));
        page.add(group);
        window.add(page);
    }
}
