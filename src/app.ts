// alt-VI Launcher - App creation
import { createElement } from './utils/dom';
import { Header } from './components/Header';
import { Sidebar } from './components/Sidebar';
import { MainContent } from './components/MainContent';
import { NotificationToast } from './components/NotificationToast';
import { useSettingsStore } from './stores/settings';
import { useNotificationStore } from './stores/notifications';

export function createApp() {
    const settingsStore = useSettingsStore();
    const notificationStore = useNotificationStore();
    
    // Create root element
    const root = createElement('div', { id: 'app-root', class: 'app-root' });
    
    // Header
    const header = Header();
    root.appendChild(header);
    
    // Main layout
    const mainLayout = createElement('div', { class: 'main-layout' });
    
    // Sidebar
    const sidebar = Sidebar();
    mainLayout.appendChild(sidebar);
    
    // Main content
    const mainContent = MainContent();
    mainLayout.appendChild(mainContent);
    
    root.appendChild(mainLayout);
    
    // Notification container
    const notificationContainer = createElement('div', { id: 'notifications', class: 'notification-container' });
    root.appendChild(notificationContainer);
    
    // Render notifications
    function renderNotifications() {
        notificationContainer.innerHTML = '';
        notificationStore.notifications.forEach(notification => {
            const toast = NotificationToast(notification);
            notificationContainer.appendChild(toast);
        });
    }
    
    // Subscribe to notification changes
    notificationStore.subscribe(renderNotifications);
    renderNotifications();
    
    // Apply theme
    function applyTheme() {
        document.documentElement.setAttribute('data-theme', settingsStore.settings.theme);
    }
    
    settingsStore.subscribe(applyTheme);
    applyTheme();
    
    return {
        mount: (selector: string) => {
            const container = document.querySelector(selector);
            if (container) {
                container.appendChild(root);
            }
        },
    };
}