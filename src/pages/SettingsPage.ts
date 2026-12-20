import vodkaCatalog from '../vodka-settings.json';
// Settings Page
import { createElement, createSVG } from '../utils/dom';
import { createDropdown } from '../utils/dropdown';
import { useSettingsStore } from '../stores/settings';
import { useGameStore } from '../stores/game';
import { useVimpStore } from '../stores/vimp';
import { useNotificationStore } from '../stores/notifications';

export function SettingsPage() {
  const settingsStore = useSettingsStore;
  const gameStore = useGameStore;
  const notifications = useNotificationStore;
  
  const page = createElement('div', { id: 'page-settings', class: 'page' }, [
    createElement('div', { class: 'page-header' }, [
      createElement('div', {}, [
        createElement('h1', { class: 'page-title' }, 'Settings'),
        createElement('p', { class: 'page-subtitle' }, 'Configure launcher, game, and multiplayer settings'),
      ]),
    ]),
    
    // Tabs
    createElement('div', { class: 'tabs' }, [
      createElement('button', { class: 'tab active', 'data-tab': 'general' }, 'General'),
      createElement('button', { class: 'tab', 'data-tab': 'game' }, 'Game & Runtime'),
      createElement('button', { class: 'tab', 'data-tab': 'graphics' }, 'Graphics'),
      createElement('button', { class: 'tab', 'data-tab': 'vimp' }, 'Online'),
      createElement('button', { class: 'tab', 'data-tab': 'updates' }, 'Updates'),
      createElement('button', { class: 'tab', 'data-tab': 'advanced' }, 'Advanced'),
    ]),
    
    // General Tab
    createElement('div', { class: 'tab-content active', id: 'tab-general' }, [
      createElement('div', { class: 'settings-section' }, [
        createElement('h2', { class: 'settings-section-title' }, 'Appearance'),
        createElement('div', { class: 'settings-grid' }, [
          createElement('div', { class: 'form-group' }, [
            createElement('label', { class: 'form-label', for: 'theme' }, 'Theme'),
            createDropdown({
              id: 'theme',
              value: 'dark',
              options: [
                { value: 'dark', label: 'Dark' },
                { value: 'light', label: 'Light' },
                { value: 'system', label: 'System' },
              ],
            }),
          ]),
          createElement('div', { class: 'form-group' }, [
            createElement('label', { class: 'form-label', for: 'language' }, 'Language'),
            createDropdown({
              id: 'language',
              value: 'en',
              options: [
                { value: 'en', label: 'English' },
                { value: 'es', label: 'Español' },
                { value: 'fr', label: 'Français' },
                { value: 'de', label: 'Deutsch' },
                { value: 'ru', label: 'Русский' },
                { value: 'zh', label: '中文' },
              ],
            }),
          ]),
        ]),
      ]),
      
      createElement('div', { class: 'settings-section' }, [
        createElement('h2', { class: 'settings-section-title' }, 'Behavior'),
        createElement('div', { class: 'settings-grid' }, [
          createElement('div', { class: 'form-group' }, [
            createElement('label', { class: 'form-checkbox' }, [
              createElement('input', { type: 'checkbox', id: 'start-minimized' }),
              createElement('label', { for: 'start-minimized' }, 'Start minimized to tray'),
            ]),
          ]),
          createElement('div', { class: 'form-group' }, [
            createElement('label', { class: 'form-checkbox' }, [
              createElement('input', { type: 'checkbox', id: 'close-to-tray' }),
              createElement('label', { for: 'close-to-tray' }, 'Close to tray instead of quit'),
            ]),
          ]),
          createElement('div', { class: 'form-group' }, [
            createElement('label', { class: 'form-checkbox' }, [
              createElement('input', { type: 'checkbox', id: 'auto-update' }),
              createElement('label', { for: 'auto-update' }, 'Automatically check for updates'),
            ]),
          ]),
        ]),
      ]),

      createElement('div', { class: 'settings-section', id: 'build-resources-section' }, [
        createElement('h2', { class: 'settings-section-title' }, 'Build & Performance'),
        createElement('div', { class: 'card' }, [
          createElement('div', { class: 'card-content' }, [
            createElement('p', { class: 'text-muted mb-4' }, 'Control how much of your PC the launcher may use for shader preparation and local runtime builds. The recommended profile uses every available CPU thread.'),
            createElement('div', { class: 'text-sm mb-4', id: 'build-resources-summary' }, 'Recommended: uses all detected CPU threads and parallel jobs (maximum resources).'),
            createElement('button', { class: 'btn btn-primary', id: 'open-setup-wizard' }, [
              createSVG('cpu', 'w-5 h-5', '<rect x="4" y="4" width="16" height="16" rx="2"/><rect x="9" y="9" width="6" height="6"/><line x1="9" y1="1" x2="9" y2="4"/><line x1="15" y1="1" x2="15" y2="4"/><line x1="9" y1="20" x2="9" y2="23"/><line x1="15" y1="20" x2="15" y2="23"/><line x1="20" y1="9" x2="23" y2="9"/><line x1="20" y1="14" x2="23" y2="14"/><line x1="1" y1="9" x2="4" y2="9"/><line x1="1" y1="14" x2="4" y2="14"/>'),
              'Open Setup Wizard',
            ]),
          ]),
        ]),
      ]),

      createElement('div', { class: 'settings-section', id: 'legacy-servers-section' }, [
        createElement('h2', { class: 'settings-section-title' }, 'Server Safety'),
        createElement('div', { class: 'card' }, [
          createElement('div', { class: 'card-content' }, [
            createElement('p', { class: 'text-muted mb-4' }, 'By default the launcher only connects to alt:VI servers. Legacy third-party server families are blocked for your safety and are hidden from the server browser.'),
            createElement('label', { class: 'form-checkbox' }, [
              createElement('input', { type: 'checkbox', id: 'allow-legacy-servers' }),
              createElement('label', { for: 'allow-legacy-servers' }, 'Allow legacy third-party servers (not recommended)'),
            ]),
          ]),
        ]),
      ]),
    ]),
    
    // Game & Runtime Tab
    createElement('div', { class: 'tab-content', id: 'tab-game' }, [
      createElement('div', { class: 'settings-section' }, [
        createElement('h2', { class: 'settings-section-title' }, 'GTA VI Installation'),
        createElement('div', { class: 'card' }, [
          createElement('div', { class: 'card-content' }, [
            createElement('p', { class: 'text-muted mb-4' }, 'The runtime, multiplayer client and server tools are built into alt:VI. Only the GTA VI game folder needs to be located.'),
            createElement('div', { class: 'flex items-center gap-4 mb-4' }, [
              createElement('div', {
                class: `status-indicator ${gameStore.state.status.installed ? 'online' : 'offline'}`,
                id: 'settings-game-dot'
              }, []),
              createElement('div', {}, [
                createElement('div', { class: 'font-medium', id: 'settings-game-status' },
                  gameStore.state.status.installed ? 'GTA VI Found' : 'GTA VI Not Found'),
                createElement('div', { class: 'text-sm text-muted', id: 'settings-game-path' },
                  gameStore.state.status.path || 'Use Auto-Detect or Browse to locate GTA VI'),
              ]),
            ]),
            createElement('div', { class: 'flex gap-3' }, [
              createElement('button', { class: 'btn btn-primary', id: 'detect-game' }, [
                createSVG('search', 'w-5 h-5', '<circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/>'),
                'Auto-Detect',
              ]),
              createElement('button', { class: 'btn btn-secondary', id: 'browse-game' }, [
                createSVG('folder', 'w-5 h-5', '<path d="M22 19a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h5l2 3h9a2 2 0 0 1 2 2z"/>'),
                'Browse...',
              ]),
            ]),
          ]),
        ]),
      ]),
      
      createElement('div', { class: 'settings-section' }, [
        createElement('h2', { class: 'settings-section-title' }, 'alt:VI Runtime (Built-in)'),
        createElement('div', { class: 'card' }, [
          createElement('div', { class: 'card-content' }, [
            createElement('div', { class: 'flex items-center gap-4 mb-4' }, [
              createElement('div', {
                class: `status-indicator ${gameStore.state.status.vodka_installed ? 'online' : 'offline'}`,
                id: 'settings-vodka-dot'
              }, []),
              createElement('div', {}, [
                createElement('div', { class: 'font-medium', id: 'settings-vodka-status' },
                  gameStore.state.status.vodka_installed ? 'Built-in alt:VI Runtime Ready' : 'Built-in alt:VI Runtime Unavailable'),
                createElement('div', { class: 'text-sm text-muted', id: 'settings-vodka-path' },
                  gameStore.state.status.vodka_path || 'Bundled with alt-VI'),
              ]),
            ]),
            createElement('label', { class: 'form-label', for: 'vodka-path-override' }, 'VODKA runtime path override'),
            createElement('input', { class: 'form-input', id: 'vodka-path-override', type: 'text', placeholder: 'Leave empty to use bundled runtime' }),
            createElement('div', { class: 'flex gap-3 flex-wrap' }, [
              createElement('button', { class: 'btn btn-primary', id: 'detect-vodka' }, [
                createSVG('refresh', 'w-5 h-5', '<polyline points="23 4 23 10 17 10"/><path d="M20.49 15a9 9 0 1 1-2.12-9.36L23 10"/>'),
                'Refresh',
              ]),
              createElement('button', { class: 'btn btn-secondary', id: 'verify-vodka' }, [
                createSVG('check-circle', 'w-5 h-5', '<path d="M22 11.08V12a10 10 0 1 1-5.93-9.14"/><polyline points="22 4 12 14.01 9 11.01"/>'),
                'Verify Runtime',
              ]),
            ]),
          ]),
        ]),
      ]),

      createElement('div', { class: 'settings-section' }, [
        createElement('h2', { class: 'settings-section-title' }, 'Bundled Multiplayer Components'),
        createElement('div', { class: 'card' }, [
          createElement('div', { class: 'card-content' }, [
            createElement('div', { class: 'runtime-grid' }, [
              createElement('div', { class: 'runtime-line' }, [
                createElement('div', {
                  class: `status-indicator ${gameStore.state.status.vimp_installed ? 'online' : 'offline'}`,
                  id: 'settings-vimp-dot'
                }, []),
                createElement('div', { class: 'min-w-0' }, [
                  createElement('div', { class: 'font-medium', id: 'settings-vimp-status' },
                    gameStore.state.status.vimp_installed ? 'Multiplayer Client · Built-in Ready' : 'Multiplayer Client · Built-in Unavailable'),
                  createElement('div', { class: 'text-sm text-muted truncate', id: 'settings-vimp-path' },
                    gameStore.state.status.vimp_path || 'Bundled with alt-VI'),
                ]),
              ]),
              createElement('div', { class: 'runtime-line' }, [
                createElement('div', {
                  class: `status-indicator ${gameStore.state.status.sixm_installed ? 'online' : 'offline'}`,
                  id: 'settings-sixm-dot'
                }, []),
                createElement('div', { class: 'min-w-0' }, [
                  createElement('div', { class: 'font-medium', id: 'settings-sixm-status' },
                    gameStore.state.status.sixm_installed ? 'Online Services Module - Built-in Ready' : 'Online Services Module - Built-in Unavailable'),
                  createElement('div', { class: 'text-sm text-muted truncate', id: 'settings-sixm-path' },
                    gameStore.state.status.sixm_path || 'Bundled with alt-VI'),
                ]),
              ]),
            ]),
          ]),
        ]),
      ]),
      
      createElement('div', { class: 'settings-section' }, [
        createElement('h2', { class: 'settings-section-title' }, 'Runtimes'),
        createElement('div', { class: 'card' }, [
          createElement('div', { class: 'card-content' }, [
            createElement('p', { class: 'text-muted mb-4' }, 'Manage runtime components (DLSS, FSR, Streamline, etc.)'),
            createElement('div', { class: 'table-container' }, [
              createElement('table', { class: 'table', id: 'runtimes-table' }, [
                createElement('thead', {}, [
                  createElement('tr', {}, [
                    createElement('th', {}, 'Runtime'),
                    createElement('th', {}, 'Status'),
                    createElement('th', {}, 'Version'),
                    createElement('th', {}, 'Actions'),
                  ]),
                ]),
                createElement('tbody', { id: 'runtimes-tbody' }, [
                  createElement('tr', {}, [
                    createElement('td', { colspan: '4', class: 'text-center text-muted py-8' }, 'Loading...'),
                  ]),
                ]),
              ]),
            ]),
          ]),
        ]),
      ]),
    ]),
    
    // VODKA v0.8.1 settings
    createElement('div', { class: 'tab-content', id: 'tab-graphics' }, [
      createElement('div', { class: 'settings-section' }, [
        createElement('h2', { class: 'settings-section-title' }, 'VODKA profiles'),
        createElement('p', { class: 'text-muted' }, 'Choose the graphics mode used when launching the game.'),
        createElement('div', { class: 'form-group' }, [
          createElement('label', { class: 'form-label', for: 'graphics-mode' }, 'Graphics mode'),
          createElement('select', { class: 'form-input', id: 'graphics-mode' }, [
            createElement('option', { value: 'series-s' }, 'Series S'),
            createElement('option', { value: 'series-x' }, 'Series X'),
            createElement('option', { value: 'ps5-pro' }, 'PS5 Pro'),
          ]),
        ]),
      ]),
      createElement('div', { id: 'vodka-controls' }),
      createElement('button', { class: 'btn btn-secondary', id: 'reset-graphics' }, 'Reset individual overrides'),
    ]),

    // Online Tab
    createElement('div', { class: 'tab-content', id: 'tab-vimp' }, [
      createElement('div', { class: 'settings-section' }, [
        createElement('h2', { class: 'settings-section-title' }, 'Account'),
        createElement('div', { class: 'settings-grid' }, [
          createElement('div', { class: 'form-group' }, [
            createElement('label', { class: 'form-label', for: 'vimp-username' }, 'Username'),
            createElement('input', { type: 'text', class: 'form-input', id: 'vimp-username', placeholder: 'Enter your username' }),
          ]),
          createElement('div', { class: 'form-group' }, [
            createElement('label', { class: 'form-label', for: 'settings-character-name' }, 'Online Character'),
            createElement('input', { type: 'text', class: 'form-input', id: 'settings-character-name', placeholder: 'Character name shown to other players' }),
          ]),
        ]),
      ]),
      
      createElement('div', { class: 'settings-section' }, [
        createElement('h2', { class: 'settings-section-title' }, 'Voice Chat'),
        createElement('div', { class: 'settings-grid' }, [
          createElement('div', { class: 'form-group' }, [
            createElement('label', { class: 'form-checkbox' }, [
              createElement('input', { type: 'checkbox', id: 'vimp-voice-enabled' }),
              createElement('label', { for: 'vimp-voice-enabled' }, 'Enable Voice Chat'),
            ]),
          ]),
          createElement('div', { class: 'form-group' }, [
            createElement('label', { class: 'form-checkbox' }, [
              createElement('input', { type: 'checkbox', id: 'vimp-voice-ptt' }),
              createElement('label', { for: 'vimp-voice-ptt' }, 'Push to Talk'),
            ]),
          ]),
          createElement('div', { class: 'form-group' }, [
            createElement('label', { class: 'form-label', for: 'vimp-voice-ptt-key' }, 'Push to Talk Key'),
            createElement('input', { type: 'text', class: 'form-input', id: 'vimp-voice-ptt-key', value: 'V', readonly: true }),
          ]),
          createElement('div', { class: 'form-group' }, [
            createElement('label', { class: 'form-label', for: 'vimp-voice-input' }, 'Input Device'),
            createDropdown({
              id: 'vimp-voice-input',
              value: '',
              options: [{ value: '', label: 'Default' }],
            }),
          ]),
          createElement('div', { class: 'form-group' }, [
            createElement('label', { class: 'form-label', for: 'vimp-voice-output' }, 'Output Device'),
            createDropdown({
              id: 'vimp-voice-output',
              value: '',
              options: [{ value: '', label: 'Default' }],
            }),
          ]),
        ]),
      ]),
    ]),
    
    // Updates Tab
    createElement('div', { class: 'tab-content', id: 'tab-updates' }, [
      createElement('div', { class: 'settings-section' }, [
        createElement('h2', { class: 'settings-section-title' }, 'Auto-Updates'),
        createElement('div', { class: 'settings-grid' }, [
          createElement('div', { class: 'form-group' }, [
            createElement('label', { class: 'form-checkbox' }, [
              createElement('input', { type: 'checkbox', id: 'updates-auto-check' }),
              createElement('label', { for: 'updates-auto-check' }, 'Check for updates on startup'),
            ]),
          ]),
          createElement('div', { class: 'form-group' }, [
            createElement('label', { class: 'form-checkbox' }, [
              createElement('input', { type: 'checkbox', id: 'updates-auto-download' }),
              createElement('label', { for: 'updates-auto-download' }, 'Automatically download updates'),
            ]),
          ]),
        ]),
      ]),
      
      createElement('div', { class: 'settings-section' }, [
        createElement('h2', { class: 'settings-section-title' }, 'Current Version'),
        createElement('div', { class: 'card' }, [
          createElement('div', { class: 'card-content' }, [
            createElement('div', { class: 'flex items-center gap-4' }, [
              createElement('div', { class: 'font-medium' }, 'Launcher Version:'),
              createElement('div', { class: 'font-mono text-accent', id: 'current-version' }, 'Loading...'),
            ]),
            createElement('div', { class: 'mt-4 flex gap-3' }, [
              createElement('button', { class: 'btn btn-primary', id: 'check-updates' }, [
                createSVG('refresh', 'w-5 h-5', '<polyline points="23 4 23 10 17 10"/><path d="M20.49 15a9 9 0 1 1-2.12-9.36L23 10"/>'),
                'Check for Updates',
              ]),
            ]),
          ]),
        ]),
      ]),
      
      createElement('div', { class: 'settings-section' }, [
        createElement('h2', { class: 'settings-section-title' }, 'Release Channel'),
        createElement('div', { class: 'settings-grid' }, [
          createElement('div', { class: 'form-group' }, [
            createElement('label', { class: 'form-label', for: 'release-channel' }, 'Channel'),
            createDropdown({
              id: 'release-channel',
              value: 'stable',
              options: [
                { value: 'stable', label: 'Stable' },
                { value: 'beta', label: 'Beta' },
                { value: 'alpha', label: 'Alpha' },
              ],
            }),
          ]),
        ]),
      ]),
    ]),
    
    // Advanced Tab
    createElement('div', { class: 'tab-content', id: 'tab-advanced' }, [
      createElement('div', { class: 'settings-section' }, [
        createElement('h2', { class: 'settings-section-title' }, 'Developer Options'),
        createElement('div', { class: 'settings-grid' }, [
          createElement('div', { class: 'form-group' }, [
            createElement('label', { class: 'form-checkbox' }, [
              createElement('input', { type: 'checkbox', id: 'dev-mode' }),
              createElement('label', { for: 'dev-mode' }, 'Enable Developer Mode'),
            ]),
          ]),
          createElement('div', { class: 'form-group' }, [
            createElement('label', { class: 'form-checkbox' }, [
              createElement('input', { type: 'checkbox', id: 'debug-logs' }),
              createElement('label', { for: 'debug-logs' }, 'Enable Debug Logging'),
            ]),
          ]),
          createElement('div', { class: 'form-group' }, [
            createElement('label', { class: 'form-checkbox' }, [
              createElement('input', { type: 'checkbox', id: 'show-console' }),
              createElement('label', { for: 'show-console' }, 'Show Console Window'),
            ]),
          ]),
        ]),
      ]),
      
      createElement('div', { class: 'settings-section' }, [
        createElement('h2', { class: 'settings-section-title' }, 'Data Management'),
        createElement('div', { class: 'card' }, [
          createElement('div', { class: 'card-content' }, [
            createElement('div', { class: 'flex flex-col gap-3' }, [
              createElement('button', { class: 'btn btn-secondary justify-start', id: 'open-config-folder' }, [
                createSVG('folder', 'w-5 h-5', '<path d="M22 19a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h5l2 3h9a2 2 0 0 1 2 2z"/>'),
                'Open Config Folder',
              ]),
              createElement('button', { class: 'btn btn-secondary justify-start', id: 'open-logs-folder' }, [
                createSVG('folder', 'w-5 h-5', '<path d="M22 19a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h5l2 3h9a2 2 0 0 1 2 2z"/>'),
                'Open Logs Folder',
              ]),
              createElement('button', { class: 'btn btn-danger justify-start', id: 'reset-all-data' }, [
                createSVG('trash', 'w-5 h-5', '<polyline points="3 6 5 6 21 6"/><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/>'),
                'Reset All Launcher Data',
              ]),
            ]),
          ]),
        ]),
      ]),
      
      createElement('div', { class: 'settings-section' }, [
        createElement('h2', { class: 'settings-section-title' }, 'About'),
        createElement('div', { class: 'card' }, [
          createElement('div', { class: 'card-content' }, [
            createElement('div', { class: 'flex items-center gap-4 mb-4' }, [
              createElement('div', { class: 'logo-icon' }, 'VI'),
              createElement('div', {}, [
                createElement('div', { class: 'font-medium text-lg' }, 'alt-VI Launcher'),
                createElement('div', { class: 'text-sm text-muted' }, [
                  'Version ',
                  createElement('span', { id: 'about-version' }, 'Loading...'),
                ]),
              ]),
            ]),
            createElement('div', { class: 'text-sm text-muted space-y-1' }, [
              createElement('div', {}, 'A unified launcher for GTA VI multiplayer'),
              createElement('div', {}, 'One runtime, one server browser, one character system'),
              createElement('div', {}, 'Built with Tauri, Rust, and TypeScript'),
            ]),
            createElement('div', { class: 'mt-4 flex gap-3' }, [
              createElement('button', { class: 'btn btn-secondary', id: 'view-license' }, 'View License'),
              createElement('button', { class: 'btn btn-secondary', id: 'view-credits' }, 'Credits & Attributions'),
              createElement('button', { class: 'btn btn-secondary', id: 'report-issue' }, 'Report Issue'),
            ]),
          ]),
        ]),
      ]),

      createElement('div', { class: 'settings-section', id: 'credits-attributions' }, [
        createElement('h2', { class: 'settings-section-title' }, 'Credits & Attributions'),
        createElement('div', { class: 'card' }, [
          createElement('div', { class: 'card-content credits-list' }, [
            createElement('p', { class: 'text-muted mb-4' }, 'alt:VI builds on the work of these open projects. Component licenses and source credits are listed here.'),
            createElement('div', { class: 'credit-item' }, [
              createElement('div', { class: 'credit-name' }, 'Multiplayer foundation'),
              createElement('div', { class: 'text-sm text-muted' }, 'Multiplayer protocol, client and server runtime. GPL-3.0-or-later. See bundled license notices for upstream attribution.'),
            ]),
            createElement('div', { class: 'credit-item' }, [
              createElement('div', { class: 'credit-name' }, 'SixM'),
              createElement('div', { class: 'text-sm text-muted' }, 'Online services module and server ban handling adapted from SixM. MIT license. https://github.com/DerpyLeader/SixM'),
            ]),
            createElement('div', { class: 'credit-item' }, [
              createElement('div', { class: 'credit-name' }, 'VODKA'),
              createElement('div', { class: 'text-sm text-muted' }, 'Runtime, compatibility layer, runtime downloader and shader preparation tooling. https://github.com/VODKA-dev'),
            ]),
            createElement('div', { class: 'credit-item' }, [
              createElement('div', { class: 'credit-name' }, 'Open-source components'),
              createElement('div', { class: 'text-sm text-muted' }, 'Tauri, Rust, tokio, reqwest, serde, zip, Lua 5.4, SQLite, mlua and rusqlite. Full license texts ship with their respective projects.'),
            ]),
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
  
  // Event listeners
  page.querySelector('#vodka-path-override')?.addEventListener('change', (e) => {
    settingsStore.updateSetting('vodka_path', (e.target as HTMLInputElement).value.trim() || null);
  });
  page.querySelector('#theme')?.addEventListener('change', (e) => {
    settingsStore.updateSetting('theme', (e.target as HTMLSelectElement).value);
  });
  
  page.querySelector('#language')?.addEventListener('change', (e) => {
    settingsStore.updateSetting('language', (e.target as HTMLSelectElement).value);
  });
  
  page.querySelector('#start-minimized')?.addEventListener('change', (e) => {
    settingsStore.updateSetting('start_minimized', (e.target as HTMLInputElement).checked);
  });
  
  page.querySelector('#close-to-tray')?.addEventListener('change', (e) => {
    settingsStore.updateSetting('close_to_tray', (e.target as HTMLInputElement).checked);
  });
  
  page.querySelector('#auto-update')?.addEventListener('change', (e) => {
    settingsStore.updateSetting('auto_update', (e.target as HTMLInputElement).checked);
  });

  page.querySelector('#allow-legacy-servers')?.addEventListener('change', (e) => {
    settingsStore.updateSetting('allow_legacy_servers', (e.target as HTMLInputElement).checked);
  });

  page.querySelector('#open-setup-wizard')?.addEventListener('click', () => {
    window.dispatchEvent(new CustomEvent('open-first-run-setup'));
  });
  
  // Game paths
  page.querySelector('#detect-game')?.addEventListener('click', async () => {
    try {
      const status = await window.__TAURI__.invoke('detect_game_installation');
      gameStore.updateStatus(status);
      updateGameUI(status);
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
  
  page.querySelector('#browse-game')?.addEventListener('click', async () => {
    try {
      const path = await window.__TAURI__.invoke('select_folder', { title: 'Select GTA VI Installation Directory' });
      if (path) {
        // Persist and wait before asking the backend to detect from the saved path.
        await settingsStore.updateSetting('game_install_path', path);
        const status = await window.__TAURI__.invoke('detect_game_installation');
        gameStore.updateStatus(status);
        updateGameUI(status);
        notifications.add({
          title: 'Game Folder Saved',
          message: path,
          level: 'success',
        });
      }
    } catch (e: any) {
      console.error('Browse game failed:', e);
      notifications.add({
        title: 'Invalid Game Folder',
        message: String(e?.message || e),
        level: 'error',
      });
    }
  });
  
  page.querySelector('#detect-vodka')?.addEventListener('click', async () => {
    try {
      const status = await window.__TAURI__.invoke('detect_vodka_installation');
      gameStore.updateStatus(status);
      updateGameUI(status);
      notifications.add({
        title: 'Built-in Runtime Ready',
        message: status.vodka_path || 'Bundled alt:VI runtime located',
        level: 'success',
      });
    } catch (e: any) {
      console.error('Detection failed:', e);
      notifications.add({
        title: 'Runtime Unavailable',
        message: String(e?.message || e),
        level: 'error',
      });
    }
  });

  page.querySelector('#verify-vodka')?.addEventListener('click', async () => {
    try {
      const result = await window.__TAURI__.invoke('verify_vodka_installation');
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
          message: 'All built-in alt:VI runtime components were found.',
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
  
  // Runtimes
  loadRuntimes();
  page.querySelector('#runtimes-tbody')?.addEventListener('click', async (e) => {
    const btn = (e.target as HTMLElement).closest('button');
    if (btn?.getAttribute('data-action') === 'install') {
      const runtime = btn.getAttribute('data-runtime');
      if (runtime && btn instanceof HTMLButtonElement) {
        btn.disabled = true;
        try {
          await window.__TAURI__.invoke('install_runtime', { runtimeName: runtime });
          notifications.add({
            title: 'Runtime Installed',
            message: `${btn.getAttribute('data-runtime-name') || runtime} installation completed.`,
            level: 'success',
          });
          await loadRuntimes();
        } catch (e: any) {
          console.error('Install failed:', e);
          notifications.add({
            title: 'Runtime Install Failed',
            message: String(e?.message || e),
            level: 'error',
          });
          btn.disabled = false;
        }
      }
    }
  });
  
  const controls = page.querySelector('#vodka-controls')!;
  const fields = new Map<string, HTMLSelectElement | HTMLInputElement>();
  for (const [title, filter] of [
    ['Graphics and controls', (d: typeof vodkaCatalog[number]) => !d.advanced && !d.key.startsWith('launch.')],
    ['Advanced graphics', (d: typeof vodkaCatalog[number]) => d.advanced && !d.key.startsWith('launch.')],
    ['Launch options', (d: typeof vodkaCatalog[number]) => d.key.startsWith('launch.') && d.key !== 'launch.console'],
  ] as const) {
    const grid = createElement('div', { class: 'settings-grid' });
    controls.appendChild(createElement('details', { class: 'settings-section', open: title === 'Graphics and controls' ? 'open' : undefined }, [
      createElement('summary', { class: 'settings-section-title' }, title), grid,
    ]));
    for (const def of vodkaCatalog.filter(filter)) {
      const id = 'vodka-' + def.key;
      const field = def.choices.length && def.key !== 'launch.ds_lightbar'
        ? createElement('select', { id, class: 'form-input' }, [
            createElement('option', { value: 'default' }, 'Default'),
            ...def.choices.map(value => createElement('option', { value }, value)),
          ])
        : createElement('input', { id, class: 'form-input', placeholder: def.key === 'launch.ds_lightbar' ? 'dynamic or #RRGGBB' : 'Default', type: 'text' });
      fields.set(def.key, field);
      grid.appendChild(createElement('div', { class: 'form-group' }, [
        createElement('label', { class: 'form-label', for: id }, def.label), field,
        createElement('small', { class: 'text-muted' }, def.description),
      ]));
      field.addEventListener('change', () => { void saveGraphicsSettings(); });
    }
  }
  function showGraphicsValues(values: Record<string, string>) {
    for (const [key, field] of fields) field.value = values[key] || (field instanceof HTMLSelectElement ? 'default' : '');
  }
  function saveGraphicsSettings() {
    const graphics = { ...settingsStore.state.settings.graphics };
    const previous: Record<string, string> = graphics.vodka || {};
    const values: Record<string, string> = {};
    if (previous['launch.console']) values['launch.console'] = previous['launch.console'];
    for (const [key, field] of fields) {
      if (field.value && field.value !== 'default') values[key] = field.value;
      else if (previous[key] && !key.startsWith('launch.')) values[key] = 'default';
    }
    graphics.vodka = values;
    settingsStore.state.settings.graphics = graphics;
    pendingGraphicsSave = pendingGraphicsSave.then(async () => {
      try {
        await window.__TAURI__.invoke('set_graphics_settings', { settings: graphics });
      } catch (e: any) {
        notifications.add({ title: 'Save Failed', message: String(e?.message || e), level: 'error' });
      }
    });
    return pendingGraphicsSave;
  }
  page.querySelector('#reset-graphics')?.addEventListener('click', () => {
    for (const field of fields.values()) field.value = field instanceof HTMLSelectElement ? 'default' : '';
    void saveGraphicsSettings();
  });
  const graphicsMode = page.querySelector('#graphics-mode') as HTMLSelectElement;
  let pendingGraphicsSave = Promise.resolve();
  graphicsMode.addEventListener('change', () => {
    const previous = settingsStore.state.settings.graphics.console_profile || 'series-s';
    const preset = graphicsMode.value;
    graphicsMode.disabled = true;
    pendingGraphicsSave = pendingGraphicsSave.then(async () => {
      try {
        const graphics = await window.__TAURI__.invoke('apply_graphics_preset', { preset });
        settingsStore.state.settings.graphics = graphics;
        showGraphicsValues(graphics.vodka || {});
        notifications.add({ title: 'Graphics mode saved', message: graphicsMode.selectedOptions[0].textContent || preset, level: 'success' });
      } catch (e: any) {
        graphicsMode.value = previous;
        notifications.add({ title: 'Save Failed', message: String(e?.message || e), level: 'error' });
      } finally {
        graphicsMode.disabled = false;
      }
    });
  });

  // Online settings
  page.querySelector('#vimp-username')?.addEventListener('change', (e) => {
    const value = (e.target as HTMLInputElement).value;
    settingsStore.updateSetting('vimp_username', value || null);
    if (value) useVimpStore.setUsername(value);
  });

  page.querySelector('#settings-character-name')?.addEventListener('change', (e) => {
    const value = (e.target as HTMLInputElement).value.trim();
    settingsStore.updateSetting('character_name', value || null);
    if (value) useVimpStore.setCharacter(value);
  });
  
  page.querySelector('#vimp-voice-enabled')?.addEventListener('change', (e) => {
    settingsStore.updateSetting('vimp_voice_enabled', (e.target as HTMLInputElement).checked);
  });
  
  page.querySelector('#vimp-voice-ptt')?.addEventListener('change', (e) => {
    settingsStore.updateSetting('vimp_voice_ptt', (e.target as HTMLInputElement).checked);
  });

  page.querySelector('#vimp-voice-input')?.addEventListener('change', (e) => {
    settingsStore.updateSetting('vimp_voice_input_device', (e.target as HTMLSelectElement).value || null);
  });

  page.querySelector('#vimp-voice-output')?.addEventListener('change', (e) => {
    settingsStore.updateSetting('vimp_voice_output_device', (e.target as HTMLSelectElement).value || null);
  });
  
  // Updates
  page.querySelector('#updates-auto-check')?.addEventListener('change', (e) => {
    settingsStore.updateSetting('check_updates_on_start', (e.target as HTMLInputElement).checked);
  });
  
  page.querySelector('#check-updates')?.addEventListener('click', async () => {
    const btn = page.querySelector('#check-updates') as HTMLButtonElement;
    btn.disabled = true;
    btn.innerHTML = '<svg class="w-5 h-5 animate-spin" viewBox="0 0 24 24"><circle cx="12" cy="12" r="10" stroke="currentColor" stroke-width="3" fill="none" stroke-dasharray="30 60" stroke-linecap="round"/></svg> Checking...';
    
    try {
      const update = await window.__TAURI__.invoke('check_updates');
      if (update) {
        notifications.add({
          title: 'Update Available',
          message: `Version ${update.version} is available.`,
          level: 'info',
        });
      } else {
        notifications.add({
          title: 'Up to Date',
          message: 'You are on the latest version.',
          level: 'success',
        });
      }
    } catch (e: any) {
      console.error('Update check failed:', e);
      notifications.add({
        title: 'Update Check Failed',
        message: String(e?.message || e),
        level: 'warning',
      });
    } finally {
      btn.disabled = false;
      btn.innerHTML = '<svg class="w-5 h-5" viewBox="0 0 24 24"><polyline points="23 4 23 10 17 10"/><path d="M20.49 15a9 9 0 1 1-2.12-9.36L23 10"/></svg> Check for Updates';
    }
  });
  
  page.querySelector('#release-channel')?.addEventListener('change', (e) => {
    settingsStore.updateSetting('release_channel', (e.target as HTMLSelectElement).value);
  });
  
  // Advanced
  page.querySelector('#open-config-folder')?.addEventListener('click', async () => {
    try {
      await window.__TAURI__.invoke('open_config_folder');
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
  
  page.querySelector('#reset-all-data')?.addEventListener('click', async () => {
    if (confirm('This will reset ALL launcher data including settings, profiles, and caches. Are you sure?')) {
      try {
        await window.__TAURI__.invoke('reset_all_data');
        location.reload();
      } catch (e: any) {
        console.error('Reset failed:', e);
        notifications.add({
          title: 'Reset Failed',
          message: String(e?.message || e),
          level: 'error',
        });
      }
    }
  });
  
  page.querySelector('#view-license')?.addEventListener('click', async () => {
    try {
      await window.__TAURI__.invoke('open_external_url', { url: 'https://github.com/alt-VI/launcher/blob/main/LICENSE' });
    } catch (e: any) {
      notifications.add({ title: 'Error', message: String(e?.message || e), level: 'error' });
    }
  });

  page.querySelector('#view-credits')?.addEventListener('click', async () => {
    document.querySelector('#credits-attributions')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  });
  
  page.querySelector('#report-issue')?.addEventListener('click', async () => {
    try {
      await window.__TAURI__.invoke('open_external_url', { url: 'https://github.com/alt-VI/launcher/issues/new' });
    } catch (e: any) {
      notifications.add({ title: 'Error', message: String(e?.message || e), level: 'error' });
    }
  });
  
  // Listen for settings changes
  settingsStore.subscribe(loadSettings);
  gameStore.subscribe(() => updateGameUI(gameStore.state.status));
  updateGameUI(gameStore.state.status);
  
  async function loadSettings() {
    const settings = settingsStore.state.settings;
    
    (page.querySelector('#theme') as HTMLSelectElement).value = settings.theme;
    (page.querySelector('#vodka-path-override') as HTMLInputElement).value = settings.vodka_path || '';
    (page.querySelector('#language') as HTMLSelectElement).value = settings.language;
    (page.querySelector('#start-minimized') as HTMLInputElement).checked = settings.start_minimized;
    (page.querySelector('#close-to-tray') as HTMLInputElement).checked = settings.close_to_tray;
    (page.querySelector('#auto-update') as HTMLInputElement).checked = settings.auto_update;
    (page.querySelector('#allow-legacy-servers') as HTMLInputElement).checked = !!settings.allow_legacy_servers;

    const buildSummary = page.querySelector('#build-resources-summary');
    if (buildSummary) {
      if (settings.build_profile === 'custom') {
        const workers = settings.build_worker_threads > 0 ? `${settings.build_worker_threads} shader workers` : 'Auto shader workers';
        const jobs = settings.build_parallel_jobs > 0 ? `${settings.build_parallel_jobs} parallel jobs` : 'Auto parallel jobs';
        const memory = settings.build_memory_mb > 0 ? `${settings.build_memory_mb} MiB memory budget` : 'Auto memory budget';
        buildSummary.textContent = `Custom: ${workers}, ${jobs}, ${memory}.`;
      } else {
        buildSummary.textContent = 'Recommended: uses all detected CPU threads and parallel jobs (maximum resources).';
      }
    }
    
    (page.querySelector('#vimp-username') as HTMLInputElement).value = settings.vimp_username || '';
    const characterInput = page.querySelector('#settings-character-name') as HTMLInputElement | null;
    if (characterInput) characterInput.value = settings.character_name || '';
    (page.querySelector('#vimp-voice-enabled') as HTMLInputElement).checked = settings.vimp_voice_enabled;
    (page.querySelector('#vimp-voice-ptt') as HTMLInputElement).checked = settings.vimp_voice_ptt;
    (page.querySelector('#vimp-voice-ptt-key') as HTMLInputElement).value = settings.vimp_voice_ptt_key || 'V';
    (page.querySelector('#vimp-voice-input') as HTMLSelectElement).value = settings.vimp_voice_input_device || '';
    (page.querySelector('#vimp-voice-output') as HTMLSelectElement).value = settings.vimp_voice_output_device || '';
    
    (page.querySelector('#updates-auto-check') as HTMLInputElement).checked = settings.check_updates_on_start;
    const releaseChannel = (settings as any).release_channel || 'stable';
    const releaseSelect = page.querySelector('#release-channel') as HTMLSelectElement | null;
    if (releaseSelect) releaseSelect.value = releaseChannel;
    
    await loadGraphicsSettings();
    await loadVersion();
  }

  let versionLoaded = false;
  async function loadVersion() {
    if (versionLoaded) return;
    try {
      const version = await window.__TAURI__.invoke('get_current_version');
      versionLoaded = true;
      const current = page.querySelector('#current-version');
      const about = page.querySelector('#about-version');
      if (current) current.textContent = version;
      if (about) about.textContent = version;
    } catch (e) {
      console.error('Failed to load version:', e);
    }
  }
  
  function updateGameUI(status: any) {
    const setText = (id: string, text: string) => {
      const el = page.querySelector(`#${id}`) as HTMLElement | null;
      if (el) el.textContent = text;
    };
    const setDot = (id: string, online: boolean) => {
      const dot = page.querySelector(`#${id}`);
      if (!dot) return;
      dot.classList.toggle('online', online);
      dot.classList.toggle('offline', !online);
    };

    setText('settings-game-status', status.installed ? 'GTA VI Found' : 'GTA VI Not Found');
    setText('settings-game-path', status.path || 'Use Auto-Detect or Browse to locate GTA VI');
    setDot('settings-game-dot', !!status.installed);
    setText('settings-vodka-status', status.vodka_installed ? 'Built-in alt:VI Runtime Ready' : 'Built-in alt:VI Runtime Unavailable');
    setText('settings-vodka-path', status.vodka_path || 'Bundled with alt-VI');
    setText('settings-vimp-status', status.vimp_installed ? 'Multiplayer Client - Built-in Ready' : 'Multiplayer Client - Built-in Unavailable');
    setText('settings-vimp-path', status.vimp_path || 'Bundled with alt-VI');
    setText('settings-sixm-status', status.sixm_installed ? 'Online Services Module - Built-in Ready' : 'Online Services Module - Built-in Unavailable');
    setText('settings-sixm-path', status.sixm_path || 'Bundled with alt-VI');
    setDot('settings-vodka-dot', !!status.vodka_installed);
    setDot('settings-vimp-dot', !!status.vimp_installed);
    setDot('settings-sixm-dot', !!status.sixm_installed);
  }
  
  async function loadRuntimes() {
    const tbody = page.querySelector('#runtimes-tbody');
    if (!tbody) return;
    
    try {
      const runtimes = await window.__TAURI__.invoke('get_runtimes_status');
      tbody.innerHTML = '';
      if (!runtimes || runtimes.length === 0) {
        const row = createElement('tr', {}, [
          createElement('td', { colspan: '4', class: 'text-center text-muted py-8' }, 'No runtimes available'),
        ]);
        tbody.appendChild(row);
      } else {
        runtimes.forEach((rt: any) => {
          const slug = rt.slug || String(rt.name || '').toLowerCase().replace(/\s+/g, '-');
          const row = createElement('tr', {}, [
            createElement('td', {}, rt.name),
            createElement('td', {}, [
              createElement('span', { class: `status ${rt.installed ? 'online' : 'offline'}` }, 
                rt.installed ? 'Installed' : 'Not Installed'),
            ]),
            createElement('td', {}, rt.version || 'Unknown'),
            createElement('td', {}, rt.required || !rt.installed ? 
              createElement('button', { 
                class: 'btn btn-primary btn-sm', 
                'data-action': 'install',
                'data-runtime': slug,
                'data-runtime-name': rt.name,
              }, rt.installed ? 'Reinstall' : 'Install') : ''),
          ]);
          tbody.appendChild(row);
        });
      }
      // Load shader cache status
      try {
        const shaderCache = await window.__TAURI__.invoke('get_shader_cache_status');
        const row = createElement('tr', { class: 'runtime-cache-row', style: 'td { border-top: 2px solid var(--border-secondary); }' }, [
          createElement('td', { colspan: '4', style: 'padding: 0;' }, [
            createElement('div', { class: 'runtime-cache-row' }, [
              createElement('div', { class: 'cache-metric' }, [
                createElement('div', { class: 'cache-label' }, 'Shader Cache'),
                createElement('div', { class: 'cache-value' }, shaderCache.ready ? 'Warmed' : 'Not Prepared'),
              ]),
              createElement('div', { class: 'cache-metric' }, [
                createElement('div', { class: 'cache-label' }, 'Cached Entries'),
                createElement('div', { class: 'cache-value' }, String(shaderCache.entries || 0)),
              ]),
              createElement('div', { class: 'cache-metric' }, [
                createElement('div', { class: 'cache-label' }, 'Cache Path'),
                createElement('div', { class: 'cache-value text-xs font-mono text-muted' }, shaderCache.cache_path || ''),
              ]),
              createElement('div', { class: 'cache-metric' }, [
                createElement('div', { class: 'cache-label' }, 'Last Prepared'),
                createElement('div', { class: 'cache-value text-xs' }, shaderCache.prepared_at ? new Date(shaderCache.prepared_at).toLocaleString() : 'Never'),
              ]),
            ]),
          ]),
        ]);
        tbody.appendChild(row);
      } catch (e) {
        console.error('Failed to load shader cache status:', e);
      }
      // Load clothing preview cache status
      try {
        const clothingCache = await window.__TAURI__.invoke('get_clothing_cache_status');
        const row = createElement('tr', { class: 'runtime-cache-row', style: 'td { border-top: 2px solid var(--border-secondary); }' }, [
          createElement('td', { colspan: '4', style: 'padding: 0;' }, [
            createElement('div', { class: 'runtime-cache-row' }, [
              createElement('div', { class: 'cache-metric' }, [
                createElement('div', { class: 'cache-label' }, 'Clothing Preview Cache'),
                createElement('div', { class: 'cache-value' }, `${clothingCache.entries || 0} entries`),
              ]),
              createElement('div', { class: 'cache-metric' }, [
                createElement('div', { class: 'cache-label' }, 'Compressed Size'),
                createElement('div', { class: 'cache-value' }, `${Math.round((clothingCache.total_compressed_bytes || 0) / 1024)} KiB`),
              ]),
              createElement('div', { class: 'cache-metric' }, [
                createElement('div', { class: 'cache-label' }, 'Cache Path'),
                createElement('div', { class: 'cache-value text-xs font-mono text-muted' }, clothingCache.path || ''),
              ]),
              createElement('div', { class: 'cache-metric' }, [
                createElement('div', { class: 'cache-label' }, 'Game Files'),
                createElement('div', { class: 'cache-value' }, clothingCache.game_files_read_only ? 'Read-only (never modified)' : 'Modified ⚠️'),
              ]),
            ]),
          ]),
        ]);
        tbody.appendChild(row);
      } catch (e) {
        console.error('Failed to load clothing cache status:', e);
      }
    } catch (e: any) {
      console.error('Failed to load runtimes:', e);
      tbody.innerHTML = '';
      tbody.appendChild(createElement('tr', {}, [
        createElement('td', { colspan: '4', class: 'text-center text-error py-8' }, `Failed to load runtimes: ${e?.message || e}`),
      ]));
    }
  }

  async function loadGraphicsSettings() {
    try {
      await pendingGraphicsSave;
      const graphics = await window.__TAURI__.invoke('get_graphics_settings');
      settingsStore.state.settings.graphics = graphics;
      graphicsMode.value = graphics.console_profile || 'series-s';
      showGraphicsValues(graphics.vodka || {});
    } catch (e) {
      console.error('Failed to load graphics mode:', e);
      graphicsMode.disabled = true;
    }
  }

  // Upgrade all native checkboxes to theme-styled custom checkboxes.
  page.querySelectorAll('.form-checkbox').forEach((el) => {
    const cb = el as HTMLElement;
    // Avoid double-processing.
    if (cb.querySelector('.checkbox-custom')) return;
    const input = cb.querySelector('input[type="checkbox"]');
    if (!input) return;
    // Replace nested <label> with <span> (invalid HTML otherwise).
    cb.querySelectorAll('label').forEach((labelEl) => {
      const span = document.createElement('span');
      span.textContent = labelEl.textContent || '';
      if (labelEl.getAttribute('for')) {
        span.setAttribute('for', labelEl.getAttribute('for')!);
      }
      span.className = labelEl.className;
      labelEl.replaceWith(span);
    });
    const custom = document.createElement('span');
    custom.className = 'checkbox-custom';
    input.after(custom);
  });

  void loadSettings();
  return page;
}
