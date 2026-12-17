// Servers Page - local "Add Server" list (no masterlist)
import { createElement, createSVG } from '../utils/dom';
import { useVimpStore } from '../stores/vimp';
import { useSettingsStore } from '../stores/settings';
import { useNotificationStore } from '../stores/notifications';

export function ServersPage() {
  const vimpStore = useVimpStore;
  const settingsStore = useSettingsStore;
  const notifications = useNotificationStore;

  const page = createElement('div', { id: 'page-servers', class: 'page' }, [
    createElement('div', { class: 'page-header' }, [
      createElement('div', {}, [
        createElement('h1', { class: 'page-title' }, 'Servers'),
        createElement('p', { class: 'page-subtitle' }, 'Add your own multiplayer servers and join them with alt-VI'),
      ]),
      createElement('div', { class: 'page-actions' }, [
        createElement('button', { class: 'btn btn-primary', id: 'add-server-btn' }, [
          createSVG('plus', 'w-5 h-5', '<line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/>'),
          'Add Server',
        ]),
      ]),
    ]),

    // Server list
    createElement('div', { class: 'server-list', id: 'server-list' }, []),

    // Add/Edit Server modal (hidden by default)
    createElement('div', { class: 'modal-overlay hidden', id: 'server-modal' }, [
      createElement('div', { class: 'modal' }, [
        createElement('div', { class: 'modal-header' }, [
          createElement('h2', { class: 'modal-title', id: 'server-modal-title' }, 'Add Server'),
          createElement('button', { class: 'modal-close', type: 'button', 'aria-label': 'Close' }, [
            createSVG('close', 'w-5 h-5', '<line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/>'),
          ]),
        ]),
        createElement('div', { class: 'modal-body' }, [
          createElement('input', { type: 'hidden', id: 'server-edit-id' }),
          createElement('div', { class: 'form-group' }, [
            createElement('label', { class: 'form-label', for: 'server-name-input' }, 'Server Name'),
            createElement('input', { type: 'text', class: 'form-input', id: 'server-name-input', placeholder: 'My Server', autocomplete: 'off' }),
          ]),
          createElement('div', { class: 'form-row' }, [
            createElement('div', { class: 'form-group' }, [
              createElement('label', { class: 'form-label', for: 'server-host-input' }, 'Server Address'),
              createElement('input', { type: 'text', class: 'form-input', id: 'server-host-input', placeholder: '127.0.0.1 or play.example.com', autocomplete: 'off' }),
            ]),
            createElement('div', { class: 'form-group', style: 'max-width: 120px;' }, [
              createElement('label', { class: 'form-label', for: 'server-port-input' }, 'Port'),
              createElement('input', { type: 'number', class: 'form-input', id: 'server-port-input', value: '7788', min: '1', max: '65535' }),
            ]),
          ]),
          createElement('div', { class: 'form-row' }, [
            createElement('div', { class: 'form-group' }, [
              createElement('label', { class: 'form-label', for: 'server-backend-select' }, 'Server Type'),
              createElement('select', { class: 'form-select', id: 'server-backend-select' }, [
                createElement('option', { value: 'vimp' }, 'VI:MP'),
                createElement('option', { value: 'sixm' }, 'SixM Online'),
              ]),
            ]),
            createElement('div', { class: 'form-group' }, [
              createElement('label', { class: 'form-label', for: 'server-gamemode-input' }, 'Gamemode (optional)'),
              createElement('input', { type: 'text', class: 'form-input', id: 'server-gamemode-input', placeholder: 'freeroam', autocomplete: 'off' }),
            ]),
            createElement('div', { class: 'form-group' }, [
              createElement('label', { class: 'form-label', for: 'server-map-input' }, 'Map (optional)'),
              createElement('input', { type: 'text', class: 'form-input', id: 'server-map-input', placeholder: 'Vice City', autocomplete: 'off' }),
            ]),
          ]),
          createElement('div', { class: 'form-row' }, [
            createElement('div', { class: 'form-group' }, [
              createElement('label', { class: 'form-label', for: 'server-character-input' }, 'Online Character (optional)'),
              createElement('input', { type: 'text', class: 'form-input', id: 'server-character-input', placeholder: 'Uses your character from Play', autocomplete: 'off' }),
            ]),
            createElement('div', { class: 'form-group' }, [
              createElement('label', { class: 'form-label', for: 'server-password-input' }, 'Password (optional)'),
              createElement('input', { type: 'password', class: 'form-input', id: 'server-password-input', placeholder: 'Leave empty for no password', autocomplete: 'off' }),
            ]),
          ]),
          createElement('div', { class: 'text-sm text-error hidden', id: 'server-form-error' }, []),
        ]),
        createElement('div', { class: 'modal-footer' }, [
          createElement('button', { class: 'btn btn-secondary modal-close-btn', type: 'button' }, 'Cancel'),
          createElement('button', { class: 'btn btn-primary', id: 'server-save-btn', type: 'button' }, 'Save Server'),
        ]),
      ]),
    ]),
  ]);

  let editingId: string | null = null;

  function input(id: string): HTMLInputElement {
    return page.querySelector(`#${id}`) as HTMLInputElement;
  }

  function select(id: string): HTMLSelectElement {
    return page.querySelector(`#${id}`) as HTMLSelectElement;
  }

  function setError(message: string) {
    const el = page.querySelector('#server-form-error') as HTMLElement | null;
    if (!el) return;
    el.textContent = message;
    el.classList.toggle('hidden', !message);
  }

  function openModal(server?: any) {
    editingId = server?.id ?? null;
    const title = page.querySelector('#server-modal-title');
    if (title) title.textContent = server ? 'Edit Server' : 'Add Server';
    input('server-edit-id').value = server?.id || '';
    input('server-name-input').value = server?.name || '';
    input('server-host-input').value = server?.host || '';
    input('server-port-input').value = String(server?.port || 7788);
    select('server-backend-select').value = server?.backend || 'vimp';
    input('server-gamemode-input').value = server?.gamemode || '';
    input('server-map-input').value = server?.map || '';
    input('server-character-input').value = server?.character || '';
    input('server-password-input').value = server?.password || '';
    // Editing a server with a custom port typed into the host field: keep port separate.
    setError('');
    page.querySelector('#server-modal')?.classList.remove('hidden');
    setTimeout(() => input('server-host-input')?.focus(), 0);
  }

  function closeModal() {
    page.querySelector('#server-modal')?.classList.add('hidden');
    editingId = null;
    setError('');
  }

  function applyServerStore(store: any) {
    if (!store) return;
    vimpStore.setServerStore(store);
  }

  async function refreshServers() {
    try {
      const store = await window.__TAURI__.invoke('get_added_servers');
      applyServerStore(store);
    } catch (e: any) {
      console.error('Failed to load added servers:', e);
      notifications.add({
        title: 'Server List Failed',
        message: String(e?.message || e),
        level: 'error',
      });
    }
  }

  async function saveServer() {
    const host = input('server-host-input').value.trim();
    const portValue = parseInt(input('server-port-input').value || '0', 10);
    if (!host) {
      setError('Server address is required (for example 127.0.0.1 or play.example.com).');
      input('server-host-input').focus();
      return;
    }
    if (!Number.isFinite(portValue) || portValue < 1 || portValue > 65535) {
      setError('Port must be a number between 1 and 65535.');
      input('server-port-input').focus();
      return;
    }
    const server = {
      id: editingId || '',
      name: input('server-name-input').value.trim(),
      host,
      port: portValue,
      backend: select('server-backend-select').value || 'vimp',
      gamemode: input('server-gamemode-input').value.trim() || null,
      map: input('server-map-input').value.trim() || null,
      character: input('server-character-input').value.trim() || null,
      password: input('server-password-input').value || null,
    };

    const saveBtn = page.querySelector('#server-save-btn') as HTMLButtonElement | null;
    if (saveBtn) saveBtn.disabled = true;
    try {
      const store = editingId
        ? await window.__TAURI__.invoke('update_server', { server })
        : await window.__TAURI__.invoke('add_server', { server });
      applyServerStore(store);
      notifications.add({
        title: editingId ? 'Server Updated' : 'Server Added',
        message: `${server.name || `${server.host}:${server.port}`} is ready to join.`,
        level: 'success',
      });
      closeModal();
    } catch (e: any) {
      console.error('Save server failed:', e);
      setError(String(e?.message || e));
      notifications.add({
        title: 'Save Failed',
        message: String(e?.message || e),
        level: 'error',
      });
    } finally {
      if (saveBtn) saveBtn.disabled = false;
    }
  }

  async function setActive(id: string) {
    try {
      const store = await window.__TAURI__.invoke('set_active_server', { id });
      applyServerStore(store);
    } catch (e: any) {
      console.error('Set active server failed:', e);
    }
  }

  async function removeServer(id: string, name: string) {
    if (!confirm(`Remove "${name}" from your servers?`)) return;
    try {
      const store = await window.__TAURI__.invoke('remove_server', { id });
      applyServerStore(store);
      notifications.add({
        title: 'Server Removed',
        message: `${name} was removed.`,
        level: 'info',
      });
    } catch (e: any) {
      console.error('Remove server failed:', e);
      notifications.add({
        title: 'Remove Failed',
        message: String(e?.message || e),
        level: 'error',
      });
    }
  }

  async function joinServer(server: any) {
    const username =
      (settingsStore.state.settings.vimp_username || vimpStore.state.username || 'Player').trim() || 'Player';
    const character =
      server.character ||
      settingsStore.state.settings.character_name ||
      vimpStore.state.character ||
      username;
    try {
      await window.__TAURI__.invoke('set_active_server', { id: server.id });
      await window.__TAURI__.invoke('launch_multiplayer', {
        serverId: server.id,
        username,
        character,
      });
      notifications.add({
        title: 'Connecting',
        message: `Launching VODKA with VI:MP + SixM and joining ${server.name} as ${character}...`,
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
  }

  function renderServers() {
    const listContainer = page.querySelector('#server-list');
    if (!listContainer) return;
    const servers = vimpStore.state.addedServers || [];
    const activeId = vimpStore.state.activeServerId || servers[0]?.id || null;

    if (servers.length === 0) {
      listContainer.innerHTML = '';
      listContainer.appendChild(
        createElement('div', { class: 'card empty-state' }, [
          createElement('div', { class: 'text-center' }, [
            createSVG('server', 'w-12 h-12 text-muted mx-auto mb-4', '<rect x="2" y="2" width="20" height="20" rx="2" ry="2"/><line x1="6" y1="6" x2="6.01" y2="6"/><line x1="6" y1="12" x2="6.01" y2="12"/><line x1="6" y1="18" x2="6.01" y2="18"/>'),
            createElement('div', { class: 'font-medium mb-2' }, 'No servers added yet'),
            createElement('p', { class: 'text-muted mb-4' }, 'Add your own custom server address to join with VI:MP or SixM.'),
            createElement('button', { class: 'btn btn-primary', 'data-add-server': 'true' }, [
              createSVG('plus', 'w-4 h-4', '<line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/>'),
              'Add Server',
            ]),
          ]),
        ])
      );
      return;
    }

    listContainer.innerHTML = '';
    servers.forEach((server: any) => {
      const backend = (server.backend || 'vimp').toLowerCase() === 'sixm' ? 'SixM' : 'VI:MP';
      const isActive = server.id === activeId;
      const card = createElement('div', {
        class: `server-card${isActive ? ' selected' : ''}`,
        'data-server-id': server.id,
      }, [
        createElement('div', { class: 'server-info' }, [
          createElement('div', { class: 'server-name-row' }, [
            createElement('span', { class: 'server-name' }, server.name || `${server.host}:${server.port}`),
            createElement('span', { class: 'badge' }, backend),
            isActive && createElement('span', { class: 'badge badge-accent' }, 'Active'),
          ]),
          createElement('div', { class: 'server-details' }, [
            createElement('span', { class: 'server-detail' }, [
              createSVG('globe', 'w-4 h-4', '<circle cx="12" cy="12" r="10"/><line x1="2" y1="12" x2="22" y2="12"/><path d="M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10z"/>'),
              createElement('span', {}, `${server.host}:${server.port}`),
            ]),
            server.gamemode && createElement('span', { class: 'server-detail' }, [
              createSVG('map-pin', 'w-4 h-4', '<path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z"/><circle cx="12" cy="10" r="3"/>'),
              createElement('span', {}, server.gamemode),
            ]),
            server.map && createElement('span', { class: 'server-detail' }, `Map: ${server.map}`),
            server.character && createElement('span', { class: 'server-detail' }, `Character: ${server.character}`),
            server.password && createElement('span', { class: 'server-detail' }, [
              createSVG('lock', 'w-4 h-4', '<rect x="3" y="11" width="18" height="11" rx="2" ry="2"/><path d="M7 11V7a5 5 0 0 1 10 0v4"/>'),
            ]),
          ]),
        ]),
        createElement('div', { class: 'server-actions' }, [
          createElement('button', {
            class: 'btn btn-primary btn-sm join-btn',
            'data-server-id': server.id,
          }, 'Join'),
          createElement('button', {
            class: 'btn btn-secondary btn-sm edit-btn',
            'data-server-id': server.id,
          }, 'Edit'),
          createElement('button', {
            class: 'btn btn-danger btn-sm remove-btn',
            'data-server-id': server.id,
          }, 'Remove'),
        ]),
      ]);

      card.addEventListener('click', () => {
        if (server.id !== vimpStore.state.activeServerId) setActive(server.id);
      });
      card.querySelector('.join-btn')?.addEventListener('click', (e) => {
        e.stopPropagation();
        joinServer(server);
      });
      card.querySelector('.edit-btn')?.addEventListener('click', (e) => {
        e.stopPropagation();
        openModal(server);
      });
      card.querySelector('.remove-btn')?.addEventListener('click', (e) => {
        e.stopPropagation();
        removeServer(server.id, server.name || `${server.host}:${server.port}`);
      });

      listContainer.appendChild(card);
    });
  }

  // Event listeners
  page.querySelector('#add-server-btn')?.addEventListener('click', () => openModal());
  page.querySelector('#server-save-btn')?.addEventListener('click', () => saveServer());
  page.querySelector('#server-list')?.addEventListener('click', (e) => {
    const target = e.target as HTMLElement;
    if (target.closest('[data-add-server]')) openModal();
  });
  page.querySelectorAll('.modal-close, .modal-close-btn').forEach(btn => {
    btn.addEventListener('click', closeModal);
  });
  (page.querySelector('#server-modal') as HTMLElement | null)?.addEventListener('click', (e: MouseEvent) => {
    if (e.target === e.currentTarget) closeModal();
  });
  // Enter submits the form from any text input.
  page.querySelector('#server-modal')?.addEventListener('keydown', (e: Event) => {
    const key = (e as KeyboardEvent).key;
    if (key === 'Enter') {
      e.preventDefault();
      saveServer();
    } else if (key === 'Escape') {
      closeModal();
    }
  });

  window.addEventListener('open-add-server', () => openModal());
  window.addEventListener('refresh-servers', () => refreshServers());

  vimpStore.subscribe(renderServers);
  renderServers();
  refreshServers();

  return page;
}
