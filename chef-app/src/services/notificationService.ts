import { KitchenTicket } from '../types';

let swRegistration: ServiceWorkerRegistration | null = null;
let wakeLockSentinel: WakeLockSentinel | null = null;

export async function registerChefServiceWorker(): Promise<ServiceWorkerRegistration | null> {
  if (typeof navigator === 'undefined' || !('serviceWorker' in navigator)) {
    return null;
  }
  try {
    swRegistration = await navigator.serviceWorker.register('/sw.js', { scope: '/' });
    return swRegistration;
  } catch {
    return null;
  }
}

export function getNotificationPermissionState(): NotificationPermission | 'unsupported' {
  if (typeof window === 'undefined' || !('Notification' in window)) {
    return 'unsupported';
  }
  return Notification.permission;
}

export async function requestChefNotificationPermission(): Promise<NotificationPermission | 'unsupported'> {
  if (typeof window === 'undefined' || !('Notification' in window)) {
    return 'unsupported';
  }
  try {
    return await Notification.requestPermission();
  } catch {
    return Notification.permission;
  }
}

export async function requestKitchenWakeLock(): Promise<boolean> {
  if (typeof navigator === 'undefined' || !('wakeLock' in navigator)) {
    return false;
  }
  try {
    if (wakeLockSentinel && !wakeLockSentinel.released) {
      return true;
    }
    wakeLockSentinel = await navigator.wakeLock.request('screen');
    wakeLockSentinel.addEventListener('release', () => {
      wakeLockSentinel = null;
    });
    return true;
  } catch {
    return false;
  }
}

export async function releaseKitchenWakeLock(): Promise<void> {
  if (wakeLockSentinel && !wakeLockSentinel.released) {
    try {
      await wakeLockSentinel.release();
    } catch {
      // Ignore release errors
    }
  }
  wakeLockSentinel = null;
}

export function isWakeLockCurrentlyActive(): boolean {
  return Boolean(wakeLockSentinel && !wakeLockSentinel.released);
}

function buildNotificationBody(ticket: KitchenTicket): string {
  if (ticket.kind === 'water') {
    return `Table ${String(ticket.tableNumber).padStart(2, '0')} requested drinking water. Please send glasses immediately.`;
  }
  if (ticket.kind === 'waiter') {
    return `Table ${String(ticket.tableNumber).padStart(2, '0')} is calling a waiter/staff to the table.`;
  }
  const summary = ticket.items
    .map((item) => {
      const taste = item.selectedVariant ? ` (${item.selectedVariant})` : '';
      return `${item.quantity}x ${item.name}${taste}`;
    })
    .join(', ');
  const mode = ticket.diningType === 'takeaway' ? 'Takeaway' : 'Dine-In';
  return `${mode} • ${summary}`;
}

export async function pushSystemKitchenNotification(ticket: KitchenTicket): Promise<void> {
  if (typeof window === 'undefined' || !('Notification' in window)) return;
  if (Notification.permission !== 'granted') return;

  const title =
    ticket.kind === 'water'
      ? `WATER REQUEST • Table ${String(ticket.tableNumber).padStart(2, '0')}`
      : ticket.kind === 'waiter'
        ? `CALL WAITER • Table ${String(ticket.tableNumber).padStart(2, '0')}`
        : `${ticket.isAddOn ? 'ADD-ON ' : ''}NEW ORDER • Table ${String(ticket.tableNumber).padStart(2, '0')}`;

  const body = buildNotificationBody(ticket);
  const options: NotificationOptions & {
    vibrate?: number[];
    renotify?: boolean;
    actions?: Array<{ action: string; title: string }>;
  } = {
    body,
    icon: '/favicon.png',
    badge: '/favicon.png',
    tag: `chef-${ticket.kind}-${ticket.id}`,
    renotify: true,
    requireInteraction: true,
    vibrate: [240, 100, 320, 100, 380],
    data: {
      ticketId: ticket.id,
      kind: ticket.kind,
      tableNumber: ticket.tableNumber,
    },
    actions: [
      { action: 'mark-done', title: ticket.kind === 'order' ? '✓ Mark Prepared' : '✓ Done' },
      { action: 'dismiss', title: '✕ Dismiss' },
    ],
  };

  try {
    const reg = swRegistration || (await navigator.serviceWorker?.getRegistration());
    if (reg && 'showNotification' in reg) {
      await reg.showNotification(title, options);
      return;
    }
  } catch {
    // Fall back to standard Notification API
  }

  try {
    new Notification(title, {
      body,
      icon: '/favicon.png',
      tag: options.tag,
      requireInteraction: true,
    });
  } catch {
    // Ignore when blocked in certain mobile webviews without SW
  }
}
