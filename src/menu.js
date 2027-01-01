import St from 'gi://St';

import * as PopupMenu from 'resource:///org/gnome/shell/ui/popupMenu.js';

// A few lines of detail at the bottom of Quick Settings.
export class Details {
    constructor(qs) {
        this._item = new PopupMenu.PopupBaseMenuItem({reactive: false, can_focus: false});
        this._label = new St.Label();
        this._item.add_child(this._label);
        qs.menu.addItem(this._item, 2);
        this._item.visible = false;
    }

    update(lines) {
        this._label.text = lines.join('\n');
        this._item.visible = lines.length > 0;
    }

    destroy() {
        this._item.destroy();
    }
}
