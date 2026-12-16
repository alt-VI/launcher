// VI:MP Page
import { createElement, createSVG } from '../utils/dom';
import { useVimpStore } from '../stores/vimp';

export function VimpPage() {
    const vimpStore = useVimpStore();
    
    const page = createElement('div', { id: 'page-vimp', class: 'page' }, [
        createElement('div', { class: 'page-header' }, [
            createElement('div', {}, [
                createElement('h1', { class: 'page-title' }, 'VI:MP'),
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
                                class: `status-indicator ${vimpStore.connected ? 'online' : 'offline'}`, 
                                id: 'vimp-connection-status'
                            }, []),
                            createElement('div', {}, [
                                createElement('div', { class: 'font-medium', id: 'vimp-connection-text' }, 
                                    vimpStore.connected ? 'Connected' : 'Disconnected'),
                                createElement('div', { class: 'text-sm text-muted', id: 'vimp-server-text' }, 
                                    vimpStore.server ? `Server: ${vimpStore.server}` : 'Not connected'),
                            ]),
                        ]),
                        createElement('div', { class: 'mt-4 grid grid-cols-2 gap-4 text-sm' }, [
                            createElement('div', {}, [
                                createElement('span', { class: 'text-muted' }, 'Username: '),
                                createElement('span', { class: 'font-medium', id: 'vimp-username' }, vimpStore.username || 'Not set'),
                            ]),
                            createElement('div', {}, [
                                createElement('span', { class: 'text-muted' }, 'Players: '),
                                createElement('span', { class: 'font-medium', id: 'vimp-players' }, `${vimpStore.players}`),
                            ]),
                            createElement('div', {}, [
                                createElement('span', { class: 'text-muted' }, 'Ping: '),
                                createElement('span', { class: 'font-medium', id: 'vimp-ping' }, `${vimpStore.ping}ms`),
                            ]),
                        ]),
                        createElement('div', { class: 'mt-4 flex gap-3' }, [
                            createElement('button', { 
                                class: 'btn btn-primary', 
                                id: 'vimp-connect-btn',
                                disabled: vimpStore.connected
                            }, 'Connect'),
                            createElement('button', { 
                                class: 'btn btn-danger', 
                                id: 'vimp-disconnect-btn',
                                disabled: !vimpStore.connected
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
                                'Open VI:MP Folder',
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
                    createElement('p', { class: 'text-muted mb-4' }, 'VI:MP uses a Lua scripting API compatible with FiveM\'s native system.'),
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
                                    checked: vimpStore.voiceSettings.enabled
                                }),
                                createElement('label', { for: 'voice-enabled' }, 'Enable Voice Chat'),
                            ]),
                        ]),
                        createElement('div', { class: 'form-group' }, [
                            createElement('label', { class: 'form-checkbox' }, [
                                createElement('input', { 
                                    type: 'checkbox', 
                                    id: 'voice-ptt',
                                    checked: vimpStore.voiceSettings.push_to_talk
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
                                value: vimpStore.voiceSettings.push_to_talk_key || 'V',
                                readonly: true,
                            }),
                        ]),
                        createElement('div', { class: 'form-group' }, [
                            createElement('label', { class: 'form-label', for: 'voice-input-device' }, 'Input Device'),
                            createElement('select', { class: 'form-select', id: 'voice-input-device' }, [
                                createElement('option', { value: '' }, 'Default'),
                            ]),
                        ]),
                        createElement('div', { class: 'form-group' }, [
                            createElement('label', { class: 'form-label', for: 'voice-output-device' }, 'Output Device'),
                            createElement('select', { class: 'form-select', id: 'voice-output-device' }, [
                                createElement('option', { value: '' }, 'Default'),
                            ]),
                        ]),
                        createElement('div', { class: 'form-group' }, [
                            createElement('label', { class: 'form-label', for: 'voice-input-volume' }, 'Input Volume'),
                            createElement('input', { 
                                type: 'range', 
                                class: 'form-input', 
                                id: 'voice-input-volume',
                                min: '0', max: '1', step: '0.1',
                                value: vimpStore.voiceSettings.input_volume.toString(),
                            }),
                        ]),
                        createElement('div', { class: 'form-group' }, [
                            createElement('label', { class: 'form-label', for: 'voice-output-volume' }, 'Output Volume'),
                            createElement('input', { 
                                type: 'range', 
                                class: 'form-input', 
                                id: 'voice-output-volume',
                                min: '0', max: '1', step: '0.1',
                                value: vimpStore.voiceSettings.output_volume.toString(),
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
                    createElement('h2', { class: 'card-title' }, 'Host a VI:MP Server'),
                ]),
                createElement('div', { class: 'card-content' }, [
                    createElement('p', { class: 'text-muted mb-4' }, 'Host your own VI:MP server locally or via Pterodactyl panel.'),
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
                        createElement('input', { type: 'text', class: 'form-input', id: 'server-name', placeholder: 'My VI:MP Server' }),
                    ]),
                    createElement('div', { class: 'form-group' }, [
                        createElement('label', { class: 'form-label', for: 'server-port' }, 'Port'),
                        createElement('input', { type: 'number', class: 'form-input', id: 'server-port', value: '30120', min: '1', max: '65535' }),
                    ]),
                    createElement('div', { class: 'form-group' }, [
                        createElement('label', { class: 'form-label', for: 'server-max-players' }, 'Max Players'),
                        createElement('input', { type: 'number', class: 'form-input', id: 'server-max-players', value: '32', min: '2', max: '128' }),
                    ]),
                    createElement('div', { class: 'form-group' }, [
                        createElement('label', { class: 'form-label', for: 'server-gamemode' }, 'Gamemode'),
                        createElement('select', { class: 'form-select', id: 'server-gamemode' }, [
                            createElement('option', { value: 'freeroam' }, 'Freeroam'),
                            createElement('option', { value: 'race' }, 'Race'),
                            createElement('option', { value: 'deathmatch' }, 'Deathmatch'),
                            createElement('option', { value: 'custom' }, 'Custom'),
                        ]),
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
            const targetTab = tab.dataset.tab;
            tabs.forEach(t => t.classList.toggle('active', t === tab));
            tabContents.forEach(c => c.classList.toggle('active', c.id === `tab-${targetTab}`));
        });
    });
    
    // VI:MP connection buttons
    page.querySelector('#vimp-connect-btn')?.addEventListener('click', () => {
        // Navigate to servers page to select server
        window.dispatchEvent(new CustomEvent('navigate', { detail: 'servers' }));
    });
    
    page.querySelector('#vimp-disconnect-btn')?.addEventListener('click', async () => {
        try {
            await window.__TAURI__.invoke('disconnect_vimp');
        } catch (e) {
            console.error('Disconnect failed:', e);
        }
    });
    
    // Voice settings
    page.querySelector('#voice-enabled')?.addEventListener('change', (e) => {
        vimpStore.updateVoiceSettings({ enabled: (e.target as HTMLInputElement).checked });
    });
    
    page.querySelector('#voice-ptt')?.addEventListener('change', (e) => {
        vimpStore.updateVoiceSettings({ push_to_talk: (e.target as HTMLInputElement).checked });
    });
    
    page.querySelector('#voice-input-volume')?.addEventListener('input', (e) => {
        vimpStore.updateVoiceSettings({ input_volume: parseFloat((e.target as HTMLInputElement).value) });
    });
    
    page.querySelector('#voice-output-volume')?.addEventListener('input', (e) => {
        vimpStore.updateVoiceSettings({ output_volume: parseFloat((e.target as HTMLInputElement).value) });
    });
    
    // Resource search
    page.querySelector('#resource-search')?.addEventListener('input', debounce(async (e) => {
        const query = (e.target as HTMLInputElement).value;
        if (query.length < 2) return;
        
        const listContainer = page.querySelector('#resource-list');
        if (!listContainer) return;
        
        listContainer.innerHTML = '<div class="flex items-center justify-center py-12"><div class="text-center"><div class="animate-spin">Loading...</div></div></div>';
        
        try {
            const resources = await window.__TAURI__.invoke('search_vimp_resources', { query });
            renderResources(resources);
        } catch (e) {
            console.error('Resource search failed:', e);
            listContainer.innerHTML = '<div class="flex items-center justify-center py-12"><div class="text-center"><p class="text-error">Search failed</p></div></div>';
        }
    }, 300));
    
    function renderResources(resources: any[]) {
        const listContainer = page.querySelector('#resource-list');
        if (!listContainer) return;
        
        if (resources.length === 0) {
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
            
            card.querySelector('.install-btn')?.addEventListener('click', async () => {
                try {
                    await window.__TAURI__.invoke('install_vimp_resource', { resourceName: resource.name });
                } catch (e) {
                    console.error('Install failed:', e);
                }
            });
            
            listContainer.appendChild(card);
        });
    }
    
    // Update UI when vimp store changes
    vimpStore.subscribe(() => {
        (page.querySelector('#vimp-connection-status') as HTMLElement).className = 
            `status-indicator ${vimpStore.connected ? 'online' : 'offline'}`;
        (page.querySelector('#vimp-connection-text') as HTMLElement).textContent = 
            vimpStore.connected ? 'Connected' : 'Disconnected';
        (page.querySelector('#vimp-server-text') as HTMLElement).textContent = 
            vimpStore.server ? `Server: ${vimpStore.server}` : 'Not connected';
        (page.querySelector('#vimp-username') as HTMLElement).textContent = vimpStore.username || 'Not set';
        (page.querySelector('#vimp-players') as HTMLElement).textContent = `${vimpStore.players}`;
        (page.querySelector('#vimp-ping') as HTMLElement).textContent = `${vimpStore.ping}ms`;
        
        (page.querySelector('#vimp-connect-btn') as HTMLButtonElement).disabled = vimpStore.connected;
        (page.querySelector('#vimp-disconnect-btn') as HTMLButtonElement).disabled = !vimpStore.connected;
    });
    
    return page;
}

function debounce<T extends (...args: any[]) => any>(fn: T, delay: number): T {
    let timeoutId: ReturnType<typeof setTimeout>;
    return ((...args: any[]) => {
        clearTimeout(timeoutId);
        timeoutId = setTimeout(() => fn(...args), delay);
    }) as T;
}