// Settings Page
import { createElement, createSVG } from '../utils/dom';
import { useSettingsStore } from '../stores/settings';
import { useGameStore } from '../stores/game';

export function SettingsPage() {
    const settingsStore = useSettingsStore();
    const gameStore = useGameStore();
    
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
            createElement('button', { class: 'tab', 'data-tab': 'game' }, 'Game & VODKA'),
            createElement('button', { class: 'tab', 'data-tab': 'graphics' }, 'Graphics'),
            createElement('button', { class: 'tab', 'data-tab': 'vimp' }, 'VI:MP'),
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
                        createElement('select', { class: 'form-select', id: 'theme' }, [
                            createElement('option', { value: 'dark' }, 'Dark'),
                            createElement('option', { value: 'light' }, 'Light'),
                            createElement('option', { value: 'system' }, 'System'),
                        ]),
                    ]),
                    createElement('div', { class: 'form-group' }, [
                        createElement('label', { class: 'form-label', for: 'language' }, 'Language'),
                        createElement('select', { class: 'form-select', id: 'language' }, [
                            createElement('option', { value: 'en' }, 'English'),
                            createElement('option', { value: 'es' }, 'Español'),
                            createElement('option', { value: 'fr' }, 'Français'),
                            createElement('option', { value: 'de' }, 'Deutsch'),
                            createElement('option', { value: 'ru' }, 'Русский'),
                            createElement('option', { value: 'zh' }, '中文'),
                        ]),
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
        ]),
        
        // Game & VODKA Tab
        createElement('div', { class: 'tab-content', id: 'tab-game' }, [
            createElement('div', { class: 'settings-section' }, [
                createElement('h2', { class: 'settings-section-title' }, 'Game Installation'),
                createElement('div', { class: 'card' }, [
                    createElement('div', { class: 'card-content' }, [
                        createElement('div', { class: 'flex items-center gap-4 mb-4' }, [
                            createElement('div', { 
                                class: `status-indicator ${gameStore.status.installed ? 'online' : 'offline'}` 
                            }, []),
                            createElement('div', {}, [
                                createElement('div', { class: 'font-medium', id: 'settings-game-status' }, 
                                    gameStore.status.installed ? 'Game Found' : 'Game Not Found'),
                                createElement('div', { class: 'text-sm text-muted', id: 'settings-game-path' }, 
                                    gameStore.status.path || 'Not configured'),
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
                createElement('h2', { class: 'settings-section-title' }, 'VODKA Compatibility Layer'),
                createElement('div', { class: 'card' }, [
                    createElement('div', { class: 'card-content' }, [
                        createElement('div', { class: 'flex items-center gap-4 mb-4' }, [
                            createElement('div', { 
                                class: `status-indicator ${gameStore.status.vodka_installed ? 'online' : 'offline'}` 
                            }, []),
                            createElement('div', {}, [
                                createElement('div', { class: 'font-medium', id: 'settings-vodka-status' }, 
                                    gameStore.status.vodka_installed ? 'VODKA Found' : 'VODKA Not Found'),
                                createElement('div', { class: 'text-sm text-muted', id: 'settings-vodka-path' }, 
                                    gameStore.status.vodka_path || 'Not configured'),
                            ]),
                        ]),
                        createElement('div', { class: 'flex gap-3' }, [
                            createElement('button', { class: 'btn btn-primary', id: 'detect-vodka' }, [
                                createSVG('search', 'w-5 h-5', '<circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/>'),
                                'Auto-Detect',
                            ]),
                            createElement('button', { class: 'btn btn-secondary', id: 'browse-vodka' }, [
                                createSVG('folder', 'w-5 h-5', '<path d="M22 19a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h5l2 3h9a2 2 0 0 1 2 2z"/>'),
                                'Browse...',
                            ]),
                            createElement('button', { class: 'btn btn-secondary', id: 'verify-vodka' }, [
                                createSVG('check-circle', 'w-5 h-5', '<path d="M22 11.08V12a10 10 0 1 1-5.93-9.14"/><polyline points="22 4 12 14.01 9 11.01"/>'),
                                'Verify Installation',
                            ]),
                        ]),
                    ]),
                ]),
            ]),
            
            createElement('div', { class: 'settings-section' }, [
                createElement('h2', { class: 'settings-section-title' }, 'Runtimes'),
                createElement('div', { class: 'card' }, [
                    createElement('div', { class: 'card-content' }, [
                        createElement('p', { class: 'text-muted mb-4' }, 'Manage VODKA runtime components (DLSS, FSR, Streamline, etc.)'),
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
        
        // Graphics Tab
        createElement('div', { class: 'tab-content', id: 'tab-graphics' }, [
            createElement('div', { class: 'settings-section' }, [
                createElement('h2', { class: 'settings-section-title' }, 'Display'),
                createElement('div', { class: 'settings-grid' }, [
                    createElement('div', { class: 'form-group' }, [
                        createElement('label', { class: 'form-label', for: 'gfx-resolution' }, 'Resolution'),
                        createElement('select', { class: 'form-select', id: 'gfx-resolution' }, [
                            createElement('option', { value: '1920x1080' }, '1920x1080'),
                            createElement('option', { value: '2560x1440' }, '2560x1440'),
                            createElement('option', { value: '3840x2160' }, '3840x2160'),
                            createElement('option', { value: '3440x1440' }, '3440x1440 (Ultrawide)'),
                            createElement('option', { value: '2560x1080' }, '2560x1080 (Ultrawide)'),
                        ]),
                    ]),
                    createElement('div', { class: 'form-group' }, [
                        createElement('label', { class: 'form-checkbox' }, [
                            createElement('input', { type: 'checkbox', id: 'gfx-fullscreen' }),
                            createElement('label', { for: 'gfx-fullscreen' }, 'Fullscreen'),
                        ]),
                    ]),
                    createElement('div', { class: 'form-group' }, [
                        createElement('label', { class: 'form-checkbox' }, [
                            createElement('input', { type: 'checkbox', id: 'gfx-vsync' }),
                            createElement('label', { for: 'gfx-vsync' }, 'VSync'),
                        ]),
                    ]),
                    createElement('div', { class: 'form-group' }, [
                        createElement('label', { class: 'form-label', for: 'gfx-fov' }, 'Field of View'),
                        createElement('input', { type: 'range', class: 'form-input', id: 'gfx-fov', min: '70', max: '120', value: '90' }),
                        createElement('div', { class: 'text-sm text-muted' }, '<span id="fov-value">90</span>°'),
                    ]),
                ]),
            ]),
            
            createElement('div', { class: 'settings-section' }, [
                createElement('h2', { class: 'settings-section-title' }, 'Upscaling & Frame Generation'),
                createElement('div', { class: 'settings-grid' }, [
                    createElement('div', { class: 'form-group' }, [
                        createElement('label', { class: 'form-label', for: 'gfx-upscaler' }, 'Upscaler'),
                        createElement('select', { class: 'form-select', id: 'gfx-upscaler' }, [
                            createElement('option', { value: 'dlss' }, 'DLSS (NVIDIA)'),
                            createElement('option', { value: 'fsr' }, 'FSR (AMD)'),
                            createElement('option', { value: 'xess' }, 'XeSS (Intel)'),
                            createElement('option', { value: 'taa' }, 'TAAU (Game Default)'),
                            createElement('option', { value: 'off' }, 'Off'),
                        ]),
                    ]),
                    createElement('div', { class: 'form-group' }, [
                        createElement('label', { class: 'form-label', for: 'gfx-upscaler-mode' }, 'Quality Mode'),
                        createElement('select', { class: 'form-select', id: 'gfx-upscaler-mode' }, [
                            createElement('option', { value: 'native' }, 'Native / DLAA'),
                            createElement('option', { value: 'ultra_quality' }, 'Ultra Quality'),
                            createElement('option', { value: 'quality' }, 'Quality'),
                            createElement('option', { value: 'balanced' }, 'Balanced'),
                            createElement('option', { value: 'performance' }, 'Performance'),
                            createElement('option', { value: 'ultra_performance' }, 'Ultra Performance'),
                        ]),
                    ]),
                    createElement('div', { class: 'form-group' }, [
                        createElement('label', { class: 'form-label', for: 'gfx-frame-gen' }, 'Frame Generation'),
                        createElement('select', { class: 'form-select', id: 'gfx-frame-gen' }, [
                            createElement('option', { value: 'off' }, 'Off'),
                            createElement('option', { value: '2x' }, '2x'),
                            createElement('option', { value: '3x' }, '3x'),
                            createElement('option', { value: '4x' }, '4x'),
                        ]),
                    ]),
                    createElement('div', { class: 'form-group' }, [
                        createElement('label', { class: 'form-checkbox' }, [
                            createElement('input', { type: 'checkbox', id: 'gfx-reflex' }),
                            createElement('label', { for: 'gfx-reflex' }, 'NVIDIA Reflex'),
                        ]),
                    ]),
                ]),
            ]),
            
            createElement('div', { class: 'settings-section' }, [
                createElement('h2', { class: 'settings-section-title' }, 'HDR'),
                createElement('div', { class: 'settings-grid' }, [
                    createElement('div', { class: 'form-group' }, [
                        createElement('label', { class: 'form-checkbox' }, [
                            createElement('input', { type: 'checkbox', id: 'gfx-hdr' }),
                            createElement('label', { for: 'gfx-hdr' }, 'Enable HDR'),
                        ]),
                    ]),
                    createElement('div', { class: 'form-group' }, [
                        createElement('label', { class: 'form-label', for: 'gfx-hdr-peak' }, 'Peak Brightness (nits)'),
                        createElement('input', { type: 'number', class: 'form-input', id: 'gfx-hdr-peak', value: '1000', min: '400', max: '4000', step: '100' }),
                    ]),
                    createElement('div', { class: 'form-group' }, [
                        createElement('label', { class: 'form-label', for: 'gfx-hdr-black' }, 'Black Level'),
                        createElement('input', { type: 'range', class: 'form-input', id: 'gfx-hdr-black', min: '0', max: '100', value: '50' }),
                    ]),
                    createElement('div', { class: 'form-group' }, [
                        createElement('label', { class: 'form-label', for: 'gfx-hdr-brightness' }, 'Brightness'),
                        createElement('input', { type: 'range', class: 'form-input', id: 'gfx-hdr-brightness', min: '0', max: '100', value: '50' }),
                    ]),
                    createElement('div', { class: 'form-group' }, [
                        createElement('label', { class: 'form-label', for: 'gfx-hdr-hud' }, 'HUD Brightness (nits)'),
                        createElement('select', { class: 'form-select', id: 'gfx-hdr-hud' }, [
                            createElement('option', { value: '80' }, '80'),
                            createElement('option', { value: '100' }, '100'),
                            createElement('option', { value: '120' }, '120'),
                            createElement('option', { value: '150' }, '150'),
                            createElement('option', { value: '180' }, '180'),
                            createElement('option', { value: '203' }, '203'),
                            createElement('option', { value: '250' }, '250'),
                            createElement('option', { value: '300' }, '300'),
                            createElement('option', { value: '400' }, '400'),
                            createElement('option', { value: '500' }, '500'),
                        ]),
                    ]),
                ]),
            ]),
            
            createElement('div', { class: 'settings-section' }, [
                createElement('h2', { class: 'settings-section-title' }, 'Post-Processing'),
                createElement('div', { class: 'settings-grid' }, [
                    createElement('div', { class: 'form-group' }, [
                        createElement('label', { class: 'form-checkbox' }, [
                            createElement('input', { type: 'checkbox', id: 'gfx-motion-blur' }),
                            createElement('label', { for: 'gfx-motion-blur' }, 'Motion Blur'),
                        ]),
                    ]),
                    createElement('div', { class: 'form-group' }, [
                        createElement('label', { class: 'form-checkbox' }, [
                            createElement('input', { type: 'checkbox', id: 'gfx-dof' }),
                            createElement('label', { for: 'gfx-dof' }, 'Depth of Field'),
                        ]),
                    ]),
                    createElement('div', { class: 'form-group' }, [
                        createElement('label', { class: 'form-checkbox' }, [
                            createElement('input', { type: 'checkbox', id: 'gfx-vignette' }),
                            createElement('label', { for: 'gfx-vignette' }, 'Vignette'),
                        ]),
                    ]),
                    createElement('div', { class: 'form-group' }, [
                        createElement('label', { class: 'form-checkbox' }, [
                            createElement('input', { type: 'checkbox', id: 'gfx-aim-vignette' }),
                            createElement('label', { for: 'gfx-aim-vignette' }, 'Aim & Speed Vignette'),
                        ]),
                    ]),
                    createElement('div', { class: 'form-group' }, [
                        createElement('label', { class: 'form-checkbox' }, [
                            createElement('input', { type: 'checkbox', id: 'gfx-dark-edges' }),
                            createElement('label', { for: 'gfx-dark-edges' }, 'Dark Screen Edges'),
                        ]),
                    ]),
                    createElement('div', { class: 'form-group' }, [
                        createElement('label', { class: 'form-checkbox' }, [
                            createElement('input', { type: 'checkbox', id: 'gfx-heat-haze' }),
                            createElement('label', { for: 'gfx-heat-haze' }, 'Heat Haze'),
                        ]),
                    ]),
                ]),
            ]),
            
            createElement('div', { class: 'settings-section' }, [
                createElement('h2', { class: 'settings-section-title' }, 'Ray Tracing'),
                createElement('div', { class: 'settings-grid' }, [
                    createElement('div', { class: 'form-group' }, [
                        createElement('label', { class: 'form-checkbox' }, [
                            createElement('input', { type: 'checkbox', id: 'gfx-rt' }),
                            createElement('label', { for: 'gfx-rt' }, 'Enable Ray Tracing'),
                        ]),
                    ]),
                    createElement('div', { class: 'form-group' }, [
                        createElement('label', { class: 'form-label', for: 'gfx-rt-quality' }, 'Quality'),
                        createElement('select', { class: 'form-select', id: 'gfx-rt-quality' }, [
                            createElement('option', { value: 'low' }, 'Low'),
                            createElement('option', { value: 'medium' }, 'Medium'),
                            createElement('option', { value: 'high' }, 'High'),
                            createElement('option', { value: 'ultra' }, 'Ultra'),
                        ]),
                    ]),
                ]),
            ]),
            
            createElement('div', { class: 'settings-section' }, [
                createElement('div', { class: 'flex gap-3' }, [
                    createElement('button', { class: 'btn btn-primary', id: 'save-graphics' }, 'Save Graphics Settings'),
                    createElement('button', { class: 'btn btn-secondary', id: 'reset-graphics' }, 'Reset to Defaults'),
                ]),
            ]),
        ]),
        
        // VI:MP Tab
        createElement('div', { class: 'tab-content', id: 'tab-vimp' }, [
            createElement('div', { class: 'settings-section' }, [
                createElement('h2', { class: 'settings-section-title' }, 'Account'),
                createElement('div', { class: 'settings-grid' }, [
                    createElement('div', { class: 'form-group' }, [
                        createElement('label', { class: 'form-label', for: 'vimp-username' }, 'Username'),
                        createElement('input', { type: 'text', class: 'form-input', id: 'vimp-username', placeholder: 'Enter your username' }),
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
                        createElement('select', { class: 'form-select', id: 'vimp-voice-input' }, [
                            createElement('option', { value: '' }, 'Default'),
                        ]),
                    ]),
                    createElement('div', { class: 'form-group' }, [
                        createElement('label', { class: 'form-label', for: 'vimp-voice-output' }, 'Output Device'),
                        createElement('select', { class: 'form-select', id: 'vimp-voice-output' }, [
                            createElement('option', { value: '' }, 'Default'),
                        ]),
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
                        createElement('select', { class: 'form-select', id: 'release-channel' }, [
                            createElement('option', { value: 'stable' }, 'Stable'),
                            createElement('option', { value: 'beta' }, 'Beta'),
                            createElement('option', { value: 'alpha' }, 'Alpha'),
                        ]),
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
                                createElement('div', { class: 'text-sm text-muted' }, 'Version <span id="about-version">Loading...</span>'),
                            ]),
                        ]),
                        createElement('div', { class: 'text-sm text-muted space-y-1' }, [
                            createElement('div', {}, 'A unified launcher for GTA VI multiplayer'),
                            createElement('div', {}, 'Combining VODKA emulation, VI:MP servers, and SixM online features'),
                            createElement('div', {}, 'Built with Tauri, Rust, and TypeScript'),
                        ]),
                        createElement('div', { class: 'mt-4 flex gap-3' }, [
                            createElement('button', { class: 'btn btn-secondary', id: 'view-license' }, 'View License'),
                            createElement('button', { class: 'btn btn-secondary', id: 'view-credits' }, 'Credits'),
                            createElement('button', { class: 'btn btn-secondary', id: 'report-issue' }, 'Report Issue'),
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
            const targetTab = tab.dataset.tab;
            tabs.forEach(t => t.classList.toggle('active', t === tab));
            tabContents.forEach(c => c.classList.toggle('active', c.id === `tab-${targetTab}`));
        });
    });
    
    // Load settings into UI
    loadSettings();
    
    // Event listeners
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
    
    // Game paths
    page.querySelector('#detect-game')?.addEventListener('click', async () => {
        try {
            const status = await window.__TAURI__.invoke('detect_game_installation');
            gameStore.updateStatus(status);
            updateGameUI(status);
        } catch (e) {
            console.error('Detection failed:', e);
        }
    });
    
    page.querySelector('#browse-game')?.addEventListener('click', async () => {
        const path = await window.__TAURI__.invoke('select_folder', { title: 'Select GTA VI Installation Directory' });
        if (path) {
            settingsStore.updateSetting('game_install_path', path);
            await window.__TAURI__.invoke('detect_game_installation');
        }
    });
    
    page.querySelector('#detect-vodka')?.addEventListener('click', async () => {
        try {
            const status = await window.__TAURI__.invoke('detect_vodka_installation');
            gameStore.updateStatus(status);
            updateGameUI(status);
        } catch (e) {
            console.error('Detection failed:', e);
        }
    });
    
    page.querySelector('#browse-vodka')?.addEventListener('click', async () => {
        const path = await window.__TAURI__.invoke('select_folder', { title: 'Select VODKA Installation Directory' });
        if (path) {
            settingsStore.updateSetting('vodka_path', path);
            await window.__TAURI__.invoke('detect_vodka_installation');
        }
    });
    
    page.querySelector('#verify-vodka')?.addEventListener('click', async () => {
        try {
            const result = await window.__TAURI__.invoke('verify_vodka_installation');
            console.log('Verification result:', result);
        } catch (e) {
            console.error('Verification failed:', e);
        }
    });
    
    // Runtimes
    loadRuntimes();
    page.querySelector('#runtimes-tbody')?.addEventListener('click', async (e) => {
        const btn = (e.target as HTMLElement).closest('button');
        if (btn?.dataset.action === 'install') {
            const runtime = btn.dataset.runtime;
            try {
                await window.__TAURI__.invoke('install_runtime', { runtimeName: runtime });
                loadRuntimes();
            } catch (e) {
                console.error('Install failed:', e);
            }
        }
    });
    
    // Graphics settings
    const graphicsInputs = page.querySelectorAll('#tab-graphics input, #tab-graphics select');
    graphicsInputs.forEach(input => {
        input.addEventListener('change', () => {
            saveGraphicsSettings();
        });
    });
    
    page.querySelector('#save-graphics')?.addEventListener('click', saveGraphicsSettings);
    page.querySelector('#reset-graphics')?.addEventListener('click', async () => {
        try {
            await window.__TAURI__.invoke('reset_graphics_settings');
            loadGraphicsSettings();
        } catch (e) {
            console.error('Reset failed:', e);
        }
    });
    
    // VI:MP settings
    page.querySelector('#vimp-username')?.addEventListener('change', (e) => {
        settingsStore.updateSetting('vimp_username', (e.target as HTMLInputElement).value);
    });
    
    page.querySelector('#vimp-voice-enabled')?.addEventListener('change', (e) => {
        settingsStore.updateSetting('vimp_voice_enabled', (e.target as HTMLInputElement).checked);
    });
    
    page.querySelector('#vimp-voice-ptt')?.addEventListener('change', (e) => {
        settingsStore.updateSetting('vimp_voice_ptt', (e.target as HTMLInputElement).checked);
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
                alert(`Update available: ${update.version}`);
            } else {
                alert('You are on the latest version');
            }
        } catch (e) {
            console.error('Update check failed:', e);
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
        await window.__TAURI__.invoke('open_config_folder');
    });
    
    page.querySelector('#open-logs-folder')?.addEventListener('click', async () => {
        await window.__TAURI__.invoke('open_logs_folder');
    });
    
    page.querySelector('#reset-all-data')?.addEventListener('click', async () => {
        if (confirm('This will reset ALL launcher data including settings, profiles, and caches. Are you sure?')) {
            try {
                await window.__TAURI__.invoke('reset_all_data');
                location.reload();
            } catch (e) {
                console.error('Reset failed:', e);
            }
        }
    });
    
    page.querySelector('#view-license')?.addEventListener('click', async () => {
        await window.__TAURI__.invoke('open_external_url', { url: 'https://github.com/alt-VI/launcher/blob/main/LICENSE' });
    });
    
    page.querySelector('#report-issue')?.addEventListener('click', async () => {
        await window.__TAURI__.invoke('open_external_url', { url: 'https://github.com/alt-VI/launcher/issues/new' });
    });
    
    // Listen for settings changes
    settingsStore.subscribe(loadSettings);
    gameStore.subscribe(updateGameUI);
    
    async function loadSettings() {
        const settings = settingsStore.settings;
        
        (page.querySelector('#theme') as HTMLSelectElement).value = settings.theme;
        (page.querySelector('#language') as HTMLSelectElement).value = settings.language;
        (page.querySelector('#start-minimized') as HTMLInputElement).checked = settings.start_minimized;
        (page.querySelector('#close-to-tray') as HTMLInputElement).checked = settings.close_to_tray;
        (page.querySelector('#auto-update') as HTMLInputElement).checked = settings.auto_update;
        
        (page.querySelector('#vimp-username') as HTMLInputElement).value = settings.vimp_username || '';
        (page.querySelector('#vimp-voice-enabled') as HTMLInputElement).checked = settings.vimp_voice_enabled;
        (page.querySelector('#vimp-voice-ptt') as HTMLInputElement).checked = settings.vimp_voice_ptt;
        (page.querySelector('#vimp-voice-ptt-key') as HTMLInputElement).value = settings.vimp_voice_ptt_key || 'V';
        
        (page.querySelector('#updates-auto-check') as HTMLInputElement).checked = settings.check_updates_on_start;
        
        loadGraphicsSettings();
        
        (page.querySelector('#current-version') as HTMLElement).textContent = '0.1.0';
        (page.querySelector('#about-version') as HTMLElement).textContent = '0.1.0';
    }
    
    function updateGameUI(status: any) {
        (page.querySelector('#settings-game-status') as HTMLElement).textContent = 
            status.installed ? 'Game Found' : 'Game Not Found';
        (page.querySelector('#settings-game-path') as HTMLElement).textContent = 
            status.path || 'Not configured';
        (page.querySelector('#settings-vodka-status') as HTMLElement).textContent = 
            status.vodka_installed ? 'VODKA Found' : 'VODKA Not Found';
        (page.querySelector('#settings-vodka-path') as HTMLElement).textContent = 
            status.vodka_path || 'Not configured';
    }
    
    async function loadRuntimes() {
        const tbody = page.querySelector('#runtimes-tbody');
        if (!tbody) return;
        
        try {
            const runtimes = await window.__TAURI__.invoke('get_runtimes_status');
            tbody.innerHTML = '';
            runtimes.forEach((rt: any) => {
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
                            'data-runtime': rt.name.toLowerCase().replace(/\s+/g, '-')
                        }, rt.installed ? 'Reinstall' : 'Install') : ''),
                ]);
                tbody.appendChild(row);
            });
        } catch (e) {
            console.error('Failed to load runtimes:', e);
        }
    }
    
    async function loadGraphicsSettings() {
        try {
            const settings = await window.__TAURI__.invoke('get_graphics_settings');
            Object.entries(settings).forEach(([key, value]) => {
                const input = page.querySelector(`#gfx-${key}`) as HTMLInputElement | HTMLSelectElement;
                if (input) {
                    if (input.type === 'checkbox') {
                        input.checked = value as boolean;
                    } else if (input.type === 'range') {
                        input.value = value as string;
                        const valueDisplay = page.querySelector(`#${key}-value`);
                        if (valueDisplay) valueDisplay.textContent = value as string;
                    } else {
                        input.value = value as string;
                    }
                }
            });
        } catch (e) {
            console.error('Failed to load graphics settings:', e);
        }
    }
    
    async function saveGraphicsSettings() {
        const settings: Record<string, any> = {};
        const graphicsInputs = page.querySelectorAll('#tab-graphics input, #tab-graphics select');
        
        graphicsInputs.forEach(input => {
            const key = input.id.replace('gfx-', '');
            if (input.type === 'checkbox') {
                settings[key] = (input as HTMLInputElement).checked;
            } else if (input.type === 'range') {
                settings[key] = parseFloat((input as HTMLInputElement).value);
            } else {
                settings[key] = (input as HTMLInputElement).value;
            }
        });
        
        try {
            await window.__TAURI__.invoke('set_graphics_settings', { settings });
        } catch (e) {
            console.error('Failed to save graphics settings:', e);
        }
    }
    
    return page;
}