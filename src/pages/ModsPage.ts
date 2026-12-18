// Mods Page
import { createElement, createSVG } from '../utils/dom';
import { useNotificationStore } from '../stores/notifications';

export function ModsPage() {
  const notifications = useNotificationStore;

  const page = createElement('div', { id: 'page-mods', class: 'page' }, [
    createElement('div', { class: 'page-header' }, [
      createElement('div', {}, [
        createElement('h1', { class: 'page-title' }, 'Mods'),
        createElement('p', { class: 'page-subtitle' }, 'Manage ASI plugins, DLL mods, Lua scripts, and VISE'),
      ]),
      createElement('div', { class: 'page-actions' }, [
        createElement('button', { class: 'btn btn-primary', id: 'open-mods-folder' }, [
          createSVG('folder', 'w-5 h-5', '<path d="M22 19a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h5l2 3h9a2 2 0 0 1 2 2z"/>'),
          'Open Mods Folder',
        ]),
        createElement('button', { class: 'btn btn-secondary', id: 'refresh-mods' }, [
          createSVG('refresh', 'w-5 h-5', '<polyline points="23 4 23 10 17 10"/><path d="M20.49 15a9 9 0 1 1-2.12-9.36L23 10"/>'),
          'Refresh',
        ]),
      ]),
    ]),
    
    // Mod tabs
    createElement('div', { class: 'tabs' }, [
      createElement('button', { class: 'tab active', 'data-tab': 'asi' }, 'ASI Plugins'),
      createElement('button', { class: 'tab', 'data-tab': 'dll' }, 'DLL Mods'),
      createElement('button', { class: 'tab', 'data-tab': 'lua' }, 'Lua Scripts'),
      createElement('button', { class: 'tab', 'data-tab': 'vise' }, 'VISE'),
    ]),
    
    // ASI Plugins Tab
    createElement('div', { class: 'tab-content active', id: 'tab-asi' }, [
      createElement('div', { class: 'card' }, [
        createElement('div', { class: 'card-header' }, [
          createElement('h2', { class: 'card-title' }, 'ASI Plugins'),
        ]),
        createElement('div', { class: 'card-content' }, [
          createElement('p', { class: 'text-muted mb-4' }, 'ASI plugins are loaded by the alt:VI compatibility layer. Place .asi files in the mods folder.'),
          createElement('div', { class: 'table-container' }, [
            createElement('table', { class: 'table', id: 'asi-table' }, [
              createElement('thead', {}, [
                createElement('tr', {}, [
                  createElement('th', {}, 'Name'),
                  createElement('th', {}, 'Status'),
                  createElement('th', {}, 'Version'),
                  createElement('th', {}, 'Actions'),
                ]),
              ]),
              createElement('tbody', { id: 'asi-tbody' }, []),
            ]),
          ]),
        ]),
      ]),
    ]),
    
    // DLL Mods Tab
    createElement('div', { class: 'tab-content', id: 'tab-dll' }, [
      createElement('div', { class: 'card' }, [
        createElement('div', { class: 'card-header' }, [
          createElement('h2', { class: 'card-title' }, 'DLL Mods'),
        ]),
        createElement('div', { class: 'card-content' }, [
          createElement('p', { class: 'text-muted mb-4' }, 'DLL mods are native code modifications. Place .dll files in the mods folder.'),
          createElement('div', { class: 'table-container' }, [
            createElement('table', { class: 'table', id: 'dll-table' }, [
              createElement('thead', {}, [
                createElement('tr', {}, [
                  createElement('th', {}, 'Name'),
                  createElement('th', {}, 'Status'),
                  createElement('th', {}, 'Description'),
                  createElement('th', {}, 'Actions'),
                ]),
              ]),
              createElement('tbody', { id: 'dll-tbody' }, []),
            ]),
          ]),
        ]),
      ]),
    ]),
    
    // Lua Scripts Tab
    createElement('div', { class: 'tab-content', id: 'tab-lua' }, [
      createElement('div', { class: 'card' }, [
        createElement('div', { class: 'card-header' }, [
          createElement('h2', { class: 'card-title' }, 'Lua Scripts'),
        ]),
        createElement('div', { class: 'card-content' }, [
          createElement('p', { class: 'text-muted mb-4' }, 'Lua scripts for alt:VI multiplayer. Requires vise-luau.asi to be installed.'),
          createElement('div', { class: 'flex gap-3 mb-4' }, [
            createElement('button', { class: 'btn btn-primary', id: 'create-lua-script' }, [
              createSVG('plus', 'w-5 h-5', '<line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/>'),
              'New Script',
            ]),
            createElement('button', { class: 'btn btn-secondary', id: 'open-scripts-folder' }, [
              createSVG('folder', 'w-5 h-5', '<path d="M22 19a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h5l2 3h9a2 2 0 0 1 2 2z"/>'),
              'Open Scripts Folder',
            ]),
          ]),
          createElement('div', { class: 'table-container' }, [
            createElement('table', { class: 'table', id: 'lua-table' }, [
              createElement('thead', {}, [
                createElement('tr', {}, [
                  createElement('th', {}, 'Name'),
                  createElement('th', {}, 'Type'),
                  createElement('th', {}, 'Status'),
                  createElement('th', {}, 'Actions'),
                ]),
              ]),
              createElement('tbody', { id: 'lua-tbody' }, []),
            ]),
          ]),
        ]),
      ]),
    ]),
    
    // VISE Tab
    createElement('div', { class: 'tab-content', id: 'tab-vise' }, [
      createElement('div', { class: 'card' }, [
        createElement('div', { class: 'card-header' }, [
          createElement('h2', { class: 'card-title' }, 'VISE (VI Script Extender)'),
        ]),
        createElement('div', { class: 'card-content' }, [
          createElement('p', { class: 'text-muted mb-4' }, 'VISE provides advanced scripting capabilities for GTA VI. Manage loader, plugins, and scripts.'),
          createElement('div', { class: 'flex gap-3 mb-4' }, [
            createElement('button', { class: 'btn btn-primary', id: 'vise-manage' }, [
              createSVG('settings', 'w-5 h-5', '<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 0 1 0 2.83 2 2 0 0 1-2.83 0l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-2 2 2 2 0 0 1-2-2v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 0 1-2.83 0 2 2 0 0 1 0-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1-2-2 2 2 0 0 1 2-2h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 0 1 0-2.83 2 2 0 0 1 2.83 0l.06-.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 2-2 2 2 0 0 1 2 2v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 0 1 2.83 0 2 2 0 0 1 0 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 2 2 2 2 0 0 1-2 2h-.09a1.65 1.65 0 0 0-1.51 1z"/>'),
              'Manage VISE',
            ]),
            createElement('button', { class: 'btn btn-secondary', id: 'vise-plugins' }, [
              createSVG('plug', 'w-5 h-5', '<path d="M18.4 14.4a5 5 0 0 1-7 0"/><path d="M10 6H4a2 2 0 0 0-2 2v8a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-3"/><path d="M14 2h6a2 2 0 0 1 2 2v6"/><path d="M18 18a2 2 0 0 0 0-4"/><path d="M22 22l-5-5"/>'),
              'VISE Plugins',
            ]),
          ]),
          createElement('div', { class: 'grid grid-cols-2 gap-4 text-sm' }, [
            createElement('div', {}, [
              createElement('span', { class: 'text-muted' }, 'VISE Loader: '),
              createElement('span', { class: 'font-medium', id: 'vise-loader-status' }, 'Not installed'),
            ]),
            createElement('div', {}, [
              createElement('span', { class: 'text-muted' }, 'VISE Plugins: '),
              createElement('span', { class: 'font-medium', id: 'vise-plugins-count' }, '0'),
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
  
  // Load mods on mount
  loadMods();
  
  // Event listeners
  page.querySelector('#open-mods-folder')?.addEventListener('click', async () => {
    try {
      await window.__TAURI__.invoke('open_mods_folder');
    } catch (e: any) {
      notifications.add({ title: 'Error', message: String(e?.message || e), level: 'error' });
    }
  });
  
  page.querySelector('#refresh-mods')?.addEventListener('click', loadMods);
  
  page.querySelector('#create-lua-script')?.addEventListener('click', async () => {
    try {
      const path = await window.__TAURI__.invoke('create_new_lua_script');
      notifications.add({
        title: 'Script Created',
        message: path ? `Created ${path}` : 'New Lua script created.',
        level: 'success',
      });
      await loadMods();
    } catch (e: any) {
      console.error('Create script failed:', e);
      notifications.add({
        title: 'Create Script Failed',
        message: String(e?.message || e),
        level: 'error',
      });
    }
  });
  
  page.querySelector('#open-scripts-folder')?.addEventListener('click', async () => {
    try {
      await window.__TAURI__.invoke('open_scripts_folder');
    } catch (e: any) {
      notifications.add({ title: 'Error', message: String(e?.message || e), level: 'error' });
    }
  });

  // VISE buttons: VISE lives in the mods folder, so open it for management.
  page.querySelector('#vise-manage')?.addEventListener('click', async () => {
    try {
      await window.__TAURI__.invoke('open_mods_folder');
      notifications.add({
        title: 'VISE',
        message: 'VISE files are managed in the mods folder (vise-luau.asi and plugins).',
        level: 'info',
      });
    } catch (e: any) {
      notifications.add({ title: 'Error', message: String(e?.message || e), level: 'error' });
    }
  });

  page.querySelector('#vise-plugins')?.addEventListener('click', async () => {
    try {
      await window.__TAURI__.invoke('open_mods_folder');
      notifications.add({
        title: 'VISE Plugins',
        message: 'Place VISE plugin files in the mods folder to load them.',
        level: 'info',
      });
    } catch (e: any) {
      notifications.add({ title: 'Error', message: String(e?.message || e), level: 'error' });
    }
  });

  // Mod table action delegation (toggle / remove / edit)
  page.addEventListener('click', async (e) => {
    const btn = (e.target as HTMLElement).closest('button[data-action]') as HTMLButtonElement | null;
    if (!btn) return;
    const action = btn.getAttribute('data-action');
    const name = btn.getAttribute('data-name');
    const kind = btn.getAttribute('data-kind');
    if (!action || !name || !kind) return;

    btn.disabled = true;
    try {
      if (action === 'toggle') {
        await window.__TAURI__.invoke('toggle_mod', { kind, name });
        notifications.add({
          title: 'Mod Updated',
          message: `${name} ${kind === 'lua' ? 'script' : 'mod'} toggled.`,
          level: 'success',
        });
      } else if (action === 'remove') {
        if (!confirm(`Remove ${kind === 'lua' ? 'script' : 'mod'} "${name}"? This cannot be undone.`)) {
          btn.disabled = false;
          return;
        }
        await window.__TAURI__.invoke('remove_mod', { kind, name });
        notifications.add({
          title: 'Mod Removed',
          message: `${name} was removed.`,
          level: 'success',
        });
      } else if (action === 'edit') {
        await window.__TAURI__.invoke('edit_mod', { kind, name });
      }
      await loadMods();
    } catch (err: any) {
      console.error('Mod action failed:', err);
      notifications.add({
        title: 'Mod Action Failed',
        message: String(err?.message || err),
        level: 'error',
      });
      btn.disabled = false;
    }
  });
  
  async function loadMods() {
    try {
      const mods = await window.__TAURI__.invoke('get_installed_mods');
      renderMods(mods);
    } catch (e: any) {
      console.error('Failed to load mods:', e);
      notifications.add({
        title: 'Failed to Load Mods',
        message: String(e?.message || e),
        level: 'error',
      });
    }
  }
  
  function renderMods(mods: any) {
    const allMods = [...(mods.asi || []), ...(mods.dll || []), ...(mods.lua || [])];
    const viseMods = allMods.filter((m: any) =>
      String(m.name || '').toLowerCase().includes('vise') ||
      String(m.filename || '').toLowerCase().includes('vise')
    );
    const loader = allMods.find((m: any) =>
      String(m.filename || '').toLowerCase().includes('vise-luau') ||
      String(m.filename || '').toLowerCase().includes('viseloader')
    );
    const loaderStatus = page.querySelector('#vise-loader-status');
    const pluginsCount = page.querySelector('#vise-plugins-count');
    if (loaderStatus) loaderStatus.textContent = loader ? (loader.enabled ? 'Installed' : 'Installed (disabled)') : 'Not installed';
    if (pluginsCount) pluginsCount.textContent = String(Math.max(0, viseMods.length - (loader ? 1 : 0)));

    // ASI
    const asiTbody = page.querySelector('#asi-tbody');
    if (asiTbody && mods.asi) {
      asiTbody.innerHTML = '';
      if (mods.asi.length === 0) {
        asiTbody.appendChild(createElement('tr', {}, [
          createElement('td', { colspan: '4', class: 'text-center text-muted py-8' }, 'No ASI plugins found'),
        ]));
      }
      mods.asi.forEach((mod: any) => {
        const row = createElement('tr', {}, [
          createElement('td', {}, mod.name),
          createElement('td', {}, [
            createElement('span', { class: `status ${mod.enabled ? 'online' : 'offline'}` }, mod.enabled ? 'Enabled' : 'Disabled'),
          ]),
          createElement('td', {}, mod.version || 'Unknown'),
          createElement('td', {}, [
            createElement('button', { class: 'btn btn-ghost btn-sm', 'data-action': 'toggle', 'data-kind': 'asi', 'data-name': mod.name }, 
              mod.enabled ? 'Disable' : 'Enable'),
            createElement('button', { class: 'btn btn-ghost btn-sm', 'data-action': 'remove', 'data-kind': 'asi', 'data-name': mod.name }, 'Remove'),
          ]),
        ]);
        asiTbody.appendChild(row);
      });
    }
    
    // DLL
    const dllTbody = page.querySelector('#dll-tbody');
    if (dllTbody && mods.dll) {
      dllTbody.innerHTML = '';
      if (mods.dll.length === 0) {
        dllTbody.appendChild(createElement('tr', {}, [
          createElement('td', { colspan: '4', class: 'text-center text-muted py-8' }, 'No DLL mods found'),
        ]));
      }
      mods.dll.forEach((mod: any) => {
        const row = createElement('tr', {}, [
          createElement('td', {}, mod.name),
          createElement('td', {}, [
            createElement('span', { class: `status ${mod.enabled ? 'online' : 'offline'}` }, mod.enabled ? 'Enabled' : 'Disabled'),
          ]),
          createElement('td', {}, mod.description || 'No description'),
          createElement('td', {}, [
            createElement('button', { class: 'btn btn-ghost btn-sm', 'data-action': 'toggle', 'data-kind': 'dll', 'data-name': mod.name }, 
              mod.enabled ? 'Disable' : 'Enable'),
            createElement('button', { class: 'btn btn-ghost btn-sm', 'data-action': 'remove', 'data-kind': 'dll', 'data-name': mod.name }, 'Remove'),
          ]),
        ]);
        dllTbody.appendChild(row);
      });
    }
    
    // Lua
    const luaTbody = page.querySelector('#lua-tbody');
    if (luaTbody && mods.lua) {
      luaTbody.innerHTML = '';
      if (mods.lua.length === 0) {
        luaTbody.appendChild(createElement('tr', {}, [
          createElement('td', { colspan: '4', class: 'text-center text-muted py-8' }, 'No Lua scripts found'),
        ]));
      }
      mods.lua.forEach((mod: any) => {
        const row = createElement('tr', {}, [
          createElement('td', {}, mod.name),
          createElement('td', {}, mod.type || 'Client'),
          createElement('td', {}, [
            createElement('span', { class: `status ${mod.enabled ? 'online' : 'offline'}` }, mod.enabled ? 'Enabled' : 'Disabled'),
          ]),
          createElement('td', {}, [
            createElement('button', { class: 'btn btn-ghost btn-sm', 'data-action': 'toggle', 'data-kind': 'lua', 'data-name': mod.name }, 
              mod.enabled ? 'Disable' : 'Enable'),
            createElement('button', { class: 'btn btn-ghost btn-sm', 'data-action': 'edit', 'data-kind': 'lua', 'data-name': mod.name }, 'Edit'),
            createElement('button', { class: 'btn btn-ghost btn-sm', 'data-action': 'remove', 'data-kind': 'lua', 'data-name': mod.name }, 'Remove'),
          ]),
        ]);
        luaTbody.appendChild(row);
      });
    }
  }
  
  return page;
}