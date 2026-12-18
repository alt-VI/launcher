// Saves Page
import { createElement, createSVG } from '../utils/dom';
import { createDropdown } from '../utils/dropdown';
import { useNotificationStore } from '../stores/notifications';

export function SavesPage() {
    const notifications = useNotificationStore;

    const page = createElement('div', { id: 'page-saves', class: 'page' }, [
        createElement('div', { class: 'page-header' }, [
            createElement('div', {}, [
                createElement('h1', { class: 'page-title' }, 'Saves'),
                createElement('p', { class: 'page-subtitle' }, 'Manage game saves, profiles, and import from other launchers'),
            ]),
            createElement('div', { class: 'page-actions' }, [
                createElement('button', { class: 'btn btn-primary', id: 'create-profile' }, [
                    createSVG('plus', 'w-5 h-5', '<line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/>'),
                    'New Profile',
                ]),
                createElement('button', { class: 'btn btn-secondary', id: 'import-saves' }, [
                    createSVG('download', 'w-5 h-5', '<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" y1="15" x2="12" y2="3"/>'),
                    'Import Saves',
                ]),
            ]),
        ]),
        
        // Profiles
        createElement('div', { class: 'card' }, [
            createElement('div', { class: 'card-header' }, [
                createElement('h2', { class: 'card-title' }, 'Game Profiles'),
            ]),
            createElement('div', { class: 'card-content' }, [
                createElement('div', { class: 'flex flex-col gap-3', id: 'profiles-list' }, [
                    createElement('div', { class: 'flex items-center justify-center py-8' }, [
                        createElement('div', { class: 'animate-spin' }, 'Loading profiles...'),
                    ]),
                ]),
            ]),
        ]),
        
        // Save Import
        createElement('div', { class: 'card mt-4' }, [
            createElement('div', { class: 'card-header' }, [
                createElement('h2', { class: 'card-title' }, 'Import Saves'),
            ]),
            createElement('div', { class: 'card-content' }, [
                createElement('p', { class: 'text-muted mb-4' }, 'Import saves from LarpCity or other compatible launchers.'),
                createElement('div', { class: 'grid grid-cols-3 gap-4' }, [
                    createElement('button', { class: 'btn btn-secondary justify-start', id: 'import-larpcity' }, [
                        createSVG('database', 'w-5 h-5', '<ellipse cx="12" cy="5" rx="9" ry="3"/><path d="M21 12c0 1.66-4 3-9 3s-9-1.34-9-3"/><path d="M3 5v14c0 1.66 4 3 9 3s9-1.34 9-3V5"/>'),
                        'LarpCity',
                    ]),
                    createElement('button', { class: 'btn btn-secondary justify-start', id: 'import-legacy' }, [
                        createSVG('database', 'w-5 h-5', '<ellipse cx="12" cy="5" rx="9" ry="3"/><path d="M21 12c0 1.66-4 3-9 3s-9-1.34-9-3"/><path d="M3 5v14c0 1.66 4 3 9 3s9-1.34 9-3V5"/>'),
                        'Legacy Launcher',
                    ]),
                    createElement('button', { class: 'btn btn-secondary justify-start', id: 'import-custom' }, [
                        createSVG('folder', 'w-5 h-5', '<path d="M22 19a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h5l2 3h9a2 2 0 0 1 2 2z"/>'),
                        'Custom Folder',
                    ]),
                ]),
            ]),
        ]),
        
        // Backup
        createElement('div', { class: 'card mt-4' }, [
            createElement('div', { class: 'card-header' }, [
                createElement('h2', { class: 'card-title' }, 'Backup & Restore'),
            ]),
            createElement('div', { class: 'card-content' }, [
                createElement('p', { class: 'text-muted mb-4' }, 'Create backups of your saves and restore them if needed.'),
                createElement('div', { class: 'flex gap-3' }, [
                    createElement('button', { class: 'btn btn-primary', id: 'create-backup' }, [
                        createSVG('save', 'w-5 h-5', '<path d="M19 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11l5 5v11a2 2 0 0 1-2 2z"/><polyline points="17 21 17 13 7 13 7 21"/><polyline points="7 3 7 8 15 8"/>'),
                        'Create Backup',
                    ]),
                    createElement('button', { class: 'btn btn-secondary', id: 'restore-backup' }, [
                        createSVG('rotate-ccw', 'w-5 h-5', '<path d="M3 12a9 9 0 1 0 9-9 9.75 9.75 0 0 0-6.74 2.74L3 8"/><path d="M3 3v5h5"/>'),
                        'Restore Backup',
                    ]),
                ]),
                createElement('div', { class: 'mt-4', id: 'backups-list' }, [
                    createElement('p', { class: 'text-muted' }, 'No backups yet'),
                ]),
            ]),
        ]),
        
        // Create Profile Modal
        createElement('div', { class: 'modal-overlay hidden', id: 'create-profile-modal' }, [
            createElement('div', { class: 'modal' }, [
                createElement('div', { class: 'modal-header' }, [
                    createElement('h2', { class: 'modal-title' }, 'Create New Profile'),
                    createElement('button', { class: 'modal-close' }, [
                        createSVG('close', 'w-5 h-5', '<line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/>'),
                    ]),
                ]),
                createElement('div', { class: 'modal-body' }, [
                    createElement('div', { class: 'form-group' }, [
                        createElement('label', { class: 'form-label', for: 'profile-name' }, 'Profile Name'),
                        createElement('input', { type: 'text', class: 'form-input', id: 'profile-name', placeholder: 'My Profile' }),
                    ]),
                    createElement('div', { class: 'form-group' }, [
                        createElement('label', { class: 'form-label', for: 'profile-base' }, 'Base Profile'),
                        createDropdown({
                            id: 'profile-base',
                            value: 'default',
                            options: [
                                { value: 'default', label: 'Default (Clean)' },
                                { value: 'larpcity', label: 'Import from LarpCity' },
                                { value: 'legacy', label: 'Import from legacy launcher' },
                            ],
                        }),
                    ]),
                ]),
                createElement('div', { class: 'modal-footer' }, [
                    createElement('button', { class: 'btn btn-primary', id: 'confirm-create-profile' }, 'Create'),
                    createElement('button', { class: 'btn btn-secondary modal-close-btn' }, 'Cancel'),
                ]),
            ]),
        ]),
    ]);
    
    // Load profiles and backups on mount
    loadProfiles();
    loadBackups();
    
    // Event listeners
    page.querySelector('#create-profile')?.addEventListener('click', () => {
        openModal('create-profile-modal');
    });
    
    page.querySelector('#import-saves')?.addEventListener('click', () => {
        importFromCustomFolder();
    });
    
    page.querySelector('#import-larpcity')?.addEventListener('click', async () => {
        try {
            const count = await window.__TAURI__.invoke('import_saves', { source: 'larpcity' });
            notifications.add({
                title: 'Saves Imported',
                message: `Imported ${count ?? 0} save file(s) from LarpCity.`,
                level: 'success',
            });
            loadProfiles();
        } catch (e: any) {
            console.error('Import failed:', e);
            notifications.add({
                title: 'Import Failed',
                message: String(e?.message || e),
                level: 'error',
            });
        }
    });
    
    page.querySelector('#import-legacy')?.addEventListener('click', async () => {
        try {
            const count = await window.__TAURI__.invoke('import_saves', { source: 'legacy' });
            notifications.add({
                title: 'Saves Imported',
                message: `Imported ${count ?? 0} save file(s) from the legacy launcher.`,
                level: 'success',
            });
            loadProfiles();
        } catch (e: any) {
            console.error('Import failed:', e);
            notifications.add({
                title: 'Import Failed',
                message: String(e?.message || e),
                level: 'error',
            });
        }
    });
    
    page.querySelector('#import-custom')?.addEventListener('click', () => {
        importFromCustomFolder();
    });
    
    page.querySelector('#create-backup')?.addEventListener('click', async () => {
        try {
            const name = await window.__TAURI__.invoke('create_save_backup');
            notifications.add({
                title: 'Backup Created',
                message: name ? `Saved backup: ${name}` : 'Save backup created.',
                level: 'success',
            });
            await loadBackups();
        } catch (e: any) {
            console.error('Backup failed:', e);
            notifications.add({
                title: 'Backup Failed',
                message: String(e?.message || e),
                level: 'error',
            });
        }
    });
    
    page.querySelector('#restore-backup')?.addEventListener('click', async () => {
        try {
            const backups = await window.__TAURI__.invoke('list_backups');
            if (!backups || backups.length === 0) {
                notifications.add({
                    title: 'No Backups',
                    message: 'Create a backup before restoring.',
                    level: 'warning',
                });
                return;
            }
            const latest = backups[0];
            if (confirm(`Restore the most recent backup "${latest.name}"? Current data may be overwritten.`)) {
                await restoreBackup(latest.name);
            }
        } catch (e: any) {
            console.error('Load backups failed:', e);
            notifications.add({
                title: 'Restore Failed',
                message: String(e?.message || e),
                level: 'error',
            });
        }
    });
    
    page.querySelector('#confirm-create-profile')?.addEventListener('click', async () => {
        const name = (page.querySelector('#profile-name') as HTMLInputElement)?.value;
        const base = (page.querySelector('#profile-base') as HTMLSelectElement)?.value;
        
        if (!name || !name.trim()) {
            notifications.add({
                title: 'Profile Name Required',
                message: 'Enter a name for the new profile.',
                level: 'warning',
            });
            return;
        }
        
        try {
            await window.__TAURI__.invoke('create_profile', { name, base });
            closeModal('create-profile-modal');
            (page.querySelector('#profile-name') as HTMLInputElement).value = '';
            notifications.add({
                title: 'Profile Created',
                message: `Profile "${name.trim()}" was created.`,
                level: 'success',
            });
            loadProfiles();
        } catch (e: any) {
            console.error('Create profile failed:', e);
            notifications.add({
                title: 'Create Profile Failed',
                message: String(e?.message || e),
                level: 'error',
            });
        }
    });
    
    page.querySelectorAll('.modal-close, .modal-close-btn').forEach(btn => {
        btn.addEventListener('click', () => {
            const modal = btn.closest('.modal-overlay');
            modal?.classList.add('hidden');
        });
    });
    
    page.querySelector('.modal-overlay')?.addEventListener('click', (e) => {
        if (e.target === e.currentTarget) {
            (e.currentTarget as HTMLElement).classList.add('hidden');
        }
    });

    page.querySelector('#backups-list')?.addEventListener('click', async (e) => {
        const btn = (e.target as HTMLElement).closest('[data-backup]');
        if (!btn) return;
        const backupName = btn.getAttribute('data-backup');
        if (!backupName) return;
        if (confirm(`Restore backup "${backupName}"? Current data may be overwritten.`)) {
            await restoreBackup(backupName);
        }
    });

    async function importFromCustomFolder() {
        try {
            const path = await window.__TAURI__.invoke('select_folder', { title: 'Select Save Folder' });
            if (!path) return;
            const count = await window.__TAURI__.invoke('import_saves', { source: 'custom', path });
            notifications.add({
                title: 'Saves Imported',
                message: `Imported ${count ?? 0} save file(s) from ${path}.`,
                level: 'success',
            });
            loadProfiles();
        } catch (e: any) {
            console.error('Import failed:', e);
            notifications.add({
                title: 'Import Failed',
                message: String(e?.message || e),
                level: 'error',
            });
        }
    }

    async function restoreBackup(name: string) {
        try {
            await window.__TAURI__.invoke('restore_backup', { name });
            notifications.add({
                title: 'Backup Restored',
                message: `Restored ${name}.`,
                level: 'success',
            });
            loadProfiles();
            loadBackups();
        } catch (e: any) {
            console.error('Restore failed:', e);
            notifications.add({
                title: 'Restore Failed',
                message: String(e?.message || e),
                level: 'error',
            });
        }
    }
    
    async function loadProfiles() {
        const listContainer = page.querySelector('#profiles-list');
        if (!listContainer) return;
        
        try {
            const profiles = await window.__TAURI__.invoke('get_profiles');
            renderProfiles(profiles);
        } catch (e: any) {
            console.error('Failed to load profiles:', e);
            listContainer.innerHTML = '';
            listContainer.appendChild(createElement('div', { class: 'flex items-center justify-center py-8' }, [
                createElement('p', { class: 'text-error' }, `Failed to load profiles: ${e?.message || e}`),
            ]));
        }
    }
    
    function renderProfiles(profiles: any[]) {
        const listContainer = page.querySelector('#profiles-list');
        if (!listContainer) return;
        
        if (profiles.length === 0) {
            listContainer.innerHTML = '<div class="flex items-center justify-center py-8"><p class="text-muted">No profiles yet. Create one to get started.</p></div>';
            return;
        }
        
        listContainer.innerHTML = '';
        profiles.forEach(profile => {
            const card = createElement('div', { class: 'server-card' }, [
                createElement('div', { class: 'server-info' }, [
                    createElement('div', { class: 'server-name' }, profile.name),
                    createElement('div', { class: 'server-details' }, [
                        createElement('span', { class: 'server-detail' }, `Created: ${new Date(profile.created).toLocaleDateString()}`),
                        createElement('span', { class: 'server-detail' }, profile.last_used ? `Last used: ${new Date(profile.last_used).toLocaleDateString()}` : 'Never used'),
                    ]),
                ]),
                createElement('div', { class: 'server-actions' }, [
                    createElement('button', { 
                        class: 'btn btn-primary btn-sm', 
                        'data-action': 'load', 
                        'data-profile': profile.name 
                    }, 'Load'),
                    createElement('button', { 
                        class: 'btn btn-secondary btn-sm', 
                        'data-action': 'delete', 
                        'data-profile': profile.name 
                    }, [
                        createSVG('trash', 'w-4 h-4', '<polyline points="3 6 5 6 21 6"/><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/>'),
                    ]),
                ]),
            ]);
            
            card.querySelector('[data-action="load"]')?.addEventListener('click', async (e) => {
                e.stopPropagation();
                const profileName = (e.currentTarget as HTMLElement).dataset.profile;
                try {
                    await window.__TAURI__.invoke('load_profile', { name: profileName });
                    notifications.add({
                        title: 'Profile Loaded',
                        message: `Profile "${profileName}" is now active.`,
                        level: 'success',
                    });
                    loadProfiles();
                } catch (e: any) {
                    console.error('Load profile failed:', e);
                    notifications.add({
                        title: 'Load Profile Failed',
                        message: String(e?.message || e),
                        level: 'error',
                    });
                }
            });
            
            card.querySelector('[data-action="delete"]')?.addEventListener('click', async (e) => {
                e.stopPropagation();
                const profileName = (e.currentTarget as HTMLElement).dataset.profile;
                if (confirm(`Delete profile "${profileName}"? This cannot be undone.`)) {
                    try {
                        await window.__TAURI__.invoke('delete_profile', { name: profileName });
                        notifications.add({
                            title: 'Profile Deleted',
                            message: `Profile "${profileName}" was deleted.`,
                            level: 'success',
                        });
                        loadProfiles();
                    } catch (e: any) {
                        console.error('Delete profile failed:', e);
                        notifications.add({
                            title: 'Delete Profile Failed',
                            message: String(e?.message || e),
                            level: 'error',
                        });
                    }
                }
            });
            
            listContainer.appendChild(card);
        });
    }
    
    async function loadBackups() {
        const listContainer = page.querySelector('#backups-list');
        if (!listContainer) return;
        
        try {
            const backups = await window.__TAURI__.invoke('list_backups');
            if (backups.length === 0) {
                listContainer.innerHTML = '<p class="text-muted">No backups yet</p>';
                return;
            }
            
            listContainer.innerHTML = '';
            backups.forEach((backup: any) => {
                const item = createElement('div', { class: 'flex items-center justify-between py-2 px-3 bg-tertiary rounded' }, [
                    createElement('div', {}, [
                        createElement('div', { class: 'font-medium' }, backup.name),
                        createElement('div', { class: 'text-sm text-muted' }, `${new Date(backup.created).toLocaleString()} · ${formatBytes(backup.size)}`),
                    ]),
                    createElement('button', { class: 'btn btn-ghost btn-sm', 'data-backup': backup.name }, 'Restore'),
                ]);
                listContainer.appendChild(item);
            });
        } catch (e: any) {
            console.error('Failed to load backups:', e);
            listContainer.innerHTML = '';
            listContainer.appendChild(createElement('p', { class: 'text-error' }, `Failed to load backups: ${e?.message || e}`));
        }
    }
    
    function openModal(id: string) {
        const modal = page.querySelector(`#${id}`);
        modal?.classList.remove('hidden');
    }
    
    function closeModal(id: string) {
        const modal = page.querySelector(`#${id}`);
        modal?.classList.add('hidden');
    }
    
    function formatBytes(bytes: number): string {
        if (bytes === 0) return '0 B';
        const k = 1024;
        const sizes = ['B', 'KB', 'MB', 'GB'];
        const i = Math.floor(Math.log(bytes) / Math.log(k));
        return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
    }
    
    return page;
}