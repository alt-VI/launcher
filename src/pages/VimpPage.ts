// Online Page
import { createElement, createSVG } from '../utils/dom';
import { createDropdown } from '../utils/dropdown';
import { useVimpStore } from '../stores/vimp';
import { useSettingsStore } from '../stores/settings';
import { useNotificationStore } from '../stores/notifications';


interface MasterlistServer {
  id: string;
  name: string;
  host: string;
  port: number;
  description: string;
  gamemode?: string | null;
  map?: string | null;
  maxPlayers?: number | null;
  passworded: boolean;
  region?: string | null;
  tags: string[];
  featured: boolean;
  version?: string | null;
  backend?: string | null;
}

interface MasterlistResponse {
  source: 'remote' | 'embedded' | string;
  url: string;
  servers: MasterlistServer[];
  error?: string | null;
}

const MASTERLIST_URL = 'https://raw.githubusercontent.com/alt-VI/masterlist/main/servers.json';

export function VimpPage() {
  const vimpStore = useVimpStore;
  const settingsStore = useSettingsStore;
  const notifications = useNotificationStore;
  
  // Server browser state
  let currentResponse: MasterlistResponse | null = null;
  let loading = true;
  let query = '';
  let joiningId: string | null = null;
  
  // Server browser UI elements (outer scope for event handlers)
  let refreshBtn: HTMLButtonElement;
  // @ts-ignore - assigned in tab content, read via querySelector in setSource
  let sourceBanner: HTMLElement;
  // @ts-ignore - assigned in tab content, read via querySelector in renderLegacyNotice
  let legacyNotice: HTMLElement;
  let searchInput: HTMLInputElement;
  let listContainer: HTMLElement;

function notify(title: string, message: string, level: 'success' | 'error' | 'warning' | 'info') {
    notifications.add({ title, message, level });
  }

function allowLegacy(): boolean {
  return !!settingsStore.state.settings.allow_legacy_servers;
}




function isLegacy(server: MasterlistServer): boolean {
    const backend = (server.backend || 'alt-vi').trim().toLowerCase();
    return backend !== 'alt-vi' && backend !== '';
  }

function backendLabel(server: MasterlistServer): string {
    const backend = (server.backend || '').trim().toLowerCase();
    if (backend === 'vimp' || backend === 'sixm') return 'Legacy';
    return backend ? 'Legacy' : 'Legacy';
  }

function identity() {
    const username =
      (settingsStore.state.settings.vimp_username || vimpStore.state.username || 'Player').trim() || 'Player';
    const character =
      (settingsStore.state.settings.character_name || vimpStore.state.character || username).trim() || username;
    return { username, character };
  }

function setSource(resp: MasterlistResponse | null) {
    const dot = page.querySelector('#masterlist-source-dot');
    const title = page.querySelector('#masterlist-source-title');
    const detail = page.querySelector('#masterlist-source-detail');
    if (!dot || !title || !detail) return;
    const online = resp?.source === 'remote';
    dot.classList.toggle('online', online);
    dot.classList.toggle('offline', !online);
    if (!resp) {
      title.textContent = 'Loading alt-VI/masterlist...';
      detail.textContent = MASTERLIST_URL;
      return;
    }
    const count = resp.servers.length;
    if (online) {
      title.textContent = `alt-VI/masterlist - ${count} server${count === 1 ? '' : 's'}`;
      detail.textContent = resp.url;
    } else {
      title.textContent = `Offline fallback - showing ${count} embedded server${count === 1 ? '' : 's'}`;
      detail.textContent = resp.error
        ? `${resp.error} - built-in default list (localhost:7788) shown.`
        : 'Built-in default list (localhost:7788) shown.';
    }
  }

function matches(server: MasterlistServer): boolean {
    const q = query.trim().toLowerCase();
    if (!q) return true;
    return [
      server.name,
      server.host,
      `${server.host}:${server.port}`,
      server.gamemode || '',
      server.map || '',
      server.region || '',
      ...(server.tags || []),
    ]
      .join(' ')
      .toLowerCase()
      .includes(q);
  }

function renderLegacyNotice(all: MasterlistServer[]) {
    const legacyCount = all.filter(isLegacy).length;
    const allowed = allowLegacy();
    legacyNotice.classList.toggle('hidden', legacyCount === 0);
    if (legacyCount === 0) return;
    const title = page.querySelector('#legacy-servers-title');
    const detail = page.querySelector('#legacy-servers-detail');
    const action = page.querySelector('#legacy-servers-settings-btn') as HTMLButtonElement | null;
    if (allowed) {
      legacyNotice.classList.add('is-allowed');
      if (title) title.textContent = 'Legacy servers are visible';
      if (detail) {
        detail.textContent = `${legacyCount} legacy third-party server${legacyCount === 1 ? '' : 's'} shown because "Allow legacy servers" is enabled in Settings.`;
      }
      if (action) action.classList.add('hidden');
    } else {
      legacyNotice.classList.remove('is-allowed');
      if (title) title.textContent = 'Legacy servers are blocked';
      if (detail) {
        detail.textContent = `${legacyCount} legacy third-party server${legacyCount === 1 ? ' is' : 's are'} hidden. Connections outside the alt:VI network are blocked by default; you can change this in Settings.`;
      }
      if (action) action.classList.remove('hidden');
    }
  }

function serverCard(server: MasterlistServer): HTMLElement {
    const legacy = isLegacy(server);
    const allowed = allowLegacy();
    const passwordInput = server.passworded
      ? createElement('input', {
          type: 'password',
          class: 'form-input masterlist-password',
          placeholder: 'Server password',
          autocomplete: 'off',
        }) as HTMLInputElement
      : null;

    const joinBtn = createElement(
      'button',
      { class: 'btn btn-primary btn-sm join-btn' },
      joiningId === server.id ? 'Joining...' : 'Join',
    ) as HTMLButtonElement;
    joinBtn.disabled = joiningId !== null || (legacy && !allowed);

    const badges: HTMLElement[] = [];
    if (server.featured) badges.push(createElement('span', { class: 'badge badge-accent' }, 'Featured'));
    if (legacy) {
      badges.push(
        createElement(
          'span',
          { class: `badge ${allowed ? 'badge-warning' : 'badge-danger'}`, title: allowed ? 'Legacy third-party backend' : 'Blocked by default' },
          allowed ? backendLabel(server) : `${backendLabel(server)} - blocked`,
        ),
      );
    }
    if (server.passworded) {
      badges.push(
        createElement('span', { class: 'badge', title: 'Password protected' }, [
          createSVG('lock', 'w-3 h-3', '<rect x="3" y="11" width="18" height="11" rx="2" ry="2"/><path d="M7 11V7a5 5 0 0 1 10 0v4"/>'),
          ' Locked',
        ]),
      );
    }
    (server.tags || []).slice(0, 4).forEach((tag) => badges.push(createElement('span', { class: 'badge' }, tag)));

    const details: HTMLElement[] = [
      createElement('span', { class: 'server-detail' }, [
        createSVG('globe', 'w-4 h-4', '<circle cx="12" cy="12" r="10"/><line x1="2" y1="12" x2="22" y2="12"/><path d="M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10z"/>'),
        createElement('span', {}, `${server.host}:${server.port}`),
      ]),
    ];
    if (server.gamemode) {
      details.push(
        createElement('span', { class: 'server-detail' }, [
          createSVG('map-pin', 'w-4 h-4', '<path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z"/><circle cx="12" cy="10" r="3"/>'),
          createElement('span', {}, server.gamemode),
        ]),
      );
    }
    if (server.map) details.push(createElement('span', { class: 'server-detail' }, `Map: ${server.map}`));
    if (server.maxPlayers) details.push(createElement('span', { class: 'server-detail' }, `Max ${server.maxPlayers} players`));
    if (server.region) details.push(createElement('span', { class: 'server-detail' }, `Region: ${server.region}`));
    if (server.version) details.push(createElement('span', { class: 'server-detail' }, `v${server.version}`));

    const actionChildren: HTMLElement[] = [];
    if (passwordInput) actionChildren.push(passwordInput);
    actionChildren.push(joinBtn);

    const cardClasses = ['server-card'];
    if (server.featured) cardClasses.push('featured');
    if (legacy && !allowed) cardClasses.push('is-blocked');

    const card = createElement(
      'div',
      { class: cardClasses.join(' '), 'data-server-id': server.id },
      [
        createElement('div', { class: 'server-info' }, [
          createElement('div', { class: 'server-name-row' }, [
            createElement('span', { class: 'server-name' }, server.name || `${server.host}:${server.port}`),
            ...badges,
          ]),
          server.description
            ? createElement('p', { class: 'server-description text-sm text-muted' }, server.description)
            : null,
          createElement('div', { class: 'server-details' }, details),
        ]),
        createElement('div', { class: 'server-actions' }, actionChildren),
      ].filter(Boolean) as HTMLElement[],
    );

    if (legacy && !allowed && passwordInput) passwordInput.disabled = true;

    joinBtn.addEventListener('click', async (e) => {
      e.stopPropagation();
      if (joiningId) return;
      if (legacy && !allowLegacy()) {
        notify(
          'Server Blocked',
          'Legacy third-party servers are blocked by default. Enable "Allow legacy servers" in Settings to connect.',
          'warning',
        );
        return;
      }
      const password = passwordInput?.value || undefined;
      if (server.passworded && passwordInput && !password) {
        passwordInput.focus();
        notify('Password Required', `${server.name} is password protected. Enter the password to join.`, 'warning');
        return;
      }
      joiningId = server.id;
      render();
      const { username, character } = identity();
      try {
        const address = await window.__TAURI__.invoke('join_masterlist_server', {
          server,
          username,
          character,
          password,
        }) as string;
        notify(
          'Connecting',
          `Launching GTA VI with the alt:VI connection module - joining ${server.name} (${address}) as ${character}.`,
          'success',
        );
      } catch (err: any) {
        console.error('Join failed:', err);
        notify('Join Failed', String(err?.message || err), 'error');
      } finally {
        joiningId = null;
        render();
      }
    });

    return card;
  }

function render() {
    listContainer.innerHTML = '';
    const all = currentResponse?.servers || [];
    renderLegacyNotice(all);
    if (loading && !currentResponse) {
      listContainer.appendChild(
        createElement('div', { class: 'card' }, [
          createElement('div', { class: 'text-muted' }, 'Fetching servers from alt-VI/masterlist...'),
        ]),
      );
      return;
    }
    const allowed = allowLegacy();
    const visible = all.filter((server) => allowed || !isLegacy(server));
    const servers = visible.filter(matches);
    if (servers.length === 0) {
      const hiddenCount = all.length - visible.length;
      let emptyTitle: string;
      let emptyText: string;
      if (all.length === 0) {
        emptyTitle = 'No servers in the masterlist';
        emptyText = 'The alt-VI/masterlist repository returned no servers. Refresh to try again.';
      } else if (visible.length === 0 && hiddenCount > 0) {
        emptyTitle = 'Only blocked legacy servers are listed';
        emptyText = 'Enable "Allow legacy servers" in Settings if you want to see and join them.';
      } else {
        emptyTitle = 'No servers match your search';
        emptyText = 'Clear the search box or refresh the list.';
      }
      listContainer.appendChild(
        createElement('div', { class: 'card empty-state' }, [
          createElement('div', { class: 'text-center' }, [
            createSVG('server', 'w-12 h-12 text-muted mx-auto mb-4', '<rect x="2" y="2" width="20" height="20" rx="2" ry="2"/><line x1="6" y1="6" x2="6.01" y2="6"/><line x1="6" y1="12" x2="6.01" y2="12"/><line x1="6" y1="18" x2="6.01" y2="18"/>'),
            createElement('div', { class: 'font-medium mb-2' }, emptyTitle),
            createElement('p', { class: 'text-muted' }, emptyText),
          ]),
        ]),
      );
      return;
    }
    servers.forEach((server) => listContainer.appendChild(serverCard(server)));
  }

async function refreshMasterlist(showToast = false) {
    if (loading) return;
    loading = true;
    refreshBtn.disabled = true;
    refreshBtn.classList.add('hidden');
    render();
    try {
      const resp = await window.__TAURI__.invoke('get_masterlist') as MasterlistResponse;
      currentResponse = resp;
      setSource(resp);
      if (resp.source !== 'remote' && resp.error) {
        notify('Masterlist Offline', `${resp.error}. Showing the built-in default server (localhost:7788).`, 'warning');
      } else if (showToast) {
        const hidden = resp.servers.filter(isLegacy).length;
        const hiddenNote = hidden > 0 && !allowLegacy() ? ` (${hidden} legacy blocked)` : '';
        notify('Masterlist Updated', `${resp.servers.length} server${resp.servers.length === 1 ? '' : 's'} loaded from alt-VI/masterlist${hiddenNote}.`, 'success');
      }
    } catch (err: any) {
      console.error('Failed to fetch masterlist:', err);
      currentResponse = {
        source: 'embedded',
        url: MASTERLIST_URL,
        servers: [],
        error: String(err?.message || err),
      };
      setSource(currentResponse);
      notify('Masterlist Failed', String(err?.message || err), 'error');
    } finally {
      loading = false;
      refreshBtn.disabled = false;
      refreshBtn.classList.remove('hidden');
      render();
    }
  }
  
  const page = createElement('div', { id: 'page-online', class: 'page' }, [
    createElement('div', { class: 'page-header' }, [
      createElement('div', {}, [
        createElement('h1', { class: 'page-title' }, 'Online'),
        createElement('p', { class: 'page-subtitle' }, 'Multiplayer mod for GTA VI - Lua scripting, voice chat, resources'),
      ]),
    ]),
    
    // Tabs
    createElement('div', { class: 'tabs' }, [
      createElement('button', { class: 'tab active', 'data-tab': 'servers' }, 'Servers'),
      createElement('button', { class: 'tab', 'data-tab': 'overview' }, 'Overview'),
      createElement('button', { class: 'tab', 'data-tab': 'resources' }, 'Resources'),
      createElement('button', { class: 'tab', 'data-tab': 'scripting' }, 'Scripting'),
      createElement('button', { class: 'tab', 'data-tab': 'voice' }, 'Voice Chat'),
      createElement('button', { class: 'tab', 'data-tab': 'server' }, 'Host Server'),
    ]),
    
    // Servers Tab (Masterlist Browser)
    createElement('div', { class: 'tab-content active', id: 'tab-servers' }, [
      (sourceBanner = createElement('div', { class: 'masterlist-banner', id: 'masterlist-source' }, [
        createElement('span', { class: 'status-indicator offline', id: 'masterlist-source-dot' }),
        createElement('div', { class: 'masterlist-source-text' }, [
          createElement('div', { class: 'font-medium', id: 'masterlist-source-title' }, 'Loading alt-VI/masterlist...'),
          createElement('div', { class: 'text-sm text-muted truncate', id: 'masterlist-source-detail' }, MASTERLIST_URL),
        ]),
        (refreshBtn = createElement('button', { class: 'btn btn-secondary btn-sm', id: 'refresh-masterlist-btn' }, [
          createSVG('refresh', 'w-4 h-4', '<polyline points="23 4 23 10 17 10"/><polyline points="1 20 1 14 7 14"/><path d="M3.51 9a9 9 0 0 1 14.85-3.36L23 10M1 14l4.64 4.36A9 9 0 0 0 20.49 15"/>'),
          'Refresh',
        ])),
      ])),
      (legacyNotice = createElement('div', { class: 'masterlist-banner legacy-banner hidden', id: 'legacy-servers-notice' }, [
        createSVG('shield', 'w-5 h-5 legacy-banner-icon', '<path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/>'),
        createElement('div', { class: 'masterlist-source-text' }, [
          createElement('div', { class: 'font-medium', id: 'legacy-servers-title' }, 'Legacy servers are blocked'),
          createElement('div', { class: 'text-sm text-muted', id: 'legacy-servers-detail' }, ''),
        ]),
        createElement('button', { class: 'btn btn-secondary btn-sm', id: 'legacy-servers-settings-btn' }, 'Open Settings'),
      ])),
      createElement('div', { class: 'masterlist-search' }, [
        (searchInput = createElement('input', {
          type: 'text',
          class: 'form-input',
          id: 'server-search',
          placeholder: 'Search servers by name, host, gamemode, region or tag...',
          autocomplete: 'off',
        })),
      ]),
      (listContainer = createElement('div', { class: 'server-list', id: 'masterlist-list' })),
    ]),

    // Overview Tab
    createElement('div', { class: 'tab-content', id: 'tab-overview' }, [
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
  
  

  refreshBtn.addEventListener('click', () => refreshMasterlist(true));
  searchInput.addEventListener('input', (e) => {
    query = (e.target as HTMLInputElement).value || '';
    render();
  });
  page.querySelector('#legacy-servers-settings-btn')?.addEventListener('click', () => {
    window.dispatchEvent(new CustomEvent('navigate', { detail: 'settings' }));
    // Give the settings page a moment to become visible, then jump to General.
    setTimeout(() => {
      document.querySelector('#page-settings .tab[data-tab="general"]')?.dispatchEvent(new MouseEvent('click', { bubbles: true }));
      document.querySelector('#allow-legacy-servers')?.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }, 30);
  });
  window.addEventListener('refresh-masterlist', () => refreshMasterlist(false));

  setSource(null);
  render();
  refreshMasterlist(false);

  // Re-render and re-evaluate blocking whenever settings or identity change.
  settingsStore.subscribe(() => {
    if (!joiningId && !loading) render();
  });
  vimpStore.subscribe(() => {
    if (!joiningId && !loading && currentResponse) render();
  });

  return page;
}