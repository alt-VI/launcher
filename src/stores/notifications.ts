// Notifications Store
import { createStore } from '../utils/store';

interface Notification {
    id: string;
    title: string;
    message: string;
    level: 'info' | 'success' | 'warning' | 'error';
    timestamp: Date;
    read: boolean;
    autoClose?: boolean;
    duration?: number;
}

interface NotificationsState {
    notifications: Notification[];
}

const initialState: NotificationsState = {
    notifications: [],
};

export const useNotificationStore = createStore<NotificationsState>('notifications', initialState, {
    add(notification: Omit<Notification, 'id' | 'timestamp' | 'read'>) {
        const id = crypto.randomUUID();
        const newNotification: Notification = {
            ...notification,
            id,
            timestamp: new Date(),
            read: false,
            autoClose: notification.autoClose ?? true,
            duration: notification.duration ?? 5000,
        };
        
        this.notifications.unshift(newNotification);
        
        // Keep only last 50 notifications
        if (this.notifications.length > 50) {
            this.notifications = this.notifications.slice(0, 50);
        }
        
        // Auto-close
        if (newNotification.autoClose) {
            setTimeout(() => {
                this.remove(newNotification.id);
            }, newNotification.duration);
        }
        
        return id;
    },
    
    remove(id: string) {
        const index = this.notifications.findIndex(n => n.id === id);
        if (index !== -1) {
            this.notifications.splice(index, 1);
        }
    },
    
    markRead(id: string) {
        const notification = this.notifications.find(n => n.id === id);
        if (notification) {
            notification.read = true;
        }
    },
    
    clear() {
        this.notifications = [];
    },
    
    getUnreadCount(): number {
        return this.notifications.filter(n => !n.read).length;
    },
});