// Header component
import { createElement, createSVG } from '../utils/dom';
import { useSettingsStore } from '../stores/settings';

export function Header() {
    const settingsStore = useSettingsStore();
    
    const header = createElement('header', { class: 'header' }, [
        createElement('div', { class: 'header-left' }, [
            createElement('a', { class: 'logo', href: '#' }, [
                createElement('div', { class: 'logo-icon' }, 'VI'),
                createElement('span', { class: 'logo-text' }, 'alt-VI Launcher'),
            ]),
        ]),
        createElement('div', { class: 'header-right' }, [
            createElement('button', { 
                class: 'header-btn', 
                id: 'theme-toggle',
                'aria-label': 'Toggle theme' 
            }, [
                createSVG('sun', 'w-5 h-5', '<circle cx="12" cy="12" r="5"/><line x1="12" y1="1" x2="12" y2="3"/><line x1="12" y1="21" x2="12" y2="23"/><line x1="4.22" y1="4.22" x2="5.64" y2="5.64"/><line x1="18.36" y1="18.36" x2="19.78" y2="19.78"/><line x1="1" y1="12" x2="3" y2="12"/><line x1="21" y1="12" x2="23" y2="12"/><line x1="4.22" y1="19.78" x2="5.64" y2="18.36"/><line x1="18.36" y1="5.64" x2="19.78" y2="4.22"/>'),
                createSVG('moon', 'w-5 h-5 hidden', '<path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z"/>'),
            ]),
            createElement('button', { 
                class: 'header-btn', 
                id: 'settings-btn',
                'aria-label': 'Settings' 
            }, [
                createSVG('settings', 'w-5 h-5', '<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 0 1 0 2.83 2 2 0 0 1-2.83 0l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-2 2 2 2 0 0 1-2-2v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 0 1-2.83 0 2 2 0 0 1 0-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1-2-2 2 2 0 0 1 2-2h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 0 1 0-2.83 2 2 0 0 1 2.83 0l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 2-2 2 2 0 0 1 2 2v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 0 1 2.83 0 2 2 0 0 1 0 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 2 2 2 2 0 0 1-2 2h-.09a1.65 1.65 0 0 0-1.51 1z"/>'),
            ]),
            createElement('div', { class: 'window-controls' }, [
                createElement('button', { class: 'window-btn minimize', 'aria-label': 'Minimize' }, [
                    createSVG('minimize', 'w-4 h-4', '<line x1="5" y1="12" x2="19" y2="12"/>'),
                ]),
                createElement('button', { class: 'window-btn maximize', 'aria-label': 'Maximize' }, [
                    createSVG('maximize', 'w-4 h-4', '<rect x="3" y="3" width="18" height="18" rx="2" ry="2"/>'),
                ]),
                createElement('button', { class: 'window-btn close', 'aria-label': 'Close' }, [
                    createSVG('close', 'w-4 h-4', '<line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/>'),
                ]),
            ]),
        ]),
    ]);
    
    // Theme toggle logic
    const themeToggle = header.querySelector('#theme-toggle');
    const sunIcon = themeToggle?.querySelector('.sun');
    const moonIcon = themeToggle?.querySelector('.moon');
    
    function updateThemeIcons() {
        const isDark = settingsStore.settings.theme === 'dark';
        if (sunIcon && moonIcon) {
            sunIcon.classList.toggle('hidden', isDark);
            moonIcon.classList.toggle('hidden', !isDark);
        }
    }
    
    themeToggle?.addEventListener('click', () => {
        settingsStore.toggleTheme();
    });
    
    settingsStore.subscribe(updateThemeIcons);
    updateThemeIcons();
    
    // Window controls
    header.querySelector('.minimize')?.addEventListener('click', () => {
        window.__TAURI__.window.current().minimize();
    });
    
    header.querySelector('.maximize')?.addEventListener('click', () => {
        window.__TAURI__.window.current().toggleMaximize();
    });
    
    header.querySelector('.close')?.addEventListener('click', () => {
        window.__TAURI__.window.current().close();
    });
    
    // Settings button
    header.querySelector('#settings-btn')?.addEventListener('click', () => {
        window.dispatchEvent(new CustomEvent('navigate', { detail: 'settings' }));
    });
    
    return header;
}