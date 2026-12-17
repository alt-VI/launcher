// Settings Store
import { createStore } from './store';

interface LauncherSettings {
  game_install_path: string | null;
  vodka_path: string | null;
  theme: string;
  language: string;
  auto_update: boolean;
  start_minimized: boolean;
  close_to_tray: boolean;
  check_updates_on_start: boolean;
  vimp_username: string | null;
  vimp_voice_enabled: boolean;
  vimp_voice_ptt: boolean;
  vimp_voice_ptt_key: string | null;
  vimp_voice_input_device: string | null;
  vimp_voice_output_device: string | null;
  graphics: Record<string, any>;
}

interface SettingsState {
  settings: LauncherSettings;
  loaded: boolean;
  load(): Promise<void>;
  save(): Promise<void>;
  updateSetting(key: string, value: any): void;
  updateGraphicsSetting(key: string, value: any): void;
  toggleTheme(): void;
  reset(): void;
  get theme(): string;
  get check_updates_on_start(): boolean;
}

const defaultSettings: LauncherSettings = {
  game_install_path: null,
  vodka_path: null,
  theme: 'dark',
  language: 'en',
  auto_update: true,
  start_minimized: false,
  close_to_tray: true,
  check_updates_on_start: true,
  vimp_username: null,
  vimp_voice_enabled: true,
  vimp_voice_ptt: true,
  vimp_voice_ptt_key: 'V',
  vimp_voice_input_device: null,
  vimp_voice_output_device: null,
  graphics: {
    resolution: '1920x1080',
    fullscreen: true,
    vsync: false,
    upscaler: 'dlss',
    upscaler_mode: 'quality',
    frame_generation: 'off',
    reflex: true,
    hdr_enabled: false,
    hdr_peak_brightness: 1000,
    hdr_black_level: 50,
    hdr_brightness: 50,
    hdr_hud_brightness: 150,
    fov: 90,
    motion_blur: true,
    depth_of_field: true,
    vignette: true,
    aim_vignette: true,
    dark_edges: true,
    heat_haze: true,
    ray_tracing: false,
    ray_tracing_quality: 'medium',
  },
};

const initialState: SettingsState = {
  settings: defaultSettings,
  loaded: false,
  get theme() { return this.settings.theme; },
  get check_updates_on_start() { return this.settings.check_updates_on_start; },
  async load() {
    try {
      const saved = await window.__TAURI__.invoke('get_settings');
      if (saved) {
        this.settings = { ...defaultSettings, ...saved, graphics: { ...defaultSettings.graphics, ...saved.graphics } };
      }
    } catch (e) {
      console.error('Failed to load settings:', e);
    }
    this.loaded = true;
  },
  async save() {
    try {
      await window.__TAURI__.invoke('save_settings', { settings: this.settings });
    } catch (e) {
      console.error('Failed to save settings:', e);
    }
  },
  updateSetting(key: string, value: any) {
    (this.settings as any)[key] = value;
    this.save();
  },
  updateGraphicsSetting(key: string, value: any) {
    this.settings.graphics[key] = value;
    this.save();
  },
  toggleTheme() {
    const themes = ['dark', 'light', 'system'];
    const currentIndex = themes.indexOf(this.settings.theme);
    this.settings.theme = themes[(currentIndex + 1) % themes.length];
    this.save();
    document.documentElement.setAttribute('data-theme', this.settings.theme);
  },
  reset() {
    this.settings = { ...defaultSettings };
    this.save();
  },
};

export const useSettingsStore = createStore<SettingsState>('settings', initialState, {
  get theme() { return this.settings.theme; },
  get check_updates_on_start() { return this.settings.check_updates_on_start; },
  async load() {
    try {
      const saved = await window.__TAURI__.invoke('get_settings');
      if (saved) {
        this.settings = { ...defaultSettings, ...saved, graphics: { ...defaultSettings.graphics, ...saved.graphics } };
      }
    } catch (e) {
      console.error('Failed to load settings:', e);
    }
    this.loaded = true;
  },
  async save() {
    try {
      await window.__TAURI__.invoke('save_settings', { settings: this.settings });
    } catch (e) {
      console.error('Failed to save settings:', e);
    }
  },
  updateSetting(key: string, value: any) {
    (this.settings as any)[key] = value;
    this.save();
  },
  updateGraphicsSetting(key: string, value: any) {
    this.settings.graphics[key] = value;
    this.save();
  },
  toggleTheme() {
    const themes = ['dark', 'light', 'system'];
    const currentIndex = themes.indexOf(this.settings.theme);
    this.settings.theme = themes[(currentIndex + 1) % themes.length];
    this.save();
    document.documentElement.setAttribute('data-theme', this.settings.theme);
  },
  reset() {
    this.settings = { ...defaultSettings };
    this.save();
  },
});