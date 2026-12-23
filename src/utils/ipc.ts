// IPC setup and utilities
import { useNotificationStore } from '../stores/notifications';
import { useGameStore } from '../stores/game';
import { useVimpStore } from '../stores/vimp';

export function setupIpc() {
  const notificationStore = useNotificationStore;
  const gameStore = useGameStore;
  const vimpStore = useVimpStore;

  // Listen for Tauri events
  if (window.__TAURI__?.event?.listen) {
    window.__TAURI__.event.listen('launcher-event', (event: any) => {
      handleLauncherEvent(event.payload);
    });

    window.__TAURI__.event.listen('update-progress', (event: any) => {
      const progress = event.payload;
      updateUpdateProgress(progress);
    });

    window.__TAURI__.event.listen('update-available', (event: any) => {
      const update = event.payload;
      notificationStore.add({
        title: 'Update Available',
        message: `Version ${update?.version ?? ''} is available for download`,
        level: 'info',
      });
    });

    window.__TAURI__.event.listen('update-installed', () => {
      notificationStore.add({
        title: 'Update Installed',
        message: 'The update has been installed. Please restart the launcher.',
        level: 'success',
      });
    });

    window.__TAURI__.event.listen('update-error', (event: any) => {
      notificationStore.add({
        title: 'Update Failed',
        message: event.payload || 'An error occurred during update',
        level: 'error',
      });
    });
  }

  function handleLauncherEvent(payload: any) {
    if (!payload) return;
    switch (payload.type) {
      case 'GameLaunched':
        gameStore.setRunning(true);
        break;
      case 'GameExited':
        gameStore.setRunning(false);
        break;
      case 'VimpConnected':
        vimpStore.setConnected(true, payload.data?.server);
        break;
      case 'VimpDisconnected':
        vimpStore.setConnected(false);
        break;
      case 'VimpPlayerJoined':
      case 'VimpPlayerLeft':
        break;
      case 'VimpChatMessage':
        break;
      case 'Error':
        notificationStore.add({
          title: 'Error',
          message: payload.data?.message ?? 'An unknown error occurred',
          level: 'error',
        });
        break;
    }
  }
}

function updateUpdateProgress(progress: number) {
  const progressBar = document.querySelector('.update-progress-bar') as HTMLElement | null;
  if (progressBar) {
    progressBar.style.width = `${progress}%`;
  }
}

// Invoke wrapper with error handling
export async function invoke<T>(command: string, args?: any): Promise<T> {
  if (!window.__TAURI__) {
    throw new Error('Tauri not available');
  }

  try {
    return await window.__TAURI__.invoke(command, args);
  } catch (error) {
    console.error(`IPC invoke failed: ${command}`, error);
    throw error;
  }
}

// Common invoke helpers
export const ipc = {
  // Game
  getGameStatus: () => invoke<any>('get_game_status'),
  detectGameInstallation: () => invoke<any>('detect_game_installation'),
  launchGame: (args?: string[]) => invoke<void>('launch_game', { args }),
  prepareGameProfile: (profileName: string) => invoke<void>('prepare_game_profile', { profileName }),
  getGraphicsSettings: () => invoke<any>('get_graphics_settings'),
  setGraphicsSettings: (settings: any) => invoke<void>('set_graphics_settings', { settings }),
  getRuntimesStatus: () => invoke<any[]>('get_runtimes_status'),
  installRuntime: (runtimeName: string) => invoke<void>('install_runtime', { runtimeName }),
  getShaderCacheStatus: () => invoke<any>('get_shader_cache_status'),
  getClothingCacheStatus: () => invoke<any>('get_clothing_cache_status'),
  prepareClothingOutfitCache: (items: Array<{piece: string, variant: string}>) => invoke<any>('prepare_clothing_outfit_cache', { items }),
  verifyVodkaInstallation: () => invoke<any>('verify_vodka_installation'),
  applyGraphicsPreset: (preset: string) => invoke<void>('apply_graphics_preset', { preset }),
  resetGraphicsSettings: () => invoke<void>('reset_graphics_settings'),
  detectVodkaInstallation: () => invoke<any>('detect_vodka_installation'),

  // Online multiplayer (local added servers)
  getAddedServers: () => invoke<any>('get_added_servers'),
  addServer: (server: any) => invoke<any>('add_server', { server }),
  updateServer: (server: any) => invoke<any>('update_server', { server }),
  removeServer: (id: string) => invoke<any>('remove_server', { id }),
  setActiveServer: (id: string | null) => invoke<any>('set_active_server', { id }),
  launchMultiplayer: (serverId: string, username: string, character?: string, password?: string) =>
    invoke<void>('launch_multiplayer', { serverId, username, character, password }),
  connectVimpServer: (serverId: string, username: string, password?: string, character?: string) =>
    invoke<void>('connect_vimp_server', { serverId, username, password, character }),
  disconnectVimp: () => invoke<void>('disconnect_vimp'),
  installVimpResource: (resourceName: string) => invoke<void>('install_vimp_resource', { resourceName }),
  searchVimpResources: (query: string) => invoke<any[]>('search_vimp_resources', { query }),

  // Settings
  getSettings: () => invoke<any>('get_settings'),
  saveSettings: (settings: any) => invoke<void>('save_settings', { settings }),
  resetSettings: () => invoke<void>('reset_settings'),
  selectGameDirectory: () => invoke<string | null>('select_game_directory'),
  getSystemResources: () => invoke<any>('get_system_resources'),
  // Runtime, multiplayer client and server tools are bundled; there is no directory picker for them.
  getMasterlist: () => invoke<any>('get_masterlist'),
  joinMasterlistServer: (server: any, username?: string, character?: string, password?: string) =>
    invoke<string>('join_masterlist_server', { server, username, character, password }),
  selectFolder: (title: string) => invoke<string | null>('select_folder', { title }),
  selectFile: (title: string, filters: any[]) => invoke<string | null>('select_file', { title, filters }),

  // Profiles
  getProfiles: () => invoke<any[]>('get_profiles'),
  createProfile: (name: string, base?: string) => invoke<void>('create_profile', { name, base }),
  loadProfile: (name: string) => invoke<void>('load_profile', { name }),
  deleteProfile: (name: string) => invoke<void>('delete_profile', { name }),

  // Saves
  importSaves: (source: string, path?: string) => invoke<void>('import_saves', { source, path }),
  createSaveBackup: () => invoke<void>('create_save_backup'),
  listBackups: () => invoke<any[]>('list_backups'),
  restoreBackup: (name: string) => invoke<void>('restore_backup', { name }),

  // Mods
  getInstalledMods: () => invoke<any>('get_installed_mods'),
  openModsFolder: () => invoke<void>('open_mods_folder'),
  openScriptsFolder: () => invoke<void>('open_scripts_folder'),
  createNewLuaScript: () => invoke<void>('create_new_lua_script'),

  // Updater
  checkUpdates: () => invoke<any>('check_updates'),
  installUpdate: () => invoke<void>('install_update'),
  getCurrentVersion: () => invoke<string>('get_current_version'),

  // Clothing database (read-only spec data)
  getClothingDatabase: () => invoke<any>('get_clothing_database'),
  getClothingPiece: (slug: string) => invoke<any>('get_clothing_piece', { slug }),
  getClothingPieceByHash: (hash: string) => invoke<any>('get_clothing_piece_by_hash', { hash }),
  listClothingPieces: (gender?: string) => invoke<any[]>('list_clothing_pieces', { gender }),
  listClothingCategories: () => invoke<any[]>('list_clothing_categories'),
  listClothingPieceTypes: () => invoke<any[]>('list_clothing_piece_types'),
  validateClothingItem: (piece: string, variant: string) =>
    invoke<boolean>('validate_clothing_item', { piece, variant }),

  // Utils
  openExternalUrl: (url: string) => invoke<void>('open_external_url', { url }),
  showInFolder: (path: string) => invoke<void>('show_in_folder', { path }),
  readFile: (path: string) => invoke<string>('read_file', { path }),
  writeFile: (path: string, content: string) => invoke<void>('write_file', { path, content }),
  openConfigFolder: () => invoke<void>('open_config_folder'),
  openLogsFolder: () => invoke<void>('open_logs_folder'),
  resetAllData: () => invoke<void>('reset_all_data'),
};
