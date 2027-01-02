import Clutter from 'gi://Clutter';
import St from 'gi://St';

import * as PopupMenu from 'resource:///org/gnome/shell/ui/popupMenu.js';

function column(params = {}) {
    const box = new St.BoxLayout({x_expand: true, ...params});
    // Set on the layout manager: the St property differs between GNOME versions.
    box.layout_manager.orientation = Clutter.Orientation.VERTICAL;
    return box;
}

function button(label, onClick) {
    const child = new St.Label({text: label, x_align: Clutter.ActorAlign.START});
    const actor = new St.Button({
        child, x_expand: true, can_focus: true,
        style_class: 'button', style: 'padding: 6px 12px; margin-top: 4px;',
    });
    actor.connect('clicked', onClick);
    return actor;
}

// The Status Trio part of Quick Settings: details, sound outputs and settings.
export class Panel {
    // actions: {setOutput(id), openSettings()}
    constructor(qs, actions, t) {
        this._actions = actions;
        this._item = new PopupMenu.PopupBaseMenuItem({reactive: false, can_focus: false});
        const box = column();
        this._label = new St.Label();
        this._outputs = column();
        this._settings = button(t('Status Trio settings'), () => actions.openSettings());
        box.add_child(this._label);
        box.add_child(this._outputs);
        box.add_child(this._settings);
        this._item.add_child(box);
        this._box = box;
        qs.menu.addItem(this._item, 2);
        this._outputKey = '';
    }

    // Fades and slides in each time Quick Settings opens.
    animateIn() {
        this._box.remove_all_transitions();
        this._box.opacity = 0;
        this._box.translation_y = -10;
        this._box.ease({
            opacity: 255, translation_y: 0, delay: 60, duration: 260,
            mode: Clutter.AnimationMode.EASE_OUT_CUBIC,
        });
    }

    // outputs: [{id, name, active}], empty to hide the list
    update({lines, outputs, settingsButton}) {
        this._label.text = lines.join('\n');
        this._label.visible = lines.length > 0;
        const key = JSON.stringify(outputs);
        if (key !== this._outputKey) {
            this._outputKey = key;
            this._outputs.destroy_all_children();
            for (const {id, name, active} of outputs) {
                this._outputs.add_child(button(`${active ? '●' : '○'}  ${name}`,
                    () => this._actions.setOutput(id)));
            }
        }
        this._outputs.visible = outputs.length > 0;
        this._settings.visible = settingsButton;
        this._item.visible = lines.length > 0 || outputs.length > 0 || settingsButton;
    }

    destroy() {
        this._item.destroy();
    }
}
