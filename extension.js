import {Extension} from 'resource:///org/gnome/shell/extensions/extension.js';

export default class StatusTrioExtension extends Extension {
    enable() {
        console.log('[status-trio] enabled');
    }

    disable() {
        console.log('[status-trio] disabled');
    }
}
