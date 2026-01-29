/* exported init buildPrefsWidget */

const { Gio, Gtk } = imports.gi;
const ExtensionUtils = imports.misc.extensionUtils;

let Adw = null;
try {
    Adw = imports.gi.Adw;
} catch (error) {
    Adw = null;
}

const PREFS_SCHEMA = 'org.gnome.shell.extensions.adjust-night-light';

function init() {}

function buildPrefsWidget() {
    const settings = ExtensionUtils.getSettings(PREFS_SCHEMA);
    if (Adw)
        return _buildAdwPrefs(settings);
    return _buildGtkPrefs(settings);
}

function _buildAdwPrefs(settings) {
    const group = new Adw.PreferencesGroup({ title: 'Night Light' });
    const page = new Adw.PreferencesPage();
    page.add(group);

    const minRow = new Adw.ActionRow({ title: 'Minimum temperature (K)' });
    const minSpin = _createSpinButton();
    settings.bind('min-temperature', minSpin, 'value', Gio.SettingsBindFlags.DEFAULT);
    minRow.add_suffix(minSpin);
    minRow.set_activatable_widget(minSpin);
    group.add(minRow);

    const maxRow = new Adw.ActionRow({ title: 'Maximum temperature (K)' });
    const maxSpin = _createSpinButton();
    settings.bind('max-temperature', maxSpin, 'value', Gio.SettingsBindFlags.DEFAULT);
    maxRow.add_suffix(maxSpin);
    maxRow.set_activatable_widget(maxSpin);
    group.add(maxRow);

    const showRow = new Adw.ActionRow({ title: 'Show slider when disabled' });
    const showSwitch = new Gtk.Switch({ valign: Gtk.Align.CENTER });
    settings.bind('show-when-disabled', showSwitch, 'active', Gio.SettingsBindFlags.DEFAULT);
    showRow.add_suffix(showSwitch);
    showRow.set_activatable_widget(showSwitch);
    group.add(showRow);

    return page;
}

function _buildGtkPrefs(settings) {
    const grid = new Gtk.Grid({
        column_spacing: 12,
        row_spacing: 12,
        margin_top: 18,
        margin_bottom: 18,
        margin_start: 18,
        margin_end: 18,
        halign: Gtk.Align.FILL,
        valign: Gtk.Align.START,
    });

    const minLabel = new Gtk.Label({
        label: 'Minimum temperature (K)',
        halign: Gtk.Align.START,
    });
    const minSpin = _createSpinButton();
    settings.bind('min-temperature', minSpin, 'value', Gio.SettingsBindFlags.DEFAULT);

    const maxLabel = new Gtk.Label({
        label: 'Maximum temperature (K)',
        halign: Gtk.Align.START,
    });
    const maxSpin = _createSpinButton();
    settings.bind('max-temperature', maxSpin, 'value', Gio.SettingsBindFlags.DEFAULT);

    const showLabel = new Gtk.Label({
        label: 'Show slider when disabled',
        halign: Gtk.Align.START,
    });
    const showSwitch = new Gtk.Switch({ halign: Gtk.Align.END });
    settings.bind('show-when-disabled', showSwitch, 'active', Gio.SettingsBindFlags.DEFAULT);

    grid.attach(minLabel, 0, 0, 1, 1);
    grid.attach(minSpin, 1, 0, 1, 1);
    grid.attach(maxLabel, 0, 1, 1, 1);
    grid.attach(maxSpin, 1, 1, 1, 1);
    grid.attach(showLabel, 0, 2, 1, 1);
    grid.attach(showSwitch, 1, 2, 1, 1);

    return grid;
}

function _createSpinButton() {
    const adjustment = new Gtk.Adjustment({
        lower: 1000,
        upper: 10000,
        step_increment: 100,
        page_increment: 500,
    });
    return new Gtk.SpinButton({ adjustment, numeric: true });
}

