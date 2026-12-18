// Online Page
import { createElement, createSVG } from '../utils/dom';
import { createDropdown } from '../utils/dropdown';
import { useVimpStore } from '../stores/vimp';
import { useSettingsStore } from '../stores/settings';
import { useNotificationStore } from '../stores/notifications';

export function VimpPage() {
  const vimpStore = useVimpStore;
  const settingsStore = useSettingsStore;
  const notifications = useNotificationStore;
  
  const page = createElement('div', { id: 'page-vimp', class: 'page' }, [
    createElement('div', { class: 'page-header' }, [
      createElement('div', {}, [
        createElement('h1', { class: 'page-title' }, 'Online'),
        createElement('p', { class: 'page-subtitle' }, 'Multiplayer mod for GTA VI - Lua scripting, voice chat, resources'),
      ]),
    ]),
    
    // Tabs
    createElement('div', { class: 'tabs' }, [
      createElement('button', { class: 'tab active', 'data-tab': 'overview' }, 'Overview'),
      createElement('button', { class: 'tab', 'data-tab': 'resources' }, 'Resources'),
      createElement('button', { class: 'tab', 'data-tab': 'scripting' }, 'Scripting'),
      createElement('button', { class: 'tab', 'data-tab': 'voice' }, 'Voice Chat'),
      createElement('button', { class: 'tab', 'data-tab': 'server' }, 'Host Server'),
    ]),
    
    // Overview Tab
    createElement('div', { class: 'tab-content active', id: 'tab-overview' }, [
      createElement('div', { class: 'settings-grid' }, [
        createElement('div', { class: 'card' }, [
          createElement('div', { class: 'card-header' }, [
            createElement('h2', { class: 'card-title' }, 'Connection Status'),
          ]),
          createElement('div', { class: 'card-content' }, [
            createElement('div', { class: 'flex items-center gap-4' }, [
              createElement('div', { 
                class: `status-indicator ${vimpStore.state.connected ? 'online' : 'offline'}`, 
                id: 'vimp-connection-status'
              }, []),
              createElement('div', {}, [
                createElement('div', { class: 'font-medium', id: 'vimp-connection-text' }, 
                  vimpStore.state.connected ? 'Connected' : 'Disconnected'),
                createElement('div', { class: 'text-sm text-muted', id: 'vimp-server-text' }, 
                  vimpStore.state.server ? `Server: ${vimpStore.state.server}` : 'Not connected'),
              ]),
            ]),
            createElement('div', { class: 'mt-4 grid grid-cols-2 gap-4 text-sm' }, [
              createElement('div', {}, [
                createElement('span', { class: 'text-muted' }, 'Username: '),
                createElement('span', { class: 'font-medium', id: 'vimp-username' }, vimpStore.state.username || 'Not set'),
              ]),
              createElement('div', {}, [
                createElement('span', { class: 'text-muted' }, 'Online Character: '),
                createElement('span', { class: 'font-medium', id: 'vimp-character' }, vimpStore.state.character || 'Not set'),
              ]),
              createElement('div', {}, [
                createElement('span', { class: 'text-muted' }, 'Selected Server: '),
                createElement('span', { class: 'font-medium', id: 'vimp-active-server' }, 'None'),
              ]),
              createElement('div', {}, [
                createElement('span', { class: 'text-muted' }, 'Players: '),
                createElement('span', { class: 'font-medium', id: 'vimp-players' }, `${vimpStore.state.players}`),
              ]),
              createElement('div', {}, [
                createElement('span', { class: 'text-muted' }, 'Ping: '),
                createElement('span', { class: 'font-medium', id: 'vimp-ping' }, `${vimpStore.state.ping}ms`),
              ]),
            ]),
            createElement('div', { class: 'text-sm text-muted mt-4' }, 'Multiplayer, voice chat and hosting are built into alt:VI - just pick a server and join.'),
            createElement('div', { class: 'mt-4 flex gap-3' }, [
              createElement('button', { 
                class: 'btn btn-primary', 
                id: 'vimp-connect-btn',
                disabled: vimpStore.state.connected
              }, 'Connect'),
              createElement('button', { 
                class: 'btn btn-danger', 
                id: 'vimp-disconnect-btn',
                disabled: !vimpStore.state.connected
              }, 'Disconnect'),
            ]),
          ]),
        ]),
        
        createElement('div', { class: 'card' }, [
          createElement('div', { class: 'card-header' }, [
            createElement('h2', { class: 'card-title' }, 'Quick Actions'),
          ]),
          createElement('div', { class: 'card-content' }, [
            createElement('div', { class: 'flex flex-col gap-3' }, [
              createElement('button', { class: 'btn btn-secondary justify-start', id: 'open-vimp-folder' }, [
                createSVG('folder', 'w-5 h-5', '<path d="M22 19a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h5l2 3h9a2 2 0 0 1 2 2z"/>'),
                'Open Data Folder',
              ]),
              createElement('button', { class: 'btn btn-secondary justify-start', id: 'open-resources-folder' }, [
                createSVG('folder', 'w-5 h-5', '<path d="M22 19a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h5l2 3h9a2 2 0 0 1 2 2z"/>'),
                'Open Resources Folder',
              ]),
              createElement('button', { class: 'btn btn-secondary justify-start', id: 'open-logs-folder' }, [
                createSVG('folder', 'w-5 h-5', '<path d="M22 19a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h5l2 3h9a2 2 0 0 1 2 2z"/>'),
                'Open Logs Folder',
              ]),
            ]),
          ]),
        ]),
      ]),
    ]),
    
    // Resources Tab
    createElement('div', { class: 'tab-content', id: 'tab-resources' }, [
      createElement('div', { class: 'page-header' }, [
        createElement('div', {}, [
          createElement('h2', { class: 'page-title' }, 'Resources'),
          createElement('p', { class: 'page-subtitle' }, 'Browse and install community resources from resources.vimp.app'),
        ]),
        createElement('div', { class: 'page-actions' }, [
          createElement('input', { 
            type: 'text', 
            class: 'form-input', 
            id: 'resource-search',
            placeholder: 'Search resources...',
            style: 'width: 300px;'
          }),
        ]),
      ]),
      createElement('div', { class: 'server-list', id: 'resource-list' }, [
        createElement('div', { class: 'flex items-center justify-center py-12' }, [
          createElement('p', { class: 'text-muted' }, 'Search for resources to browse'),
        ]),
      ]),
    ]),
    
    // Scripting Tab
    createElement('div', { class: 'tab-content', id: 'tab-scripting' }, [
      createElement('div', { class: 'card' }, [
        createElement('div', { class: 'card-header' }, [
          createElement('h2', { class: 'card-title' }, 'Lua Scripting API'),
        ]),
        createElement('div', { class: 'card-content' }, [
          createElement('p', { class: 'text-muted mb-4' }, 'alt:VI uses a Lua scripting API compatible with the FiveM native system.'),
          createElement('div', { class: 'flex flex-col gap-3' }, [
            createElement('button', { class: 'btn btn-secondary justify-start', id: 'open-natives' }, [
              createSVG('book', 'w-5 h-5', '<path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20"/><path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z"/><path d="M6.5 2h13.5"/><path d="M6.5 8h13.5"/><path d="M6.5 14h13.5"/>'),
              'View Natives Reference (vimp.app/natives)',
            ]),
            createElement('button', { class: 'btn btn-secondary justify-start', id: 'open-script-editor' }, [
              createSVG('code', 'w-5 h-5', '<polyline points="16 18 22 12 16 6"/><polyline points="8 6 2 12 8 18"/>'),
              'Open Script Editor',
            ]),
            createElement('button', { class: 'btn btn-secondary justify-start', id: 'create-new-script' }, [
              createSVG('plus', 'w-5 h-5', '<line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/>'),
              'Create New Script',
            ]),
          ]),
        ]),
      ]),
      
      createElement('div', { class: 'card mt-4' }, [
        createElement('div', { class: 'card-header' }, [
          createElement('h2', { class: 'card-title' }, 'Installed Scripts'),
        ]),
        createElement('div', { class: 'card-content' }, [
          createElement('div', { class: 'table-container' }, [
            createElement('table', { class: 'table', id: 'scripts-table' }, [
              createElement('thead', {}, [
                createElement('tr', {}, [
                  createElement('th', {}, 'Name'),
                  createElement('th', {}, 'Type'),
                  createElement('th', {}, 'Status'),
                  createElement('th', {}, 'Actions'),
                ]),
              ]),
              createElement('tbody', {}, [
                createElement('tr', {}, [
                  createElement('td', { colspan: '4', class: 'text-center text-muted py-8' }, 'No scripts installed'),
                ]),
              ]),
            ]),
          ]),
        ]),
      ]),
    ]),
    
    // Voice Chat Tab
    createElement('div', { class: 'tab-content', id: 'tab-voice' }, [
      createElement('div', { class: 'settings-grid' }, [
        createElement('div', { class: 'card' }, [
          createElement('div', { class: 'card-header' }, [
            createElement('h2', { class: 'card-title' }, 'Voice Settings'),
          ]),
          createElement('div', { class: 'card-content' }, [
            createElement('div', { class: 'form-group' }, [
              createElement('label', { class: 'form-checkbox' }, [
                createElement('input', { 
                  type: 'checkbox', 
                  id: 'voice-enabled',
                  checked: true
                }),
                createElement('label', { for: 'voice-enabled' }, 'Enable Voice Chat'),
              ]),
            ]),
            createElement('div', { class: 'form-group' }, [
              createElement('label', { class: 'form-checkbox' }, [
                createElement('input', { 
                  type: 'checkbox', 
                  id: 'voice-ptt',
                  checked: true
                }),
                createElement('label', { for: 'voice-ptt' }, 'Push to Talk'),
              ]),
            ]),
            createElement('div', { class: 'form-group' }, [
              createElement('label', { class: 'form-label', for: 'voice-ptt-key' }, 'Push to Talk Key'),
              createElement('input', { 
                type: 'text', 
                class: 'form-input', 
                id: 'voice-ptt-key',
                value: 'V',
                readonly: true,
              }),
            ]),
            createElement('div', { class: 'form-group' }, [
              createElement('label', { class: 'form-label', for: 'voice-input-device' }, 'Input Device'),
              createDropdown({
                id: 'voice-input-device',
                value: '',
                options: [{ value: '', label: 'Default' }],
              }),
            ]),
            createElement('div', { class: 'form-group' }, [
              createElement('label', { class: 'form-label', for: 'voice-output-device' }, 'Output Device'),
              createDropdown({
                id: 'voice-output-device',
                value: '',
                options: [{ value: '', label: 'Default' }],
              }),
            ]),
            createElement('div', { class: 'form-group' }, [
              createElement('label', { class: 'form-label', for: 'voice-input-volume' }, 'Input Volume'),
              createElement('input', { 
                type: 'range', 
                class: 'form-input', 
                id: 'voice-input-volume',
                min: '0', max: '1', step: '0.1',
                value: '1.0',
              }),
            ]),
            createElement('div', { class: 'form-group' }, [
              createElement('label', { class: 'form-label', for: 'voice-output-volume' }, 'Output Volume'),
              createElement('input', { 
                type: 'range', 
                class: 'form-input', 
                id: 'voice-output-volume',
                min: '0', max: '1', step: '0.1',
                value: '1.0',
              }),
            ]),
            createElement('div', { class: 'form-group' }, [
              createElement('button', { class: 'btn btn-primary', id: 'voice-test-btn' }, 'Test Microphone'),
            ]),
          ]),
        ]),
        
        createElement('div', { class: 'card' }, [
          createElement('div', { class: 'card-header' }, [
            createElement('h2', { class: 'card-title' }, 'Voice Activity'),
          ]),
          createElement('div', { class: 'card-content' }, [
            createElement('div', { class: 'flex items-center gap-4' }, [
              createElement('div', { class: 'w-16 h-16 rounded-full bg-tertiary flex items-center justify-center' }, [
                createSVG('mic', 'w-8 h-8 text-muted', '<path d="M12 1a3 3 0 0 0-3 3v8a3 3 0 0 0 6 0V4a3 3 0 0 0-3-3z"/><path d="M19 10v2a7 7 0 0 1-14 0v-2"/><line x1="12" y1="19" x2="12" y2="22"/><line x1="8" y1="22" x2="16" y2="22"/>'),
              ]),
              createElement('div', {}, [
                createElement('div', { class: 'font-medium' }, 'Microphone Level'),
                createElement('div', { class: 'w-48 h-2 bg-tertiary rounded-full overflow-hidden' }, [
                  createElement('div', { class: 'h-full bg-accent-primary', id: 'mic-level', style: 'width: 0%' }),
                ]),
              ]),
            ]),
          ]),
        ]),
      ]),
    ]),
    
    // Host Server Tab
    createElement('div', { class: 'tab-content', id: 'tab-server' }, [
      createElement('div', { class: 'card' }, [
        createElement('div', { class: 'card-header' }, [
          createElement('h2', { class: 'card-title' }, 'Host an alt:VI Server'),
        ]),
        createElement('div', { class: 'card-content' }, [
          createElement('p', { class: 'text-muted mb-4' }, 'Host your own alt:VI server locally or via Pterodactyl panel.'),
          createElement('div', { class: 'flex gap-3' }, [
            createElement('button', { class: 'btn btn-primary', id: 'host-local-btn' }, [
              createSVG('cpu', 'w-5 h-5', '<rect x="4" y="4" width="16" height="16" rx="2"/><path d="M9 4v4M15 4v4M4 9h4M4 15h4M16 9h4M16 15h4M9 20v-4M15 20v-4"/>'),
              'Host Locally',
            ]),
            createElement('button', { class: 'btn btn-secondary', id: 'host-ptero-btn' }, [
              createSVG('server', 'w-5 h-5', '<rect x="2" y="2" width="20" height="20" rx="2" ry="2"/><line x1="6" y1="6" x2="6.01" y2="6"/><line x1="6" y1="12" x2="6.01" y2="12"/><line x1="6" y1="18" x2="6.01" y2="18"/>'),
              'Deploy to Pterodactyl',
            ]),
          ]),
        ]),
      ]),
      
      createElement('div', { class: 'card mt-4' }, [
        createElement('div', { class: 'card-header' }, [
          createElement('h2', { class: 'card-title' }, 'Server Configuration'),
        ]),
        createElement('div', { class: 'card-content' }, [
          createElement('div', { class: 'form-group' }, [
            createElement('label', { class: 'form-label', for: 'server-name' }, 'Server Name'),
            createElement('input', { type: 'text', class: 'form-input', id: 'server-name', placeholder: 'My alt:VI Server' }),
          ]),
          createElement('div', { class: 'form-group' }, [
            createElement('label', { class: 'form-label', for: 'server-port' }, 'Port'),
            createElement('input', { type: 'number', class: 'form-input', id: 'server-port', value: '7788', min: '1', max: '65535' }),
          ]),
          createElement('div', { class: 'form-group' }, [
            createElement('label', { class: 'form-label', for: 'server-max-players' }, 'Max Players'),
            createElement('input', { type: 'number', class: 'form-input', id: 'server-max-players', value: '32', min: '2', max: '128' }),
          ]),
          createElement('div', { class: 'form-group' }, [
            createElement('label', { class: 'form-label', for: 'server-gamemode' }, 'Gamemode'),
            createDropdown({
              id: 'server-gamemode',
              value: 'freeroam',
              options: [
                { value: 'freeroam', label: 'Freeroam' },
                { value: 'race', label: 'Race' },
                { value: 'deathmatch', label: 'Deathmatch' },
                { value: 'custom', label: 'Custom' },
              ],
            }),
          ]),
          createElement('div', { class: 'form-group' }, [
            createElement('label', { class: 'form-label', for: 'server-password' }, 'Password (optional)'),
            createElement('input', { type: 'password', class: 'form-input', id: 'server-password', placeholder: 'Leave empty for no password' }),
          ]),
          createElement('div', { class: 'form-group' }, [
            createElement('button', { class: 'btn btn-primary', id: 'create-server-btn' }, 'Create Server'),
          ]),
        ]),
      ]),
    ]),
  ]);
  
  // Tab switching
  const tabs = page.querySelectorAll('.tab');
  const tabContents = page.querySelectorAll('.tab-content');
  
  tabs.forEach(tab => {
    tab.addEventListener('click', () => {
      const targetTab = (tab as HTMLElement).dataset?.tab || tab.getAttribute('data-tab');
      tabs.forEach(t => t.classList.toggle('active', t === tab));
      tabContents.forEach(c => c.classList.toggle('active', c.id === `tab-${targetTab}`));
    });
  });
  
  // Online connection buttons
  page.querySelector('#vimp-connect-btn')?.addEventListener('click', async () => {
    const servers = vimpStore.state.addedServers || [];
    const activeId = vimpStore.state.activeServerId;
    const server = servers.find((s: any) => s.id === activeId) || servers[0];
    if (!server) {
      // No local server yet: go add one.
      window.dispatchEvent(new CustomEvent('navigate', { detail: 'servers' }));
      window.dispatchEvent(new CustomEvent('open-add-server'));
      return;
    }
    const username =
      (settingsStore.state.settings.vimp_username || vimpStore.state.username || 'Player').trim() || 'Player';
    const character =
      server.character ||
      settingsStore.state.settings.character_name ||
      vimpStore.state.character ||
      username;
    try {
      await window.__TAURI__.invoke('launch_multiplayer', {
        serverId: server.id,
        username,
        character,
      });
      notifications.add({
        title: 'Connecting',
        message: `Launching GTA VI with the alt:VI connection module and joining ${server.name} as ${character}...`,
        level: 'success',
      });
    } catch (e: any) {
      console.error('Join failed:', e);
      notifications.add({
        title: 'Join Failed',
        message: String(e?.message || e),
        level: 'error',
      });
    }
  });
  
  page.querySelector('#vimp-disconnect-btn')?.addEventListener('click', async () => {
    try {
      await window.__TAURI__.invoke('disconnect_vimp');
      vimpStore.setConnected(false);
      notifications.add({
        title: 'Disconnected',
        message: 'Disconnected from the server.',
        level: 'info',
      });
    } catch (e: any) {
      console.error('Disconnect failed:', e);
      notifications.add({
        title: 'Disconnect Failed',
        message: String(e?.message || e),
        level: 'error',
      });
    }
  });

  // Quick actions
  page.querySelector('#open-vimp-folder')?.addEventListener('click', async () => {
    try {
      await window.__TAURI__.invoke('open_vimp_folder');
    } catch (e: any) {
      notifications.add({ title: 'Error', message: String(e?.message || e), level: 'error' });
    }
  });

  page.querySelector('#open-resources-folder')?.addEventListener('click', async () => {
    try {
      await window.__TAURI__.invoke('open_resources_folder');
    } catch (e: any) {
      notifications.add({ title: 'Error', message: String(e?.message || e), level: 'error' });
    }
  });

  page.querySelector('#open-logs-folder')?.addEventListener('click', async () => {
    try {
      await window.__TAURI__.invoke('open_logs_folder');
    } catch (e: any) {
      notifications.add({ title: 'Error', message: String(e?.message || e), level: 'error' });
    }
  });
  
  // Voice settings
  function applyVoiceSettingsToUI() {
    const voice = vimpStore.state.voiceSettings;
    const saved = settingsStore.state.settings;
    const enabled = page.querySelector('#voice-enabled') as HTMLInputElement | null;
    const ptt = page.querySelector('#voice-ptt') as HTMLInputElement | null;
    const pttKey = page.querySelector('#voice-ptt-key') as HTMLInputElement | null;
    const inputDevice = page.querySelector('#voice-input-device') as HTMLSelectElement | null;
    const outputDevice = page.querySelector('#voice-output-device') as HTMLSelectElement | null;
    const inputVol = page.querySelector('#voice-input-volume') as HTMLInputElement | null;
    const outputVol = page.querySelector('#voice-output-volume') as HTMLInputElement | null;
    if (enabled) enabled.checked = saved.vimp_voice_enabled;
    if (ptt) ptt.checked = saved.vimp_voice_ptt;
    if (pttKey) pttKey.value = saved.vimp_voice_ptt_key || 'V';
    if (inputDevice) inputDevice.value = saved.vimp_voice_input_device || '';
    if (outputDevice) outputDevice.value = saved.vimp_voice_output_device || '';
    if (inputVol) inputVol.value = String(voice.input_volume ?? 1);
    if (outputVol) outputVol.value = String(voice.output_volume ?? 1);
  }

  page.querySelector('#voice-enabled')?.addEventListener('change', (e) => {
    const checked = (e.target as HTMLInputElement).checked;
    vimpStore.updateVoiceSettings({ enabled: checked });
    settingsStore.updateSetting('vimp_voice_enabled', checked);
  });
  
  page.querySelector('#voice-ptt')?.addEventListener('change', (e) => {
    const checked = (e.target as HTMLInputElement).checked;
    vimpStore.updateVoiceSettings({ push_to_talk: checked });
    settingsStore.updateSetting('vimp_voice_ptt', checked);
  });

  page.querySelector('#voice-input-device')?.addEventListener('change', (e) => {
    const value = (e.target as HTMLSelectElement).value || null;
    vimpStore.updateVoiceSettings({ input_device: value });
    settingsStore.updateSetting('vimp_voice_input_device', value);
  });

  page.querySelector('#voice-output-device')?.addEventListener('change', (e) => {
    const value = (e.target as HTMLSelectElement).value || null;
    vimpStore.updateVoiceSettings({ output_device: value });
    settingsStore.updateSetting('vimp_voice_output_device', value);
  });
  
  page.querySelector('#voice-input-volume')?.addEventListener('input', (e) => {
    vimpStore.updateVoiceSettings({ input_volume: parseFloat((e.target as HTMLInputElement).value) });
  });
  
  page.querySelector('#voice-output-volume')?.addEventListener('input', (e) => {
    vimpStore.updateVoiceSettings({ output_volume: parseFloat((e.target as HTMLInputElement).value) });
  });

  page.querySelector('#voice-test-btn')?.addEventListener('click', () => {
    if (!vimpStore.state.connected) {
      notifications.add({
        title: 'Not Connected',
        message: 'Join a server before testing voice chat.',
        level: 'warning',
      });
      return;
    }
    notifications.add({
      title: 'Voice Test',
      message: 'Speak into your microphone; alt:VI shows your voice activity in-game.',
      level: 'info',
    });
  });

  // Scripting actions
  page.querySelector('#open-natives')?.addEventListener('click', async () => {
    try {
      await window.__TAURI__.invoke('open_external_url', { url: 'https://vimp.app/natives' });
    } catch (e: any) {
      notifications.add({ title: 'Error', message: String(e?.message || e), level: 'error' });
    }
  });

  page.querySelector('#open-script-editor')?.addEventListener('click', async () => {
    try {
      await window.__TAURI__.invoke('open_scripts_folder');
    } catch (e: any) {
      notifications.add({ title: 'Error', message: String(e?.message || e), level: 'error' });
    }
  });

  page.querySelector('#create-new-script')?.addEventListener('click', async () => {
    try {
      const path = await window.__TAURI__.invoke('create_new_lua_script');
      notifications.add({
        title: 'Script Created',
        message: path ? `Created ${path}` : 'New Lua script created.',
        level: 'success',
      });
    } catch (e: any) {
      notifications.add({
        title: 'Create Script Failed',
        message: String(e?.message || e),
        level: 'error',
      });
    }
  });

  // Host server actions
  function serverFormValues() {
    const name = ((page.querySelector('#server-name') as HTMLInputElement)?.value || 'My alt:VI Server').trim();
    const port = parseInt((page.querySelector('#server-port') as HTMLInputElement)?.value || '7788', 10);
    const maxPlayers = parseInt((page.querySelector('#server-max-players') as HTMLInputElement)?.value || '32', 10);
    const gamemode = (page.querySelector('#server-gamemode') as HTMLSelectElement)?.value || 'freeroam';
    const password = (page.querySelector('#server-password') as HTMLInputElement)?.value || null;
    return { name, port, maxPlayers, gamemode, password };
  }

  page.querySelector('#create-server-btn')?.addEventListener('click', async () => {
    const values = serverFormValues();
    try {
      const path = await window.__TAURI__.invoke('create_vimp_server_config', values);
      notifications.add({
        title: 'Server Config Created',
        message: path ? `Saved to ${path}` : 'server.cfg created.',
        level: 'success',
      });
    } catch (e: any) {
      notifications.add({
        title: 'Config Creation Failed',
        message: String(e?.message || e),
        level: 'error',
      });
    }
  });

  page.querySelector('#host-local-btn')?.addEventListener('click', async () => {
    const values = serverFormValues();
    try {
      const message = await window.__TAURI__.invoke('start_vimp_server', values);
      notifications.add({
        title: 'Server Started',
        message: String(message || `Server listening on port ${values.port}.`),
        level: 'success',
      });
    } catch (e: any) {
      notifications.add({
        title: 'Host Failed',
        message: String(e?.message || e),
        level: 'error',
      });
    }
  });

  page.querySelector('#host-ptero-btn')?.addEventListener('click', async () => {
    try {
      await window.__TAURI__.invoke('open_external_url', { url: 'https://github.com/VI-MP/pterodactyl' });
    } catch (e: any) {
      notifications.add({ title: 'Error', message: String(e?.message || e), level: 'error' });
    }
  });

  // Resource search
  let resourceSearchTimer: ReturnType<typeof setTimeout> | undefined;
  async function searchResources(query: string) {
    const listContainer = page.querySelector('#resource-list');
    if (!listContainer) return;
    
    listContainer.innerHTML = '<div class="flex items-center justify-center py-12"><div class="text-center"><div class="animate-spin">Loading...</div></div></div>';
    
    try {
      const resources = await window.__TAURI__.invoke('search_vimp_resources', { query });
      renderResources(resources);
    } catch (e: any) {
      console.error('Resource search failed:', e);
      listContainer.innerHTML = '';
      listContainer.appendChild(createElement('div', { class: 'flex items-center justify-center py-12' }, [
        createElement('div', { class: 'text-center' }, [
          createElement('p', { class: 'text-error' }, 'Search failed'),
          createElement('p', { class: 'text-muted text-sm mt-2' }, String(e?.message || e)),
        ]),
      ]));
    }
  }

  page.querySelector('#resource-search')?.addEventListener('input', (e) => {
    const query = (e.target as HTMLInputElement).value;
    if (resourceSearchTimer) clearTimeout(resourceSearchTimer);
    if (query.length < 2) return;
    resourceSearchTimer = setTimeout(() => searchResources(query), 300);
  });

  // Load resources when the Resources tab is opened.
  tabs.forEach(tab => {
    if ((tab as HTMLElement).dataset?.tab === 'resources') {
      tab.addEventListener('click', () => {
        const input = page.querySelector('#resource-search') as HTMLInputElement | null;
        const query = input?.value?.trim() || '';
        if (query.length >= 2) searchResources(query);
        else {
          const listContainer = page.querySelector('#resource-list');
          if (listContainer && listContainer.textContent?.includes('Search for resources')) return;
          searchResources('');
        }
      });
    }
  });
  
  function renderResources(resources: any[]) {
    const listContainer = page.querySelector('#resource-list');
    if (!listContainer) return;
    
    if (!resources || resources.length === 0) {
      listContainer.innerHTML = '<div class="flex items-center justify-center py-12"><div class="text-center"><p class="text-muted">No resources found</p></div></div>';
      return;
    }
    
    listContainer.innerHTML = '';
    resources.forEach(resource => {
      const card = createElement('div', { class: 'server-card' }, [
        createElement('div', { class: 'server-info' }, [
          createElement('div', { class: 'server-name' }, resource.name),
          createElement('div', { class: 'server-details' }, [
            createElement('span', { class: 'server-detail' }, `v${resource.version}`),
            createElement('span', { class: 'server-detail' }, `by ${resource.author}`),
          ]),
          createElement('div', { class: 'text-sm text-muted mt-2' }, resource.description),
        ]),
        createElement('div', { class: 'server-actions' }, [
          createElement('button', { 
            class: 'btn btn-primary btn-sm install-btn', 
            'data-resource': resource.name 
          }, 'Install'),
        ]),
      ]);
      
      card.querySelector('.install-btn')?.addEventListener('click', async (ev) => {
        const btn = ev.currentTarget as HTMLButtonElement;
        btn.disabled = true;
        try {
          await window.__TAURI__.invoke('install_vimp_resource', { resourceName: resource.name });
          notifications.add({
            title: 'Resource Installed',
            message: `${resource.name} was installed.`,
            level: 'success',
          });
          btn.textContent = 'Installed';
        } catch (e: any) {
          console.error('Install failed:', e);
          notifications.add({
            title: 'Resource Install Failed',
            message: String(e?.message || e),
            level: 'error',
          });
          btn.disabled = false;
        }
      });
      
      listContainer.appendChild(card);
    });
  }
  
  // Update UI when vimp store changes
  function updateVimpUI() {
    const connectionStatus = page.querySelector('#vimp-connection-status') as HTMLElement | null;
    if (connectionStatus) {
      connectionStatus.className = `status-indicator ${vimpStore.state.connected ? 'online' : 'offline'}`;
    }
    const connectionText = page.querySelector('#vimp-connection-text');
    if (connectionText) connectionText.textContent = vimpStore.state.connected ? 'Connected' : 'Disconnected';
    const serverText = page.querySelector('#vimp-server-text');
    if (serverText) serverText.textContent = vimpStore.state.server ? `Server: ${vimpStore.state.server}` : 'Not connected';
    const username = page.querySelector('#vimp-username');
    if (username) username.textContent = vimpStore.state.username || 'Not set';
    const character = page.querySelector('#vimp-character');
    if (character) character.textContent = vimpStore.state.character || 'Not set';
    const activeServer = page.querySelector('#vimp-active-server');
    if (activeServer) {
      const servers = vimpStore.state.addedServers || [];
      const selected = servers.find((s: any) => s.id === vimpStore.state.activeServerId) || servers[0];
      activeServer.textContent = selected ? `${selected.name} (${selected.host}:${selected.port})` : 'None';
    }
    const players = page.querySelector('#vimp-players');
    if (players) players.textContent = `${vimpStore.state.players}`;
    const ping = page.querySelector('#vimp-ping');
    if (ping) ping.textContent = `${vimpStore.state.ping}ms`;
    const connectBtn = page.querySelector('#vimp-connect-btn') as HTMLButtonElement | null;
    if (connectBtn) connectBtn.disabled = vimpStore.state.connected;
    const disconnectBtn = page.querySelector('#vimp-disconnect-btn') as HTMLButtonElement | null;
    if (disconnectBtn) disconnectBtn.disabled = !vimpStore.state.connected;

    const sidebarName = document.querySelector('#sidebar-username');
    if (sidebarName && vimpStore.state.username) sidebarName.textContent = vimpStore.state.username;
    const sidebarStatus = document.querySelector('#sidebar-status');
    if (sidebarStatus) sidebarStatus.textContent = vimpStore.state.connected ? 'Online' : 'Offline';
  }

  vimpStore.subscribe(updateVimpUI);
  updateVimpUI();
  applyVoiceSettingsToUI();
  
  return page;
}