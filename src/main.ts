// alt-VI Launcher - Main entry point
import './style.css';
import { invoke } from '@tauri-apps/api/core';
import { listen } from '@tauri-apps/api/event';
import { getCurrentWindow } from '@tauri-apps/api/window';
import { createApp } from './app';
import { initFirstRunSetup } from './components/FirstRunModal';
import { setupIpc } from './utils/ipc';
import { useSettingsStore } from './stores/settings';
import { useGameStore } from './stores/game';
import { useVimpStore } from './stores/vimp';
import { useClothingStore } from './stores/clothing';
import { useNotificationStore } from './stores/notifications';

// Provide the `window.__TAURI__` helpers used across the UI on top of the
// officially bundled @tauri-apps/api modules. This works without needing
// `withGlobalTauri` and exposes the exact shape the UI expects.
window.__TAURI__ = {
  invoke,
  event: {
    listen,
  },
  window: {
    current: () => getCurrentWindow(),
  },
};

// Initialize stores
const settingsStore = useSettingsStore;
const gameStore = useGameStore;
const vimpStore = useVimpStore;
const notificationStore = useNotificationStore;

// Load settings on startup
await settingsStore.load();

// Sync username/character from settings into the online store
if (settingsStore.state.settings.vimp_username) {
  vimpStore.setUsername(settingsStore.state.settings.vimp_username);
}
if (settingsStore.state.settings.character_name) {
  vimpStore.setCharacter(settingsStore.state.settings.character_name);
}

// Load the locally added servers (persisted in servers.json)
try {
  const serverStore = await invoke<any>('get_added_servers');
  vimpStore.setServerStore(serverStore);
} catch (e) {
  console.error('Failed to load added servers:', e);
}

// Load the read-only clothing spec database for the online customization UI.
try {
  await useClothingStore.loadDatabase();
} catch (e) {
  console.error('Failed to load clothing database:', e);
}

// Load initial game/runtime status so the Play page reflects bundled runtimes
try {
  const status = await invoke<any>('get_game_status');
  gameStore.updateStatus(status);
} catch (e) {
  console.error('Failed to load game status:', e);
}

// Setup IPC listeners
setupIpc();

// Create and mount the app
const app = createApp();
app.mount('#app');

// Show the first-run setup wizard once (never automatically again after it is
// completed or skipped; it can be reopened from Settings).
initFirstRunSetup();

// Handle notification close events
window.addEventListener('notification-close', ((e: CustomEvent) => {
  const id = e.detail;
  notificationStore.remove(id);
}) as EventListener);

// Update checks are performed by the Rust backend (non-blocking) and surfaced
// via the `update-available` event. Avoid issuing a duplicate request here.
