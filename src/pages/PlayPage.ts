// Play Page
import { createElement, createSVG } from '../utils/dom';
import { useGameStore } from '../stores/game';
import { useVimpStore } from '../stores/vimp';
import { useSettingsStore } from '../stores/settings';
import { useNotificationStore } from '../stores/notifications';

export function PlayPage() {
  const gameStore = useGameStore;
  const vimpStore = useVimpStore;
  const settingsStore = useSettingsStore;
  const notifications = useNotificationStore;

  const initialUsername =
    settingsStore.state.settings.vimp_username || vimpStore.state.username || '';
  const initialCharacter =
    settingsStore.state.settings.character_name || vimpStore.state.character || '';

  const serverSelect = createElement('select', { class: 'form-select', id: 'mp-server-select' }) as HTMLSelectElement;

  const page = createElement('div', { id: 'page-play', class: 'page active' }, [
    createElement('div', { class: 'page-header' }, [
      createElement('div', {}, [
        createElement('h1', { class: 'page-title' }, 'Play'),
        createElement('p', { class: 'page-subtitle' }, 'GTA VI through the built-in VODKA layer — singleplayer or multiplayer'),
      ]),
      createElement('div', { class: 'page-actions' }, [
        createElement('button', {
          class: 'btn btn-secondary',
          id: 'prepare-btn'
        }, [
          createSVG('download', 'w-5 h-5', '<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" y1="15" x2="12" y2="3"/>'),
          'Prepare Shaders',
        ]),
      ]),
    ]),

    // Singleplayer + Multiplayer modes
    createElement('div', { class: 'play-modes' }, [
      // Singleplayer
      createElement('div', { class: 'card play-mode-card', id: 'singleplayer-card' }, [
        createElement('div', { class: 'card-header' }, [
          createElement('div', {}, [
            createElement('h2', { class: 'card-title' }, 'Singleplayer'),
            createElement('div', { class: 'text-sm text-muted' }, 'Story mode with VODKA compatibility layer'),
          ]),
        ]),
        createElement('div', { class: 'card-content play-mode-content' }, [
          createElement('div', { class: 'runtime-line' }, [
            createElement('div', { class: 'status-indicator offline', id: 'sp-status-dot' }, []),
            createElement('div', { class: 'min-w-0' }, [
              createElement('div', { class: 'font-medium', id: 'sp-status-text' }, 'Checking GTA VI installation...'),
              createElement('div', { class: 'text-sm text-muted truncate', id: 'sp-path-text' }, ''),
            ]),
          ]),
          createElement('div', { class: 'play-mode-spacer' }, []),
          createElement('button', {
            class: 'btn btn-primary btn-lg play-launch-btn',
            id: 'launch-btn',
            disabled: !gameStore.state.status.installed || !gameStore.state.status.vodka_installed
          }, [
            createSVG('play', 'w-5 h-5', '<polygon points="5 3 19 12 5 21 5 3"/>'),
            createElement('span', { id: 'launch-btn-label' }, gameStore.state.status.running ? 'Game Running' : 'Launch Singleplayer'),
          ]),
        ]),
      ]),

      // Multiplayer
      createElement('div', { class: 'card play-mode-card', id: 'multiplayer-card' }, [
        createElement('div', { class: 'card-header' }, [
          createElement('div', {}, [
            createElement('h2', { class: 'card-title' }, 'Multiplayer'),
            createElement('div', { class: 'text-sm text-muted' }, 'VODKA + built-in VI:MP + SixM · online character · custom server'),
          ]),
        ]),
        createElement('div', { class: 'card-content play-mode-content' }, [
          createElement('div', { class: 'form-row' }, [
            createElement('div', { class: 'form-group' }, [
              createElement('label', { class: 'form-label', for: 'mp-username' }, 'Player Name'),
              createElement('input', {
                type: 'text',
                class: 'form-input',
                id: 'mp-username',
                placeholder: 'Player',
                value: initialUsername,
                autocomplete: 'off',
              }),
            ]),
            createElement('div', { class: 'form-group' }, [
              createElement('label', { class: 'form-label', for: 'mp-character' }, 'Online Character'),
              createElement('input', {
                type: 'text',
                class: 'form-input',
                id: 'mp-character',
                placeholder: 'Character name',
                value: initialCharacter,
                autocomplete: 'off',
              }),
            ]),
          ]),
          createElement('div', { class: 'form-group' }, [
            createElement('label', { class: 'form-label', for: 'mp-server-select' }, 'Server'),
            createElement('div', { class: 'flex items-center gap-2' }, [
              serverSelect,
              createElement('button', {
                class: 'btn btn-secondary',
                id: 'mp-add-server-btn',
                type: 'button',
                title: 'Add a custom server',
              }, [
                createSVG('plus', 'w-4 h-4', '<line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/>'),
                'Add Server',
              ]),
            ]),
            createElement('div', { class: 'text-sm text-muted mt-2', id: 'mp-server-hint' }, 'Add a custom server to join a session'),
          ]),
          createElement('div', { class: 'play-mode-spacer' }, []),
          createElement('button', {
            class: 'btn btn-primary btn-lg play-launch-btn',
            id: 'launch-mp-btn',
            disabled: true,
          }, [
            createSVG('globe', 'w-5 h-5', '<circle cx="12" cy="12" r="10"/><line x1="2" y1="12" x2="22" y2="12"/><path d="M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10z"/>'),
            createElement('span', { id: 'launch-mp-btn-label' }, 'Join Server'),
          ]),
        ]),
      ]),
    ]),

    // Runtime Status Card (single row across the page)
    createElement('div', { class: 'card mt-4', id: 'runtime-status-card' }, [
      createElement('div', { class: 'card-header' }, [
        createElement('h2', { class: 'card-title' }, 'Runtime Status'),
        createElement('div', { class: 'flex items-center gap-2' }, [
          createElement('span', { class: 'text-sm text-muted' }, 'Everything is bundled with alt-VI'),
          createElement('button', { class: 'btn btn-ghost btn-sm', id: 'detect-game-btn' }, 'Detect Game'),
        ]),
      ]),
      createElement('div', { class: 'card-content' }, [
        createElement('div', { class: 'runtime-grid' }, [
          // GTA VI
          createElement('div', { class: 'runtime-line' }, [
            createElement('div', {
              id: 'game-status-dot',
              class: `status-indicator ${gameStore.state.status.installed ? 'online' : 'offline'}`
            }, []),
            createElement('div', { class: 'min-w-0' }, [
              createElement('div', { class: 'font-medium', id: 'game-status-text' },
                gameStore.state.status.installed ? 'GTA VI Found' : 'GTA VI Not Found'),
              createElement('div', { class: 'text-sm text-muted truncate', id: 'game-path-text' },
                gameStore.state.status.path || 'Use Detect Game to locate the installation'),
              createElement('div', { class: 'text-sm text-muted' }, [
                'Version: ',
                createElement('span', { id: 'game-version' }, gameStore.state.status.version || 'Unknown'),
              ]),
            ]),
          ]),
          // VODKA
          createElement('div', { class: 'runtime-line' }, [
            createElement('div', {
              id: 'vodka-status-dot',
              class: `status-indicator ${gameStore.state.status.vodka_installed ? 'online' : 'offline'}`
            }, []),
            createElement('div', { class: 'min-w-0' }, [
              createElement('div', { class: 'font-medium', id: 'vodka-status-text' },
                gameStore.state.status.vodka_installed ? 'VODKA · Built-in Ready' : 'VODKA · Built-in Unavailable'),
              createElement('div', { class: 'text-sm text-muted truncate', id: 'vodka-path-text' },
                gameStore.state.status.vodka_path || 'Bundled with alt-VI'),
              createElement('div', { class: 'text-sm text-muted' }, [
                'Version: ',
                createElement('span', { id: 'vodka-version' }, gameStore.state.status.vodka_version || 'Built-in'),
              ]),
            ]),
          ]),
          // VI:MP
          createElement('div', { class: 'runtime-line' }, [
            createElement('div', {
              id: 'vimp-status-dot',
              class: `status-indicator ${gameStore.state.status.vimp_installed ? 'online' : 'offline'}`
            }, []),
            createElement('div', { class: 'min-w-0' }, [
              createElement('div', { class: 'font-medium', id: 'vimp-status-text' },
                gameStore.state.status.vimp_installed ? 'VI:MP · Built-in Ready' : 'VI:MP · Built-in Unavailable'),
              createElement('div', { class: 'text-sm text-muted truncate', id: 'vimp-path-text' },
                gameStore.state.status.vimp_path || 'Bundled with alt-VI'),
            ]),
          ]),
          // SixM
          createElement('div', { class: 'runtime-line' }, [
            createElement('div', {
              id: 'sixm-status-dot',
              class: `status-indicator ${gameStore.state.status.sixm_installed ? 'online' : 'offline'}`
            }, []),
            createElement('div', { class: 'min-w-0' }, [
              createElement('div', { class: 'font-medium', id: 'sixm-status-text' },
                gameStore.state.status.sixm_installed ? 'SixM · Built-in Ready' : 'SixM · Built-in Unavailable'),
              createElement('div', { class: 'text-sm text-muted truncate', id: 'sixm-path-text' },
                gameStore.state.status.sixm_path || 'Bundled with alt-VI'),
            ]),
          ]),
        ]),
      ]),
    ]),

    createElement('div', { class: 'settings-grid mt-4' }, [
      // Quick Actions Card
      createElement('div', { class: 'card' }, [
        createElement('div', { class: 'card-header' }, [
          createElement('h2', { class: 'card-title' }, 'Quick Actions'),
        ]),
        createElement('div', { class: 'card-content' }, [
          createElement('div', { class: 'flex flex-col gap-3' }, [
            createElement('button', { class: 'btn btn-secondary justify-start', id: 'open-game-folder' }, [
              createSVG('folder', 'w-5 h-5', '<path d="M22 19a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h5l2 3h9a2 2 0 0 1 2 2z"/>'),
              'Open Game Folder',
            ]),
            createElement('button', { class: 'btn btn-secondary justify-start', id: 'open-vodka-folder' }, [
              createSVG('folder', 'w-5 h-5', '<path d="M22 19a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h5l2 3h9a2 2 0 0 1 2 2z"/>'),
              'Open VODKA Folder',
            ]),
            createElement('button', { class: 'btn btn-secondary justify-start', id: 'open-profile-folder' }, [
              createSVG('folder', 'w-5 h-5', '<path d="M22 19a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h5l2 3h9a2 2 0 0 1 2 2z"/>'),
              'Open Config Folder',
            ]),
            createElement('button', { class: 'btn btn-secondary justify-start', id: 'verify-installation' }, [
              createSVG('check-circle', 'w-5 h-5', '<path d="M22 11.08V12a10 10 0 1 1-5.93-9.14"/><polyline points="22 4 12 14.01 9 11.01"/>'),
              'Verify Runtime',
            ]),
          ]),
        ]),
      ]),

      // Graphics Presets Card
      createElement('div', { class: 'card' }, [
        createElement('div', { class: 'card-header' }, [
          createElement('h2', { class: 'card-title' }, 'Graphics Preset'),
        ]),
        createElement('div', { class: 'card-content' }, [
          createElement('div', { class: 'flex items-center gap-4' }, [
            createElement('select', { class: 'form-select', id: 'graphics-preset' }, [
              createElement('option', { value: 'series-s' }, 'Series S (Performance)'),
              createElement('option', { value: 'series-x' }, 'Series X (Quality)'),
              createElement('option', { value: 'custom' }, 'Custom'),
            ]),
            createElement('button', { class: 'btn btn-primary btn-sm', id: 'apply-preset' }, 'Apply'),
          ]),
        ]),
      ]),
    ]),
  ]);

  // --- Server selector -----------------------------------------------------
  function activeServer(): any | null {
    const servers = vimpStore.state.addedServers || [];
    const activeId = vimpStore.state.activeServerId;
    return servers.find((s: any) => s.id === activeId) || servers[0] || null;
  }

  function renderServerOptions() {
    const servers = vimpStore.state.addedServers || [];
    const selected = activeServer();
    serverSelect.innerHTML = '';
    if (servers.length === 0) {
      const opt = createElement('option', { value: '' }, 'No servers added yet') as HTMLOptionElement;
      serverSelect.appendChild(opt);
      serverSelect.value = '';
    } else {
      servers.forEach((server: any) => {
        const backend = (server.backend || 'vimp').toUpperCase() === 'SIXM' ? 'SixM' : 'VI:MP';
        const opt = createElement(
          'option',
          { value: server.id },
          `${server.name} — ${server.host}:${server.port} (${backend})`
        ) as HTMLOptionElement;
        serverSelect.appendChild(opt);
      });
      if (selected) serverSelect.value = selected.id;
    }
    const hint = page.querySelector('#mp-server-hint');
    if (hint) {
      if (selected) {
        hint.textContent = `${selected.host}:${selected.port} · ${(selected.backend || 'vimp').toLowerCase() === 'sixm' ? 'SixM' : 'VI:MP'}${
          selected.character ? ` · character ${selected.character}` : ''
        }`;
      } else {
        hint.textContent = 'Add a custom server to join a session';
      }
    }
    updateLaunchButtons();
  }

  serverSelect.addEventListener('change', async () => {
    const id = serverSelect.value || null;
    vimpStore.setActiveServerId(id);
    try {
      const store = await window.__TAURI__.invoke('set_active_server', { id });
      vimpStore.setServerStore(store);
    } catch (e) {
      console.error('Failed to set active server:', e);
    }
  });

  // --- Input persistence ---------------------------------------------------
  function currentUsername(): string {
    const value = ((page.querySelector('#mp-username') as HTMLInputElement)?.value || '').trim();
    return value || 'Player';
  }

  function currentCharacter(): string {
    const value = ((page.querySelector('#mp-character') as HTMLInputElement)?.value || '').trim();
    return value || currentUsername();
  }

  page.querySelector('#mp-username')?.addEventListener('change', (e) => {
    const value = (e.target as HTMLInputElement).value.trim();
    vimpStore.setUsername(value || 'Player');
    settingsStore.updateSetting('vimp_username', value || null);
  });

  page.querySelector('#mp-character')?.addEventListener('change', (e) => {
    const value = (e.target as HTMLInputElement).value.trim();
    vimpStore.setCharacter(value);
    settingsStore.updateSetting('character_name', value || null);
  });

  page.querySelector('#mp-add-server-btn')?.addEventListener('click', () => {
    window.dispatchEvent(new CustomEvent('navigate', { detail: 'servers' }));
    window.dispatchEvent(new CustomEvent('open-add-server'));
  });

  // --- Launch buttons ------------------------------------------------------
  function updateLaunchButtons() {
    const status = gameStore.state.status;
    const server = activeServer();

    const launchBtn = page.querySelector('#launch-btn') as HTMLButtonElement | null;
    if (launchBtn) {
      launchBtn.disabled = !status.installed || !status.vodka_installed || status.running;
    }
    const launchLabel = page.querySelector('#launch-btn-label');
    if (launchLabel) {
      launchLabel.textContent = status.running ? 'Game Running' : 'Launch Singleplayer';
    }

    const mpBtn = page.querySelector('#launch-mp-btn') as HTMLButtonElement | null;
    if (mpBtn) {
      mpBtn.disabled = !status.installed || !status.vodka_installed || status.running || !server;
    }
    const mpLabel = page.querySelector('#launch-mp-btn-label');
    if (mpLabel) {
      if (status.running) mpLabel.textContent = 'Game Running';
      else if (!server) mpLabel.textContent = 'Add a Server';
      else mpLabel.textContent = `Join ${server.name}`;
    }
  }

  page.querySelector('#launch-btn')?.addEventListener('click', async () => {
    try {
      await window.__TAURI__.invoke('launch_game');
      notifications.add({
        title: 'Launching Singleplayer',
        message: 'GTA VI is starting through the built-in VODKA layer...',
        level: 'success',
      });
    } catch (e: any) {
      console.error('Launch failed:', e);
      notifications.add({
        title: 'Launch Failed',
        message: String(e?.message || e),
        level: 'error',
      });
    }
  });

  page.querySelector('#launch-mp-btn')?.addEventListener('click', async () => {
    const server = activeServer();
    if (!server) {
      notifications.add({
        title: 'No Server',
        message: 'Add a custom server on the Servers page first.',
        level: 'warning',
      });
      return;
    }
    const username = currentUsername();
    const character = currentCharacter();
    try {
      // Persist online identity before launching.
      vimpStore.setUsername(username);
      vimpStore.setCharacter(character);
      settingsStore.state.settings.vimp_username = username;
      settingsStore.state.settings.character_name = character;
      await settingsStore.save();

      await window.__TAURI__.invoke('launch_multiplayer', {
        serverId: server.id,
        username,
        character,
      });
      notifications.add({
        title: 'Joining Server',
        message: `Starting VODKA with VI:MP + SixM and connecting to ${server.name} as ${character}...`,
        level: 'success',
      });
    } catch (e: any) {
      console.error('Multiplayer launch failed:', e);
      notifications.add({
        title: 'Join Failed',
        message: String(e?.message || e),
        level: 'error',
      });
    }
  });

  page.querySelector('#prepare-btn')?.addEventListener('click', async () => {
    try {
      await window.__TAURI__.invoke('prepare_game_profile', { profileName: 'default' });
      notifications.add({
        title: 'Shaders Prepared',
        message: 'Shader cache preparation completed.',
        level: 'success',
      });
    } catch (e: any) {
      console.error('Prepare failed:', e);
      notifications.add({
        title: 'Preparation Failed',
        message: String(e?.message || e),
        level: 'error',
      });
    }
  });

  page.querySelector('#detect-game-btn')?.addEventListener('click', async () => {
    try {
      const status = await window.__TAURI__.invoke('detect_game_installation');
      gameStore.updateStatus(status);
      notifications.add({
        title: 'Game Found',
        message: status.path || 'GTA VI installation detected',
        level: 'success',
      });
    } catch (e: any) {
      console.error('Detection failed:', e);
      notifications.add({
        title: 'Detection Failed',
        message: String(e?.message || e),
        level: 'error',
      });
    }
  });

  page.querySelector('#open-game-folder')?.addEventListener('click', async () => {
    const path = gameStore.state.status.path;
    if (path) {
      try {
        await window.__TAURI__.invoke('show_in_folder', { path });
      } catch (e: any) {
        notifications.add({ title: 'Error', message: String(e?.message || e), level: 'error' });
      }
    } else {
      notifications.add({ title: 'Not Found', message: 'GTA VI folder has not been located yet.', level: 'warning' });
    }
  });

  page.querySelector('#open-vodka-folder')?.addEventListener('click', async () => {
    const path = gameStore.state.status.vodka_path;
    if (path) {
      try {
        await window.__TAURI__.invoke('show_in_folder', { path });
      } catch (e: any) {
        notifications.add({ title: 'Error', message: String(e?.message || e), level: 'error' });
      }
    } else {
      notifications.add({ title: 'Unavailable', message: 'The built-in VODKA runtime is not present in this build.', level: 'warning' });
    }
  });

  page.querySelector('#open-profile-folder')?.addEventListener('click', async () => {
    try {
      await window.__TAURI__.invoke('open_config_folder');
    } catch (e: any) {
      notifications.add({ title: 'Error', message: String(e?.message || e), level: 'error' });
    }
  });

  page.querySelector('#verify-installation')?.addEventListener('click', async () => {
    try {
      const result = await window.__TAURI__.invoke('verify_vodka_installation');
      console.log('Verification result:', result);
      const missing = result?.missing_files ?? [];
      if (missing.length > 0) {
        notifications.add({
          title: 'Built-in Runtime Incomplete',
          message: `Missing: ${missing.join(', ')}`,
          level: 'warning',
        });
      } else {
        notifications.add({
          title: 'Runtime Verified',
          message: 'All built-in VODKA components were found.',
          level: 'success',
        });
      }
    } catch (e: any) {
      console.error('Verification failed:', e);
      notifications.add({
        title: 'Verification Failed',
        message: String(e?.message || e),
        level: 'error',
      });
    }
  });

  page.querySelector('#apply-preset')?.addEventListener('click', async () => {
    const preset = (page.querySelector('#graphics-preset') as HTMLSelectElement)?.value;
    if (preset) {
      try {
        await window.__TAURI__.invoke('apply_graphics_preset', { preset });
        notifications.add({
          title: 'Preset Applied',
          message: `Graphics preset "${preset}" has been applied.`,
          level: 'success',
        });
      } catch (e: any) {
        console.error('Apply preset failed:', e);
        notifications.add({
          title: 'Preset Failed',
          message: String(e?.message || e),
          level: 'error',
        });
      }
    }
  });

  // --- Status updates ------------------------------------------------------
  function setDot(id: string, online: boolean) {
    const dot = page.querySelector(`#${id}`);
    if (!dot) return;
    dot.classList.toggle('online', online);
    dot.classList.toggle('offline', !online);
  }

  function updateGameUI() {
    const status = gameStore.state.status;

    const set = (id: string, text: string) => {
      const el = page.querySelector(`#${id}`);
      if (el) el.textContent = text;
    };

    set('game-status-text', status.installed ? 'GTA VI Found' : 'GTA VI Not Found');
    set('game-path-text', status.path || 'Use Detect Game to locate the installation');
    set('game-version', status.version || 'Unknown');

    set('vodka-status-text', status.vodka_installed ? 'VODKA · Built-in Ready' : 'VODKA · Built-in Unavailable');
    set('vodka-path-text', status.vodka_path || 'Bundled with alt-VI');
    set('vodka-version', status.vodka_version || 'Built-in');

    set('vimp-status-text', status.vimp_installed ? 'VI:MP · Built-in Ready' : 'VI:MP · Built-in Unavailable');
    set('vimp-path-text', status.vimp_path || 'Bundled with alt-VI');

    set('sixm-status-text', status.sixm_installed ? 'SixM · Built-in Ready' : 'SixM · Built-in Unavailable');
    set('sixm-path-text', status.sixm_path || 'Bundled with alt-VI');

    setDot('game-status-dot', !!status.installed);
    setDot('vodka-status-dot', !!status.vodka_installed);
    setDot('vimp-status-dot', !!status.vimp_installed);
    setDot('sixm-status-dot', !!status.sixm_installed);

    // Singleplayer mode summary
    set('sp-status-text', status.installed
      ? (status.vodka_installed ? 'Ready to launch through built-in VODKA' : 'GTA VI found — built-in VODKA unavailable')
      : (status.vodka_installed ? 'Built-in VODKA ready — locate GTA VI to play' : 'GTA VI and built-in VODKA unavailable'));
    set('sp-path-text', status.path || 'Detect the GTA VI folder to continue');
    setDot('sp-status-dot', !!status.installed && !!status.vodka_installed);

    updateLaunchButtons();
  }

  gameStore.subscribe(updateGameUI);
  vimpStore.subscribe(() => {
    renderServerOptions();
    const charInput = page.querySelector('#mp-character') as HTMLInputElement | null;
    if (charInput && !charInput.value && vimpStore.state.character) {
      charInput.value = vimpStore.state.character;
    }
  });
  settingsStore.subscribe(() => {
    const saved = settingsStore.state.settings;
    const userInput = page.querySelector('#mp-username') as HTMLInputElement | null;
    const charInput = page.querySelector('#mp-character') as HTMLInputElement | null;
    if (userInput && document.activeElement !== userInput && saved.vimp_username) {
      userInput.value = saved.vimp_username;
    }
    if (charInput && document.activeElement !== charInput && saved.character_name) {
      charInput.value = saved.character_name;
    }
  });

  updateGameUI();
  renderServerOptions();

  return page;
}
