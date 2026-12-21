// Servers Page - alt:VI masterlist browser.
// Locked to alt-VI/masterlist: only entries returned by `get_masterlist` are
// displayed. Selecting Join launches the game with the alt:VI connection
// module active and auto-connects to the selected server.
//
// Servers whose backend is not alt:VI (legacy third-party families) are
// blocked by default; they stay hidden until the user opts in from Settings.
import { createElement, createSVG } from '../utils/dom';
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

const MASTERLIST_URL = 'https://masterlist.altvi.dpdns.org/servers';

export function ServersPage() {
  const vimpStore = useVimpStore;
  const settingsStore = useSettingsStore;
  const notifications = useNotificationStore;

  let currentResponse: MasterlistResponse | null = null;
  let loading = false;
  let query = '';
  let joiningId: string | null = null;

  const page = createElement('div', { id: 'page-servers', class: 'page' });

  // ---------------- Header ----------------
  const refreshBtn = createElement('button', { class: 'btn btn-secondary', id: 'refresh-masterlist-btn' }, [
    createSVG('refresh', 'w-4 h-4', '<polyline points="23 4 23 10 17 10"/><polyline points="1 20 1 14 7 14"/><path d="M3.51 9a9 9 0 0 1 14.85-3.36L23 10M1 14l4.64 4.36A9 9 0 0 0 20.49 15"/>'),
    'Refresh',
  ]);
  page.appendChild(
    createElement('div', { class: 'page-header' }, [
      createElement('div', {}, [
        createElement('h1', { class: 'page-title' }, 'alt:VI Servers'),
        createElement('p', { class: 'page-subtitle' }, 'Official server browser - locked to alt-VI/masterlist. Pick a server and click Join to auto-connect.'),
      ]),
      createElement('div', { class: 'page-actions' }, [refreshBtn]),
    ]),
  );

  // ---------------- Source banner ----------------
  const sourceBanner = createElement('div', { class: 'masterlist-banner', id: 'masterlist-source' }, [
    createElement('span', { class: 'status-indicator offline', id: 'masterlist-source-dot' }),
    createElement('div', { class: 'masterlist-source-text' }, [
      createElement('div', { class: 'font-medium', id: 'masterlist-source-title' }, 'Loading alt-VI/masterlist...'),
      createElement('div', { class: 'text-sm text-muted truncate', id: 'masterlist-source-detail' }, MASTERLIST_URL),
    ]),
  ]);
  page.appendChild(sourceBanner);

  // ---------------- Legacy servers notice ----------------
  const legacyNotice = createElement('div', { class: 'masterlist-banner legacy-banner hidden', id: 'legacy-servers-notice' }, [
    createSVG('shield', 'w-5 h-5 legacy-banner-icon', '<path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/>'),
    createElement('div', { class: 'masterlist-source-text' }, [
      createElement('div', { class: 'font-medium', id: 'legacy-servers-title' }, 'Legacy servers are blocked'),
      createElement('div', { class: 'text-sm text-muted', id: 'legacy-servers-detail' }, ''),
    ]),
    createElement('button', { class: 'btn btn-secondary btn-sm', id: 'legacy-servers-settings-btn' }, 'Open Settings'),
  ]);
  page.appendChild(legacyNotice);

  // ---------------- Search ----------------
  const searchInput = createElement('input', {
    type: 'text',
    class: 'form-input',
    id: 'server-search',
    placeholder: 'Search servers by name, host, gamemode, region or tag...',
    autocomplete: 'off',
  });
  page.appendChild(
    createElement('div', { class: 'masterlist-search' }, [searchInput]),
  );

  // ---------------- Server list ----------------
  const listContainer = createElement('div', { class: 'server-list', id: 'masterlist-list' });
  page.appendChild(listContainer);

  // ---------------- Behaviour ----------------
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

    const isJoining = joiningId === server.id;
    const joinBtn = createElement(
      'button',
      { class: `btn ${isJoining ? 'btn-secondary' : 'btn-primary'} btn-sm join-btn` },
      isJoining ? 'Cancel' : 'Join',
    ) as HTMLButtonElement;
    joinBtn.disabled = (joiningId !== null && !isJoining) || (legacy && !allowed);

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
      if (joiningId === server.id) {
        try {
          await window.__TAURI__.invoke('cancel_join_auth');
          notify('Cancelling', 'Cancelling the server password check...', 'info');
        } catch (err: any) {
          notify('Cancel Failed', String(err?.message || err), 'error');
        }
        return;
      }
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
      render();
    }
  }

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
