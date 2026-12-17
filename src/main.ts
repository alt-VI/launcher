// alt-VI Launcher - Main entry point
import './style.css';
import { createApp } from './app';
import { setupIpc } from './utils/ipc';
import { useSettingsStore } from './stores/settings';
import { useGameStore } from './stores/game';
import { useVimpStore } from './stores/vimp';
import { useNotificationStore } from './stores/notifications';

// Initialize stores
const settingsStore = useSettingsStore;
const gameStore = useGameStore;
const vimpStore = useVimpStore;
const notificationStore = useNotificationStore;

// Load settings on startup
await settingsStore.load();

// Setup IPC listeners
setupIpc();

// Create and mount the app
const app = createApp();
app.mount('#app');

// Check for updates on startup
if (settingsStore.state.settings.check_updates_on_start) {
  checkForUpdates();
}

async function checkForUpdates() {
  try {
    const update = await window.__TAURI__.invoke('check_updates');
    if (update) {
      notificationStore.add({
        title: 'Update Available',
        message: `Version ${update.version} is available`,
        level: 'info',
      });
    }
  } catch (e) {
    console.error('Update check failed:', e);
  }
}

// Handle launcher events
if (window.__TAURI__) {
  window.__TAURI__.event.listen('launcher-event', (event: any) => {
    const payload = event.payload;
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
      case 'UpdateAvailable':
        notificationStore.add({
          title: 'Update Available',
          message: `Version ${payload.data?.version} is available`,
          level: 'info',
        });
        break;
      case 'UpdateProgress':
        // Update progress UI
        break;
      case 'Error':
        notificationStore.add({
          title: 'Error',
          message: payload.data?.message,
          level: 'error',
        });
        break;
    }
  });
  
  // Handle notification close events
  window.addEventListener('notification-close', ((e: CustomEvent) => {
    const id = e.detail;
    notificationStore.remove(id);
  }) as EventListener);
}