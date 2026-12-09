import { Capacitor } from '@capacitor/core';
import { LocalNotifications } from '@capacitor/local-notifications';
import { KitchenTicket } from '../types';

let swRegistration: ServiceWorkerRegistration | null = null;
let wakeLockSentinel: WakeLockSentinel | null = null;
let nativeChannelInitialized = false;

export function isNativeAndroidApp(): boolean {
  return Capacitor.isNativePlatform();
}

async function ensureNativeChannel(): Promise<void> {
  if (!isNativeAndroidApp() || nativeChannelInitialized) return;
  nativeChannelInitialized = true;
  try {
    await LocalNotifications.createChannel({
      id: 'cafe_nirvana_kitchen',
      name: 'Kitchen Orders & Table Alerts',
      description: 'Urgent bell alerts for new customer orders, water, and waiter calls',
      importance: 5,
      visibility: 1,
      sound: 'kitchen_bell.wav',
      vibration: true,
      lights: true,
      lightColor: '#10B981',
    });

    await LocalNotifications.registerActionTypes({
      types: [
        {
          id: 'KITCHEN_TICKET_ACTIONS',
          actions: [
            { id: 'mark-done', title: '✓ MARK PREPARED', foreground: true },
            { id: 'dismiss', title: '✕ DISMISS', destructive: true, foreground: false },
          ],
        },
      ],
    });
  } catch {
    // Channel may already exist on older Android OS versions
  }
}

export async function registerChefServiceWorker(): Promise<ServiceWorkerRegistration | null> {
  if (isNativeAndroidApp()) {
    await ensureNativeChannel();
    return null;
  }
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
  if (isNativeAndroidApp()) {
    return 'default';
  }
  if (typeof window === 'undefined' || !('Notification' in window)) {
    return 'unsupported';
  }
  return Notification.permission;
}

export async function checkNotificationPermissionAsync(): Promise<NotificationPermission | 'unsupported'> {
  if (isNativeAndroidApp()) {
    try {
      const status = await LocalNotifications.checkPermissions();
      if (status.display === 'granted') return 'granted';
      if (status.display === 'denied') return 'denied';
      return 'default';
    } catch {
      return 'default';
    }
  }
  return getNotificationPermissionState();
}

export async function requestChefNotificationPermission(): Promise<NotificationPermission | 'unsupported'> {
  if (isNativeAndroidApp()) {
    try {
      await ensureNativeChannel();
      const res = await LocalNotifications.requestPermissions();
      if (res.display === 'granted') return 'granted';
      if (res.display === 'denied') return 'denied';
      return 'default';
    } catch {
      return 'default';
    }
  }
  if (typeof window === 'undefined' || !('Notification' in window)) {
    return 'unsupported';
  }
  try {
    return await Notification.requestPermission();
  } catch {
    return Notification.permission;
  }
}

export async function subscribeNativeNotificationActions(
  onAction: (actionId: string, ticketId: string) => void
): Promise<() => void> {
  if (!isNativeAndroidApp()) return () => {};
  try {
    const handle = await LocalNotifications.addListener('localNotificationActionPerformed', (event) => {
      const ticketId = event.notification?.extra?.ticketId as string | undefined;
      if (!ticketId) return;
      onAction(event.actionId || 'tap', ticketId);
    });
    return () => {
      handle.remove();
    };
  } catch {
    return () => {};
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

function hashTicketToIntId(ticketId: string): number {
  let hash = 0;
  for (let i = 0; i < ticketId.length; i++) {
    hash = (hash * 31 + ticketId.charCodeAt(i)) | 0;
  }
  return Math.abs(hash) % 2000000000 || 1;
}

export async function pushSystemKitchenNotification(ticket: KitchenTicket): Promise<void> {
  const title =
    ticket.kind === 'water'
      ? `WATER REQUEST • Table ${String(ticket.tableNumber).padStart(2, '0')}`
      : ticket.kind === 'waiter'
        ? `CALL WAITER • Table ${String(ticket.tableNumber).padStart(2, '0')}`
        : `${ticket.isAddOn ? 'ADD-ON ' : ''}NEW ORDER • Table ${String(ticket.tableNumber).padStart(2, '0')}`;

  const body = buildNotificationBody(ticket);

  if (isNativeAndroidApp()) {
    try {
      await ensureNativeChannel();
      const perm = await LocalNotifications.checkPermissions();
      if (perm.display !== 'granted') return;

      await LocalNotifications.schedule({
        notifications: [
          {
            id: hashTicketToIntId(`${ticket.kind}-${ticket.id}`),
            title,
            body,
            largeBody: body,
            channelId: 'cafe_nirvana_kitchen',
            sound: 'kitchen_bell.wav',
            actionTypeId: 'KITCHEN_TICKET_ACTIONS',
            extra: {
              ticketId: ticket.id,
              kind: ticket.kind,
              tableNumber: ticket.tableNumber,
            },
          },
        ],
      });
    } catch {
      // Ignore native scheduling failure
    }
    return;
  }

  if (typeof window === 'undefined' || !('Notification' in window)) return;
  if (Notification.permission !== 'granted') return;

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
    // Ignore when blocked
  }
}
