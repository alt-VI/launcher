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
  release_channel: string;
  /** First-run setup wizard completion flag (never auto-open once true). */
  first_run_complete: boolean;
  /** Build resource profile: `recommended` uses all detected CPU threads. */
  build_profile: string;
  /** Worker threads for shader preparation (0 = automatic). */
  build_worker_threads: number;
  /** Parallel jobs for local build scripts (0 = automatic all cores). */
  build_parallel_jobs: number;
  /** Memory budget in MiB for local build jobs (0 = automatic). */
  build_memory_mb: number;
  /** Legacy third-party server families are blocked unless explicitly allowed. */
  allow_legacy_servers: boolean;
  vimp_username: string | null;
  character_name: string | null;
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
  updateSetting(key: string, value: any): Promise<void>;
  updateGraphicsSetting(key: string, value: any): Promise<void>;
  toggleTheme(): void;
  reset(): void;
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
  release_channel: 'stable',
  first_run_complete: false,
  build_profile: 'recommended',
  build_worker_threads: 0,
  build_parallel_jobs: 0,
  build_memory_mb: 0,
  allow_legacy_servers: false,
  vimp_username: null,
  character_name: null,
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
    return this.save();
  },
  updateGraphicsSetting(key: string, value: any) {
    this.settings.graphics[key] = value;
    return this.save();
  },
  toggleTheme() {
    const themes = ['dark', 'light', 'system'];
    const currentIndex = themes.indexOf(this.settings.theme);
    this.settings.theme = themes[(currentIndex + 1) % themes.length];
    document.documentElement.setAttribute('data-theme', this.settings.theme);
    return this.save();
  },
  reset() {
    this.settings = { ...defaultSettings, graphics: { ...defaultSettings.graphics } };
    return this.save();
  },
};

export const useSettingsStore = createStore<SettingsState>('settings', initialState, {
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
    return this.save();
  },
  updateGraphicsSetting(key: string, value: any) {
    this.settings.graphics[key] = value;
    return this.save();
  },
  toggleTheme() {
    const themes = ['dark', 'light', 'system'];
    const currentIndex = themes.indexOf(this.settings.theme);
    this.settings.theme = themes[(currentIndex + 1) % themes.length];
    document.documentElement.setAttribute('data-theme', this.settings.theme);
    return this.save();
  },
  reset() {
    this.settings = { ...defaultSettings, graphics: { ...defaultSettings.graphics } };
    return this.save();
  },
});