/* exported init enable disable */

const { Gio, GObject, St } = imports.gi;
const Main = imports.ui.main;
const PanelMenu = imports.ui.panelMenu;
const PopupMenu = imports.ui.popupMenu;
const Slider = imports.ui.slider;
const ExtensionUtils = imports.misc.extensionUtils;

let QuickSettings = null;
try {
    QuickSettings = imports.ui.quickSettings;
} catch (error) {
    QuickSettings = null;
}

const COLOR_SCHEMA = 'org.gnome.settings-daemon.plugins.color';
const PREFS_SCHEMA = 'org.gnome.shell.extensions.adjust-night-light';
const TEMP_MIN = 1000;
const TEMP_MAX = 10000;

function clamp(value, min, max) {
    return Math.max(min, Math.min(max, value));
}

function init() {}

class NightLightController {
    constructor() {
        this._prefsSettings = ExtensionUtils.getSettings(PREFS_SCHEMA);
        this._colorSettings = new Gio.Settings({ schema_id: COLOR_SCHEMA });
        this._signals = [];

        this._signals.push(
            [this._colorSettings, this._colorSettings.connect('changed::night-light-enabled', () => this._sync())],
            [this._colorSettings, this._colorSettings.connect('changed::night-light-temperature', () => this._sync())],
            [this._prefsSettings, this._prefsSettings.connect('changed', () => this._sync())]
        );
    }

    destroy() {
        this._signals.forEach(([settings, id]) => {
            if (settings && settings.disconnect)
                settings.disconnect(id);
        });
        this._signals = [];
    }

    get enabled() {
        return this._colorSettings.get_boolean('night-light-enabled');
    }

    set enabled(value) {
        this._colorSettings.set_boolean('night-light-enabled', value);
    }

    get temperature() {
        return this._colorSettings.get_uint('night-light-temperature');
    }

    set temperature(value) {
        this._colorSettings.set_uint(
            'night-light-temperature',
            clamp(Math.round(value), TEMP_MIN, TEMP_MAX)
        );
    }

    get showWhenDisabled() {
        return this._prefsSettings.get_boolean('show-when-disabled');
    }

    get minTemp() {
        return clamp(this._prefsSettings.get_int('min-temperature'), TEMP_MIN, TEMP_MAX);
    }

    get maxTemp() {
        return clamp(this._prefsSettings.get_int('max-temperature'), TEMP_MIN, TEMP_MAX);
    }

    valueToTemperature(value) {
        const minTemp = this.minTemp;
        const maxTemp = Math.max(minTemp + 100, this.maxTemp);
        const normalized = clamp(value, 0, 1);
        return minTemp + (maxTemp - minTemp) * normalized;
    }

    temperatureToValue(temperature) {
        const minTemp = this.minTemp;
        const maxTemp = Math.max(minTemp + 100, this.maxTemp);
        const clamped = clamp(temperature, minTemp, maxTemp);
        return (clamped - minTemp) / (maxTemp - minTemp);
    }

    _sync() {
        if (this._syncHandler)
            this._syncHandler();
    }

    onSync(callback) {
        this._syncHandler = callback;
    }
}

let NightLightQuickSettingsIndicator = null;
if (QuickSettings && QuickSettings.SystemIndicator && QuickSettings.QuickToggle) {
    NightLightQuickSettingsIndicator = GObject.registerClass(
    class NightLightQuickSettingsIndicator extends QuickSettings.SystemIndicator {
        _init(controller) {
            super._init();
            this._controller = controller;

            this._toggle = new QuickSettings.QuickToggle({
                title: 'Night Light',
                iconName: 'night-light-symbolic',
            });
            this._toggle.connect('clicked', () => {
                this._controller.enabled = this._toggle.checked;
            });

            this._sliderItem = QuickSettings.QuickSlider
                ? new QuickSettings.QuickSlider({
                    iconName: 'night-light-symbolic',
                    title: 'Color temperature',
                })
                : null;

            if (this._sliderItem) {
                this._sliderItem.slider.connect('notify::value', () => {
                    this._controller.temperature = this._controller.valueToTemperature(
                        this._sliderItem.slider.value
                    );
                });
            }

            this.quickSettingsItems.push(this._toggle);
            if (this._sliderItem)
                this.quickSettingsItems.push(this._sliderItem);

            this._controller.onSync(() => this._sync());
            this._sync();
        }

        _sync() {
            const enabled = this._controller.enabled;
            this._toggle.checked = enabled;

            if (this._sliderItem) {
                this._sliderItem.slider.value = this._controller.temperatureToValue(
                    this._controller.temperature
                );
                this._sliderItem.visible = enabled || this._controller.showWhenDisabled;
            }
        }
    });
}

var NightLightPanelMenu = GObject.registerClass(
class NightLightPanelMenu extends PanelMenu.Button {
    _init(controller) {
        super._init(0.0, 'Night Light');
        this._controller = controller;

        this._icon = new St.Icon({
            icon_name: 'night-light-symbolic',
            style_class: 'system-status-icon',
        });
        this.add_child(this._icon);

        this._toggleItem = new PopupMenu.PopupSwitchMenuItem(
            'Night Light',
            this._controller.enabled
        );
        this._toggleItem.connect('toggled', (_item, state) => {
            this._controller.enabled = state;
        });

        this._sliderItem = new PopupMenu.PopupBaseMenuItem({
            activate: false,
            can_focus: true,
        });
        this._slider = new Slider.Slider(0);
        this._slider.connect('notify::value', () => {
            this._controller.temperature = this._controller.valueToTemperature(
                this._slider.value
            );
        });
        this._sliderItem.add(this._slider);

        this.menu.addMenuItem(this._toggleItem);
        this.menu.addMenuItem(this._sliderItem);

        this._controller.onSync(() => this._sync());
        this._sync();
    }

    _sync() {
        const enabled = this._controller.enabled;
        this._toggleItem.setToggleState(enabled);
        this._slider.value = this._controller.temperatureToValue(
            this._controller.temperature
        );
        this._sliderItem.visible = enabled || this._controller.showWhenDisabled;
    }
});

let controller = null;
let indicator = null;

function enable() {
    controller = new NightLightController();

    if (
        QuickSettings &&
        NightLightQuickSettingsIndicator &&
        Main.panel.statusArea.quickSettings
    ) {
        indicator = new NightLightQuickSettingsIndicator(controller);
        Main.panel.statusArea.quickSettings.addExternalIndicator(indicator);
    } else {
        indicator = new NightLightPanelMenu(controller);
        Main.panel.addToStatusArea('adjust-night-light', indicator);
    }
}

function disable() {
    if (indicator) {
        indicator.destroy();
        indicator = null;
    }
    if (controller) {
        controller.destroy();
        controller = null;
    }
}

