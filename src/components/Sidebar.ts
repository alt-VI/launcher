// Sidebar component
import { createElement, createSVG } from '../utils/dom';

const NAV_ITEMS = [
  { id: 'play', label: 'Play', icon: 'play' },
  { id: 'character', label: 'Character', icon: 'user', wip: true },
  { id: 'online', label: 'Online', icon: 'globe' },
  { id: 'mods', label: 'Mods', icon: 'puzzle' },
  { id: 'saves', label: 'Saves', icon: 'database' },
  { id: 'settings', label: 'Settings', icon: 'settings' },
];

export function Sidebar() {
  const sidebar = createElement('aside', { class: 'sidebar' }, [
    createElement('nav', { class: 'sidebar-nav', role: 'navigation', 'aria-label': 'Main navigation' }, 
      NAV_ITEMS.map(item => createNavItem(item))
    ),
    createElement('div', { class: 'sidebar-footer' }, [
      createElement('div', { class: 'user-info' }, [
        createElement('div', { class: 'user-avatar' }, 'P'),
        createElement('div', { class: 'user-details' }, [
          createElement('div', { class: 'user-name', id: 'sidebar-username' }, 'Player'),
          createElement('div', { class: 'user-status', id: 'sidebar-status' }, 'Offline'),
        ]),
      ]),
    ]),
  ]);
  
  // Handle navigation
  const navItems = sidebar.querySelectorAll('.nav-item');
  navItems.forEach(item => {
    item.addEventListener('click', () => {
      const pageId = (item as HTMLElement).dataset.page;
      if (pageId) {
        window.dispatchEvent(new CustomEvent('navigate', { detail: pageId }));
      }
    });
  });
  
  // Listen for navigation events
  window.addEventListener('navigate', ((e: CustomEvent) => {
    const pageId = e.detail;
    navItems.forEach(item => {
      item.classList.toggle('active', (item as HTMLElement).dataset.page === pageId);
    });
    // Update page visibility
    document.querySelectorAll('.page').forEach(page => {
      page.classList.toggle('active', page.id === `page-${pageId}`);
    });
  }) as EventListener);
  
  return sidebar;
}

function createNavItem(item: { id: string; label: string; icon: string; wip?: boolean }) {
  const icons: Record<string, string> = {
    play: '<polygon points="5 3 19 12 5 21 5 3"/>',
    server: '<rect x="2" y="2" width="20" height="20" rx="2" ry="2"/><line x1="6" y1="6" x2="6.01" y2="6"/><line x1="6" y1="12" x2="6.01" y2="12"/><line x1="6" y1="18" x2="6.01" y2="18"/>',
    user: '<path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/>',
    globe: '<circle cx="12" cy="12" r="10"/><line x1="2" y1="12" x2="22" y2="12"/><path d="M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10z"/>',
    puzzle: '<path d="M19 3a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h14m-2 2h-4m4 4h-4m-8 4h4m4 4h-4"/>',
    database: '<ellipse cx="12" cy="5" rx="9" ry="3"/><path d="M21 12c0 1.66-4 3-9 3s-9-1.34-9-3"/><path d="M3 5v14c0 1.66 4 3 9 3s9-1.34 9-3V5"/>',
    settings: '<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 0 1 0 2.83 2 2 0 0 1-2.83 0l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-2 2 2 2 0 0 1-2-2v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 0 1-2.83 0 2 2 0 0 1 0-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1-2-2 2 2 0 0 1 2-2h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 0 1 0-2.83 2 2 0 0 1 2.83 0l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 2-2 2 2 0 0 1 2 2v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 0 1 2.83 0 2 2 0 0 1 0 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 2 2 2 2 0 0 1-2 2h-.09a1.65 1.65 0 0 0-1.51 1z"/>',
  };
  
  const isActive = item.id === 'play';
  const isWip = item.wip === true;
  const btn = createElement('button', { 
    class: `nav-item${isActive ? ' active' : ''}${isWip ? ' wip-disabled' : ''}`, 
    'data-page': item.id,
    role: 'menuitem',
    'aria-selected': isActive ? 'true' : 'false',
    disabled: isWip,
    title: isWip ? 'Work in Progress - Not Available' : ''
  }, [
    createElement('span', { class: 'nav-icon' }, createSVG(item.icon, 'w-5 h-5', icons[item.icon] || '')),
    createElement('span', { class: 'nav-label' }, item.label),
    isWip ? createElement('span', { class: 'nav-wip-badge' }, 'WIP') : null,
  ].filter(Boolean));
  
  if (isWip) {
    btn.addEventListener('click', (e) => {
      e.preventDefault();
      e.stopPropagation();
    });
  }
  
  return btn;
}
