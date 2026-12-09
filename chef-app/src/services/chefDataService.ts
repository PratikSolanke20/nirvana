import { CHEF_CONFIG } from '../config';
import { ChefLicenseState, DiningType, KitchenDishItem, KitchenTicket } from '../types';

export function getLocalDateKey(date = new Date()): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function normalizeDateKey(rawDateKey: unknown, createdAt?: string): string {
  if (typeof rawDateKey === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(rawDateKey.trim())) {
    return rawDateKey.trim();
  }
  const source = createdAt || rawDateKey;
  if (source instanceof Date) {
    return getLocalDateKey(source);
  }
  if (typeof source === 'string' && source.trim()) {
    const parsed = new Date(source);
    if (!Number.isNaN(parsed.getTime())) {
      return getLocalDateKey(parsed);
    }
  }
  return getLocalDateKey();
}

function getDoneOrdersStorageKey(dateKey: string): string {
  return `nirvana_chef_done_orders_${dateKey}`;
}

function getDoneRequestsStorageKey(dateKey: string): string {
  return `nirvana_chef_done_requests_${dateKey}`;
}

function getCachedTicketsStorageKey(dateKey: string): string {
  return `nirvana_chef_cached_tickets_${dateKey}`;
}

export function getLocallyDoneIds(kind: 'order' | 'request', dateKey = getLocalDateKey()): Set<string> {
  try {
    const key = kind === 'order' ? getDoneOrdersStorageKey(dateKey) : getDoneRequestsStorageKey(dateKey);
    const raw = localStorage.getItem(key);
    if (!raw) return new Set();
    return new Set(JSON.parse(raw) as string[]);
  } catch {
    return new Set();
  }
}

export function markIdLocallyDone(kind: 'order' | 'request', id: string, dateKey = getLocalDateKey()): void {
  try {
    const existing = getLocallyDoneIds(kind, dateKey);
    existing.add(id);
    const key = kind === 'order' ? getDoneOrdersStorageKey(dateKey) : getDoneRequestsStorageKey(dateKey);
    localStorage.setItem(key, JSON.stringify(Array.from(existing)));
  } catch {
    // Ignore storage quota errors
  }
}

export function loadCachedTicketsToday(): KitchenTicket[] {
  try {
    const raw = localStorage.getItem(getCachedTicketsStorageKey(getLocalDateKey()));
    if (!raw) return [];
    const parsed = JSON.parse(raw) as KitchenTicket[];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function saveCachedTicketsToday(tickets: KitchenTicket[]): void {
  try {
    localStorage.setItem(getCachedTicketsStorageKey(getLocalDateKey()), JSON.stringify(tickets));
  } catch {
    // Ignore storage quota errors
  }
}

interface RawOrder {
  id: string;
  billNo?: string;
  isAddOn?: boolean | string;
  tableNumber: number | string;
  diningType?: string;
  items?: KitchenDishItem[] | string;
  status?: string;
  createdAt?: string;
  dateKey?: string;
}

interface RawServiceRequest {
  id: string;
  tableNumber: number | string;
  type: 'water' | 'waiter';
  createdAt?: string;
  acknowledged?: boolean | string;
}

function parseBool(value: unknown): boolean {
  if (typeof value === 'boolean') return value;
  if (typeof value === 'string') return value.trim().toLowerCase() === 'true';
  return Boolean(value);
}

function parseItems(raw: RawOrder['items']): KitchenDishItem[] {
  if (Array.isArray(raw)) return raw;
  if (typeof raw === 'string' && raw.trim()) {
    try {
      const parsed = JSON.parse(raw);
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  }
  return [];
}

export function parseSnapshotPayloadToTickets(
  data: {
    orders?: RawOrder[];
    serviceRequests?: RawServiceRequest[];
  },
  extraDoneIds: string[] = []
): KitchenTicket[] {
  const todayKey = getLocalDateKey();
  const doneOrderIds = getLocallyDoneIds('order', todayKey);
  const doneReqIds = getLocallyDoneIds('request', todayKey);
  const nativeDoneSet = new Set(extraDoneIds);

  const orderTickets: KitchenTicket[] = (data.orders || [])
    .map((o) => {
      const createdAt = o.createdAt || new Date().toISOString();
      const dateKey = normalizeDateKey(o.dateKey, createdAt);
      const items = parseItems(o.items);
      const totalQuantity = items.reduce((sum, i) => sum + Number(i.quantity || 1), 0);
      const diningType: DiningType =
        String(o.diningType || 'dine-in').toLowerCase() === 'takeaway' ? 'takeaway' : 'dine-in';

      const idStr = String(o.id);
      return {
        id: idStr,
        kind: 'order' as const,
        tableNumber: Number(o.tableNumber || 1),
        diningType,
        billNo: o.billNo,
        isAddOn: parseBool(o.isAddOn),
        items,
        totalQuantity,
        createdAt,
        dateKey,
        done:
          doneOrderIds.has(idStr) ||
          nativeDoneSet.has(idStr) ||
          String(o.status || '').toLowerCase() === 'completed',
      };
    })
    .filter((t) => t.dateKey === todayKey);

  const requestTickets: KitchenTicket[] = (data.serviceRequests || [])
    .map((r) => {
      const createdAt = r.createdAt || new Date().toISOString();
      const dateKey = normalizeDateKey(undefined, createdAt);
      const ack = parseBool(r.acknowledged);
      const idStr = String(r.id);
      return {
        id: idStr,
        kind: r.type === 'water' ? ('water' as const) : ('waiter' as const),
        tableNumber: Number(r.tableNumber || 1),
        items: [],
        totalQuantity: 1,
        createdAt,
        dateKey,
        done: ack || doneReqIds.has(idStr) || nativeDoneSet.has(idStr),
      };
    })
    .filter((t) => t.dateKey === todayKey);

  return [...requestTickets, ...orderTickets].sort(
    (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
  );
}

let preferFastKitchenFeed = true;

export async function fetchTodayKitchenFeed(extraDoneIds: string[] = []): Promise<KitchenTicket[]> {
  const action = preferFastKitchenFeed ? 'getKitchenFeed' : 'getSnapshot';
  const url = `${CHEF_CONFIG.clientAppsScriptUrl}?action=${action}&t=${Date.now()}`;
  const res = await fetch(url, { method: 'GET', cache: 'no-store' });
  if (!res.ok) {
    throw new Error(`Kitchen sync failed (${res.status})`);
  }
  let data = (await res.json()) as {
    ok?: boolean;
    orders?: RawOrder[];
    serviceRequests?: RawServiceRequest[];
  };

  if (preferFastKitchenFeed && !Array.isArray(data.orders)) {
    preferFastKitchenFeed = false;
    const fallbackRes = await fetch(
      `${CHEF_CONFIG.clientAppsScriptUrl}?action=getSnapshot&t=${Date.now()}`,
      { method: 'GET', cache: 'no-store' }
    );
    if (!fallbackRes.ok) {
      throw new Error(`Kitchen sync failed (${fallbackRes.status})`);
    }
    data = (await fallbackRes.json()) as {
      ok?: boolean;
      orders?: RawOrder[];
      serviceRequests?: RawServiceRequest[];
    };
  }

  if (!data.ok) {
    throw new Error('Kitchen feed returned an invalid response.');
  }

  const tickets = parseSnapshotPayloadToTickets(data, extraDoneIds);
  saveCachedTicketsToday(tickets);
  return tickets;
}

export async function acknowledgeServiceAlertRemote(id: string): Promise<void> {
  markIdLocallyDone('request', id);
  try {
    await fetch(CHEF_CONFIG.clientAppsScriptUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'text/plain;charset=utf-8' },
      body: JSON.stringify({
        action: 'acknowledgeServiceRequest',
        payload: { id },
      }),
    });
  } catch {
    // Local acknowledgment guarantees zero repeat annoyance even if offline briefly
  }
}

export async function fetchChefLicenseState(): Promise<ChefLicenseState> {
  try {
    const url = `${CHEF_CONFIG.licenseAppsScriptUrl}?clientId=${encodeURIComponent(CHEF_CONFIG.clientId)}&t=${Date.now()}`;
    const res = await fetch(url, { method: 'GET', cache: 'no-store' });
    if (!res.ok) return { status: 'active', message: '' };
    const data = (await res.json()) as { ok?: boolean; status?: string; message?: string };
    if (!data.ok) return { status: 'active', message: '' };
    const status =
      data.status === 'suspended' ? 'suspended' : data.status === 'warning' ? 'warning' : 'active';
    return { status, message: data.message || '' };
  } catch {
    return { status: 'active', message: '' };
  }
}
