// Play Page
import { createElement, createSVG } from '../utils/dom';
import { useGameStore } from '../stores/game';
import { useSettingsStore } from '../stores/settings';

export function PlayPage() {
    const gameStore = useGameStore();
    const settingsStore = useSettingsStore();
    
    const page = createElement('div', { id: 'page-play', class: 'page active' }, [
        createElement('div', { class: 'page-header' }, [
            createElement('div', {}, [
                createElement('h1', { class: 'page-title' }, 'Play'),
                createElement('p', { class: 'page-subtitle' }, 'Launch GTA VI with VODKA compatibility layer'),
            ]),
            createElement('div', { class: 'page-actions' }, [
                createElement('button', { 
                    class: 'btn btn-primary', 
                    id: 'launch-btn',
                    disabled: !gameStore.status.installed || !gameStore.status.vodka_installed
                }, [
                    createSVG('play', 'w-5 h-5', '<polygon points="5 3 19 12 5 21 5 3"/>'),
                    'Launch Game',
                ]),
                createElement('button', { 
                    class: 'btn btn-secondary', 
                    id: 'prepare-btn'
                }, [
                    createSVG('download', 'w-5 h-5', '<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" y1="15" x2="12" y2="3"/>'),
                    'Prepare Shaders',
                ]),
            ]),
        ]),
        
        createElement('div', { class: 'settings-grid' }, [
            // Game Status Card
            createElement('div', { class: 'card' }, [
                createElement('div', { class: 'card-header' }, [
                    createElement('h2', { class: 'card-title' }, 'Game Status'),
                    createElement('button', { class: 'btn btn-ghost btn-sm', id: 'detect-game-btn' }, 'Detect'),
                ]),
                createElement('div', { class: 'card-content' }, [
                    createElement('div', { class: 'flex items-center gap-4' }, [
                        createElement('div', { 
                            class: `status-indicator ${gameStore.status.installed ? 'online' : 'offline'}`
                        }, []),
                        createElement('div', {}, [
                            createElement('div', { class: 'font-medium', id: 'game-status-text' }, 
                                gameStore.status.installed ? 'Game Found' : 'Game Not Found'),
                            createElement('div', { class: 'text-sm text-muted', id: 'game-path-text' }, 
                                gameStore.status.path || 'Click Detect to find installation'),
                        ]),
                    ]),
                    createElement('div', { class: 'mt-4 flex items-center gap-4' }, [
                        createElement('div', { 
                            class: `status-indicator ${gameStore.status.vodka_installed ? 'online' : 'offline'}`
                        }, []),
                        createElement('div', {}, [
                            createElement('div', { class: 'font-medium', id: 'vodka-status-text' }, 
                                gameStore.status.vodka_installed ? 'VODKA Found' : 'VODKA Not Found'),
                            createElement('div', { class: 'text-sm text-muted', id: 'vodka-path-text' }, 
                                gameStore.status.vodka_path || 'Configure in Settings'),
                        ]),
                    ]),
                    createElement('div', { class: 'mt-4 grid grid-cols-2 gap-4 text-sm', id: 'version-info' }, [
                        createElement('div', {}, [
                            createElement('span', { class: 'text-muted' }, 'Game Version: '),
                            createElement('span', { class: 'font-medium', id: 'game-version' }, gameStore.status.version || 'Unknown'),
                        ]),
                        createElement('div', {}, [
                            createElement('span', { class: 'text-muted' }, 'VODKA Version: '),
                            createElement('span', { class: 'font-medium', id: 'vodka-version' }, gameStore.status.vodka_version || 'Unknown'),
                        ]),
                    ]),
                ]),
            ]),
            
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
                            'Open Profile Folder',
                        ]),
                        createElement('button', { class: 'btn btn-secondary justify-start', id: 'verify-installation' }, [
                            createSVG('check-circle', 'w-5 h-5', '<path d="M22 11.08V12a10 10 0 1 1-5.93-9.14"/><polyline points="22 4 12 14.01 9 11.01"/>'),
                            'Verify Installation',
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
    
    // Event listeners
    page.querySelector('#launch-btn')?.addEventListener('click', async () => {
        try {
            await window.__TAURI__.invoke('launch_game');
        } catch (e) {
            console.error('Launch failed:', e);
        }
    });
    
    page.querySelector('#prepare-btn')?.addEventListener('click', async () => {
        try {
            await window.__TAURI__.invoke('prepare_game_profile', { profileName: 'default' });
        } catch (e) {
            console.error('Prepare failed:', e);
        }
    });
    
    page.querySelector('#detect-game-btn')?.addEventListener('click', async () => {
        try {
            const status = await window.__TAURI__.invoke('detect_game_installation');
            gameStore.updateStatus(status);
        } catch (e) {
            console.error('Detection failed:', e);
        }
    });
    
    page.querySelector('#open-game-folder')?.addEventListener('click', async () => {
        if (gameStore.status.path) {
            await window.__TAURI__.invoke('show_in_folder', { path: gameStore.status.path });
        }
    });
    
    page.querySelector('#open-vodka-folder')?.addEventListener('click', async () => {
        if (gameStore.status.vodka_path) {
            await window.__TAURI__.invoke('show_in_folder', { path: gameStore.status.vodka_path });
        }
    });
    
    page.querySelector('#verify-installation')?.addEventListener('click', async () => {
        try {
            const result = await window.__TAURI__.invoke('verify_vodka_installation');
            console.log('Verification result:', result);
        } catch (e) {
            console.error('Verification failed:', e);
        }
    });
    
    page.querySelector('#apply-preset')?.addEventListener('click', async () => {
        const preset = (page.querySelector('#graphics-preset') as HTMLSelectElement)?.value;
        if (preset) {
            try {
                await window.__TAURI__.invoke('apply_graphics_preset', { preset });
            } catch (e) {
                console.error('Apply preset failed:', e);
            }
        }
    });
    
    // Update UI when game status changes
    gameStore.subscribe(() => {
        const status = gameStore.status;
        (page.querySelector('#game-status-text') as HTMLElement).textContent = 
            status.installed ? 'Game Found' : 'Game Not Found';
        (page.querySelector('#game-path-text') as HTMLElement).textContent = 
            status.path || 'Click Detect to find installation';
        (page.querySelector('#vodka-status-text') as HTMLElement).textContent = 
            status.vodka_installed ? 'VODKA Found' : 'VODKA Not Found';
        (page.querySelector('#vodka-path-text') as HTMLElement).textContent = 
            status.vodka_path || 'Configure in Settings';
        (page.querySelector('#game-version') as HTMLElement).textContent = status.version || 'Unknown';
        (page.querySelector('#vodka-version') as HTMLElement).textContent = status.vodka_version || 'Unknown';
        
        const launchBtn = page.querySelector('#launch-btn') as HTMLButtonElement;
        launchBtn.disabled = !status.installed || !status.vodka_installed;
    });
    
    return page;
}