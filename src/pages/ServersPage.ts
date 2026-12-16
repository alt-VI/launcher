// Servers Page
import { createElement, createSVG } from '../utils/dom';
import { useVimpStore } from '../stores/vimp';

export function ServersPage() {
    const vimpStore = useVimpStore();
    
    const page = createElement('div', { id: 'page-servers', class: 'page' }, [
        createElement('div', { class: 'page-header' }, [
            createElement('div', {}, [
                createElement('h1', { class: 'page-title' }, 'Servers'),
                createElement('p', { class: 'page-subtitle' }, 'Browse and join VI:MP multiplayer servers'),
            ]),
            createElement('div', { class: 'page-actions' }, [
                createElement('div', { class: 'flex items-center gap-3' }, [
                    createElement('input', { 
                        type: 'text', 
                        class: 'form-input', 
                        id: 'server-search',
                        placeholder: 'Search servers...',
                        style: 'width: 250px;'
                    }),
                    createElement('button', { class: 'btn btn-secondary', id: 'refresh-servers' }, [
                        createSVG('refresh', 'w-5 h-5', '<polyline points="23 4 23 10 17 10"/><path d="M20.49 15a9 9 0 1 1-2.12-9.36L23 10"/>'),
                        'Refresh',
                    ]),
                ]),
            ]),
        ]),
        
        // Server list
        createElement('div', { class: 'server-list', id: 'server-list' }, [
            createElement('div', { class: 'flex items-center justify-center py-12' }, [
                createElement('div', { class: 'text-center' }, [
                    createSVG('server', 'w-12 h-12 text-muted mx-auto mb-4', '<rect x="2" y="2" width="20" height="20" rx="2" ry="2"/><line x1="6" y1="6" x2="6.01" y2="6"/><line x1="6" y1="12" x2="6.01" y2="12"/><line x1="6" y1="18" x2="6.01" y2="18"/>'),
                    createElement('p', { class: 'text-muted' }, 'Loading servers...'),
                ]),
            ]),
        ]),
        
        // Server details modal (hidden by default)
        createElement('div', { class: 'modal-overlay hidden', id: 'server-info-modal' }, [
            createElement('div', { class: 'modal' }, [
                createElement('div', { class: 'modal-header' }, [
                    createElement('h2', { class: 'modal-title', id: 'modal-server-name' }, 'Server Info'),
                    createElement('button', { class: 'modal-close', 'aria-label': 'Close' }, [
                        createSVG('close', 'w-5 h-5', '<line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/>'),
                    ]),
                ]),
                createElement('div', { class: 'modal-body', id: 'modal-server-body' }, []),
                createElement('div', { class: 'modal-footer' }, [
                    createElement('button', { class: 'btn btn-primary', id: 'modal-join-btn' }, 'Join Server'),
                    createElement('button', { class: 'btn btn-secondary modal-close-btn' }, 'Cancel'),
                ]),
            ]),
        ]),
    ]);
    
    let currentServerId: string | null = null;
    
    // Load servers on mount
    loadServers();
    
    // Event listeners
    page.querySelector('#refresh-servers')?.addEventListener('click', loadServers);
    
    page.querySelector('#server-search')?.addEventListener('input', (e) => {
        const query = (e.target as HTMLInputElement).value.toLowerCase();
        filterServers(query);
    });
    
    page.querySelector('#modal-join-btn')?.addEventListener('click', async () => {
        if (currentServerId) {
            const username = vimpStore.username || 'Player';
            try {
                await window.__TAURI__.invoke('connect_vimp_server', { 
                    serverId: currentServerId, 
                    username,
                    password: undefined,
                });
                closeModal();
            } catch (e) {
                console.error('Join failed:', e);
            }
        }
    });
    
    page.querySelectorAll('.modal-close, .modal-close-btn').forEach(btn => {
        btn.addEventListener('click', closeModal);
    });
    
    page.querySelector('.modal-overlay')?.addEventListener('click', (e) => {
        if (e.target === e.currentTarget) {
            closeModal();
        }
    });
    
    async function loadServers() {
        const listContainer = page.querySelector('#server-list');
        if (!listContainer) return;
        
        listContainer.innerHTML = `
            <div class="flex items-center justify-center py-12">
                <div class="text-center">
                    <svg class="w-12 h-12 text-muted mx-auto mb-4 animate-spin" viewBox="0 0 24 24">
                        <circle cx="12" cy="12" r="10" stroke="currentColor" stroke-width="3" fill="none" stroke-dasharray="30 60" stroke-linecap="round"/>
                    </svg>
                    <p class="text-muted">Loading servers...</p>
                </div>
            </div>
        `;
        
        try {
            const servers = await window.__TAURI__.invoke('get_vimp_servers');
            vimpStore.setServers(servers);
            renderServers(servers);
        } catch (e) {
            console.error('Failed to load servers:', e);
            listContainer.innerHTML = `
                <div class="flex items-center justify-center py-12">
                    <div class="text-center">
                        <svg class="w-12 h-12 text-error mx-auto mb-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                            <circle cx="12" cy="12" r="10"/>
                            <line x1="15" y1="9" x2="9" y2="15"/>
                            <line x1="9" y1="9" x2="15" y2="15"/>
                        </svg>
                        <p class="text-error">Failed to load servers</p>
                        <button class="btn btn-primary mt-4" onclick="window.dispatchEvent(new CustomEvent('refresh-servers'))">Retry</button>
                    </div>
                </div>
            `;
        }
    }
    
    function renderServers(servers: any[]) {
        const listContainer = page.querySelector('#server-list');
        if (!listContainer) return;
        
        if (servers.length === 0) {
            listContainer.innerHTML = `
                <div class="flex items-center justify-center py-12">
                    <div class="text-center">
                        <svg class="w-12 h-12 text-muted mx-auto mb-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                            <rect x="2" y="2" width="20" height="20" rx="2" ry="2"/>
                            <line x1="6" y1="6" x2="6.01" y2="6"/>
                            <line x1="6" y1="12" x2="6.01" y2="12"/>
                            <line x1="6" y1="18" x2="6.01" y2="18"/>
                        </svg>
                        <p class="text-muted">No servers found</p>
                    </div>
                </div>
            `;
            return;
        }
        
        listContainer.innerHTML = '';
        servers.forEach(server => {
            const card = createElement('div', { 
                class: 'server-card', 
                'data-server-id': server.id 
            }, [
                createElement('div', { class: 'server-info' }, [
                    createElement('div', { class: 'server-name' }, server.name),
                    createElement('div', { class: 'server-details' }, [
                        createElement('span', { class: 'server-detail' }, [
                            createSVG('users', 'w-4 h-4', '<path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M23 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/>'),
                            `<span class="server-players">${server.players}/${server.max_players}</span>`,
                        ]),
                        createElement('span', { class: 'server-detail' }, [
                            createSVG('map-pin', 'w-4 h-4', '<path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z"/><circle cx="12" cy="10" r="3"/>'),
                            `<span>${server.gamemode}</span>`,
                        ]),
                        createElement('span', { class: 'server-detail' }, [
                            createSVG('globe', 'w-4 h-4', '<circle cx="12" cy="12" r="10"/><line x1="2" y1="12" x2="22" y2="12"/><path d="M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10z"/>'),
                            `<span class="server-ping ${server.ping < 100 ? 'low' : server.ping < 200 ? 'medium' : 'high'}">${server.ping}ms</span>`,
                        ]),
                        server.passworded && createElement('span', { class: 'server-detail' }, [
                            createSVG('lock', 'w-4 h-4', '<rect x="3" y="11" width="18" height="11" rx="2" ry="2"/><path d="M7 11V7a5 5 0 0 1 10 0v4"/>'),
                        ]),
                    ]),
                ]),
                createElement('div', { class: 'server-actions' }, [
                    createElement('button', { 
                        class: 'btn btn-primary btn-sm join-btn', 
                        'data-server-id': server.id 
                    }, 'Join'),
                    createElement('button', { 
                        class: 'btn btn-secondary btn-sm info-btn', 
                        'data-server-id': server.id 
                    }, [
                        createSVG('info', 'w-4 h-4', '<circle cx="12" cy="12" r="10"/><line x1="12" y1="16" x2="12" y2="12"/><line x1="12" y1="8" x2="12.01" y2="8"/>'),
                    ]),
                ]),
            ]);
            
            card.querySelector('.join-btn')?.addEventListener('click', (e) => {
                e.stopPropagation();
                joinServer(server.id);
            });
            
            card.querySelector('.info-btn')?.addEventListener('click', (e) => {
                e.stopPropagation();
                showServerInfo(server.id);
            });
            
            card.addEventListener('click', () => {
                showServerInfo(server.id);
            });
            
            listContainer.appendChild(card);
        });
    }
    
    function filterServers(query: string) {
        const cards = page.querySelectorAll('.server-card');
        cards.forEach(card => {
            const name = card.querySelector('.server-name')?.textContent?.toLowerCase() || '';
            const gamemode = card.querySelector('.server-detail')?.textContent?.toLowerCase() || '';
            const match = name.includes(query) || gamemode.includes(query);
            (card as HTMLElement).style.display = match ? 'flex' : 'none';
        });
    }
    
    function joinServer(serverId: string) {
        const username = vimpStore.username || 'Player';
        window.__TAURI__.invoke('connect_vimp_server', { 
            serverId, 
            username,
            password: undefined,
        }).catch(e => console.error('Join failed:', e));
    }
    
    async function showServerInfo(serverId: string) {
        currentServerId = serverId;
        const modal = page.querySelector('#server-info-modal');
        const modalBody = page.querySelector('#modal-server-body');
        const modalName = page.querySelector('#modal-server-name');
        
        if (!modal || !modalBody || !modalName) return;
        
        modalBody.innerHTML = '<div class="flex items-center justify-center py-8"><div class="animate-spin">Loading...</div></div>';
        modal.classList.remove('hidden');
        
        try {
            const info = await window.__TAURI__.invoke('get_vimp_server_info', { serverId });
            modalName.textContent = info.server.name;
            
            modalBody.innerHTML = `
                <div class="grid gap-4">
                    <div class="grid grid-cols-2 gap-4">
                        <div><span class="text-muted">IP</span><div class="font-medium">${info.server.host}:${info.server.port}</div></div>
                        <div><span class="text-muted">Players</span><div class="font-medium">${info.server.players}/${info.server.max_players}</div></div>
                        <div><span class="text-muted">Gamemode</span><div class="font-medium">${info.server.gamemode}</div></div>
                        <div><span class="text-muted">Map</span><div class="font-medium">${info.server.map}</div></div>
                        <div><span class="text-muted">Version</span><div class="font-medium">${info.server.version}</div></div>
                        <div><span class="text-muted">Language</span><div class="font-medium">${info.server.language}</div></div>
                    </div>
                    ${info.rules && Object.keys(info.rules).length > 0 ? `
                        <div>
                            <span class="text-muted">Server Rules</span>
                            <div class="mt-2 grid grid-cols-2 gap-2 text-sm">
                                ${Object.entries(info.rules).map(([k, v]) => `<div><span class="text-muted">${k}</span><div class="font-medium">${v}</div></div>`).join('')}
                            </div>
                        </div>
                    ` : ''}
                    ${info.players && info.players.length > 0 ? `
                        <div>
                            <span class="text-muted">Players (${info.players.length})</span>
                            <div class="mt-2 space-y-1">
                                ${info.players.slice(0, 20).map((p: any) => `
                                    <div class="flex items-center justify-between py-1 px-2 bg-tertiary rounded">
                                        <span>${p.name}</span>
                                        <span class="text-muted text-sm">${p.ping}ms</span>
                                    </div>
                                `).join('')}
                                ${info.players.length > 20 ? `<div class="text-muted text-sm">... and ${info.players.length - 20} more</div>` : ''}
                            </div>
                        </div>
                    ` : ''}
                </div>
            `;
        } catch (e) {
            modalBody.innerHTML = `<div class="text-error">Failed to load server info: ${e}</div>`;
        }
    }
    
    function closeModal() {
        const modal = page.querySelector('#server-info-modal');
        modal?.classList.add('hidden');
        currentServerId = null;
    }
    
    return page;
}