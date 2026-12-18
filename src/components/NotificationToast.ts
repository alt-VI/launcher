// NotificationToast component
import { createElement, createSVG } from '../utils/dom';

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

export function NotificationToast(notification: Notification) {
  const autoClose = notification.autoClose ?? true;
  const duration = notification.duration ?? 5000;
  
  const toast = createElement('div', { 
    class: `notification-toast ${notification.level}`, 
    'data-id': notification.id 
  }, [
    createElement('div', { class: 'notification-icon' }, [
      createSVG('icon', 'w-5 h-5', getIcon(notification.level))
    ]),
    createElement('div', { class: 'notification-content' }, [
      createElement('div', { class: 'notification-title' }, notification.title),
      createElement('div', { class: 'notification-message' }, notification.message),
    ]),
    createElement('button', { class: 'notification-close', 'aria-label': 'Close' }, [
      createSVG('close', 'w-4 h-4', '<line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/>')
    ]),
  ]);
  
  // Add click handler for close button
  const closeBtn = toast.querySelector('.notification-close');
  closeBtn?.addEventListener('click', (e) => {
    e.stopPropagation();
    const event = new CustomEvent('notification-close', { detail: notification.id });
    window.dispatchEvent(event);
  });
  
  // Auto-close animation
  if (autoClose) {
    setTimeout(() => {
      toast.classList.add('closing');
      setTimeout(() => {
        toast.remove();
      }, 300);
    }, duration);
  }
  
  return toast;
}

function getIcon(level: string): string {
  switch (level) {
    case 'success':
      return '<path d="M22 11.08V12a10 10 0 1 1-5.93-9.14"/><polyline points="22 4 12 14.01 9 11.01"/>';
    case 'warning':
      return '<path d="M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z"/><line x1="12" y1="9" x2="12" y2="13"/><line x1="12" y1="17" x2="12.01" y2="17"/>';
    case 'error':
      return '<circle cx="12" cy="12" r="10"/><line x1="15" y1="9" x2="9" y2="15"/><line x1="9" y1="9" x2="15" y2="15"/>';
    default:
      return '<circle cx="12" cy="12" r="10"/><line x1="12" y1="16" x2="12" y2="12"/><line x1="12" y1="8" x2="12.01" y2="8"/>';
  }
}