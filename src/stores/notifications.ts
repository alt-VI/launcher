// Notifications Store
import { createStore } from './store';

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
  add(notification: Omit<Notification, 'id' | 'timestamp' | 'read'>): string;
  remove(id: string): void;
  markRead(id: string): void;
  clear(): void;
  getUnreadCount(): number;
}

const initialState: NotificationsState = {
  notifications: [],
  add(this: NotificationsState, notification: Omit<Notification, 'id' | 'timestamp' | 'read'>): string {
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
    
    if (this.notifications.length > 50) {
      this.notifications = this.notifications.slice(0, 50);
    }
    
    if (newNotification.autoClose) {
      setTimeout(() => {
        this.remove(newNotification.id);
      }, newNotification.duration);
    }
    
    return id;
  },
  remove(this: NotificationsState, id: string) {
    const index = this.notifications.findIndex(n => n.id === id);
    if (index !== -1) {
      this.notifications.splice(index, 1);
    }
  },
  markRead(this: NotificationsState, id: string) {
    const notification = this.notifications.find(n => n.id === id);
    if (notification) {
      notification.read = true;
    }
  },
  clear(this: NotificationsState) {
    this.notifications = [];
  },
  getUnreadCount(this: NotificationsState): number {
    return this.notifications.filter(n => !n.read).length;
  },
};

export const useNotificationStore = createStore<NotificationsState>('notifications', initialState, {
  add(this: NotificationsState, notification: Omit<Notification, 'id' | 'timestamp' | 'read'>): string {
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
    
    if (this.notifications.length > 50) {
      this.notifications = this.notifications.slice(0, 50);
    }
    
    if (newNotification.autoClose) {
      setTimeout(() => {
        this.remove(newNotification.id);
      }, newNotification.duration);
    }
    
    return id;
  },
  remove(this: NotificationsState, id: string) {
    const index = this.notifications.findIndex(n => n.id === id);
    if (index !== -1) {
      this.notifications.splice(index, 1);
    }
  },
  markRead(this: NotificationsState, id: string) {
    const notification = this.notifications.find(n => n.id === id);
    if (notification) {
      notification.read = true;
    }
  },
  clear(this: NotificationsState) {
    this.notifications = [];
  },
  getUnreadCount(this: NotificationsState): number {
    return this.notifications.filter(n => !n.read).length;
  },
});