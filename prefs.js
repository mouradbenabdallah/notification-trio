import Adw from 'gi://Adw';
import Gdk from 'gi://Gdk';
import Gio from 'gi://Gio';
import Gtk from 'gi://Gtk';

import {ExtensionPreferences} from 'resource:///org/gnome/Shell/Extensions/js/extensions/prefs.js';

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
        group.add(switchRow(settings, 'animations', 'Animations'));
        group.add(switchRow(settings, 'show-percentage', 'Show battery percentage'));
        group.add(colorRow(settings, 'low-color', 'Low battery colour'));
        group.add(colorRow(settings, 'charging-color', 'Charging colour'));
        page.add(group);
        window.add(page);
    }
}
