import { CAFE_CONFIG } from '../config/cafeConfig';
import { INITIAL_CATEGORIES, INITIAL_PRODUCTS, INITIAL_TABLES } from '../data/initialMenu';
import {
  CategoryInfo,
  ExpenseRecord,
  LicenseState,
  LoyaltyProfile,
  OrderRecord,
  PaymentMethod,
  Product,
  ServiceRequest,
  TableItem,
} from '../types';
import { generateBillNumber, generateSecureTableToken, getLocalDateKey } from '../utils/format';

export interface NirvanaState {
  categories: CategoryInfo[];
  products: Product[];
  tables: TableItem[];
  orders: OrderRecord[];
  expenses: ExpenseRecord[];
  loyalty: Record<string, LoyaltyProfile>;
  serviceRequests: ServiceRequest[];
  billSequence: number;
  license: LicenseState;
}

const STORAGE_KEY = 'cafe_nirvana_state_v1';
const CHANNEL_NAME = 'cafe_nirvana_sync_v1';

const channel = typeof BroadcastChannel !== 'undefined' ? new BroadcastChannel(CHANNEL_NAME) : null;

function getClientScriptUrl(): string {
  return CAFE_CONFIG.backends.clientSheetScriptUrl;
}

function getLicenseScriptUrl(): string {
  return CAFE_CONFIG.backends.developerLicenseScriptUrl;
}

function createInitialState(): NirvanaState {
  return {
    categories: INITIAL_CATEGORIES,
    products: INITIAL_PRODUCTS,
    tables: INITIAL_TABLES,
    orders: [],
    expenses: [],
    loyalty: {},
    serviceRequests: [],
    billSequence: 100,
    license: {
      status: 'active',
      checkedAt: new Date().toISOString(),
    },
  };
}

function parseBool(val: unknown, fallback = false): boolean {
  if (typeof val === 'boolean') return val;
  if (typeof val === 'string') return val.trim().toUpperCase() === 'TRUE';
  return fallback;
}

function normalizeDateKey(raw: unknown, fallbackIso?: unknown): string {
  if (typeof raw === 'string') {
    const trimmed = raw.trim();
    if (/^\d{4}-\d{2}-\d{2}$/.test(trimmed)) return trimmed;
    const parsed = new Date(trimmed);
    if (!isNaN(parsed.getTime())) return getLocalDateKey(parsed);
  } else if (raw instanceof Date && !isNaN(raw.getTime())) {
    return getLocalDateKey(raw);
  }
  if (fallbackIso) {
    const fb = new Date(String(fallbackIso));
    if (!isNaN(fb.getTime())) return getLocalDateKey(fb);
  }
  return getLocalDateKey();
}

function normalizeOrders(rawOrders: unknown[]): OrderRecord[] {
  return rawOrders
    .filter((o): o is Record<string, unknown> => Boolean(o && typeof o === 'object'))
    .map((o): OrderRecord => {
      let parsedItems = o.items;
      if (typeof parsedItems === 'string') {
        try {
          parsedItems = JSON.parse(parsedItems);
        } catch {
          parsedItems = [];
        }
      }
      const createdAt = o.createdAt ? new Date(String(o.createdAt)).toISOString() : new Date().toISOString();
      const rawStatus = String(o.status || 'pending').trim().toLowerCase();
      return {
        id: String(o.id || ''),
        billNo: String(o.billNo || ''),
        tableSessionId: o.tableSessionId ? String(o.tableSessionId) : undefined,
        isAddOn: parseBool(o.isAddOn, false),
        tableId: String(o.tableId || ''),
        tableNumber: Number(o.tableNumber) || 1,
        customerName: String(o.customerName || 'Guest'),
        customerPhone: String(o.customerPhone || ''),
        diningType: String(o.diningType || 'dine-in') === 'takeaway' ? 'takeaway' : 'dine-in',
        items: Array.isArray(parsedItems) ? parsedItems : [],
        subTotal: Number(o.subTotal) || 0,
        takeawayCharge: Number(o.takeawayCharge) || 0,
        loyaltyDiscount: Number(o.loyaltyDiscount) || 0,
        grandTotal: Number(o.grandTotal) || 0,
        isFreeLoyaltyOrder: parseBool(o.isFreeLoyaltyOrder, false),
        status: rawStatus === 'completed' ? 'completed' : 'pending',
        paymentMethod: o.paymentMethod ? (String(o.paymentMethod) as PaymentMethod) : undefined,
        createdAt,
        completedAt: o.completedAt ? String(o.completedAt) : undefined,
        dateKey: normalizeDateKey(o.dateKey, createdAt),
        source: String(o.source || 'qr') === 'pos' ? 'pos' : 'qr',
      };
    })
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}

function normalizeTables(rawTables: unknown[]): TableItem[] {
  return rawTables
    .filter((t): t is Record<string, unknown> => Boolean(t && typeof t === 'object'))
    .map((t): TableItem => {
      let activeIds = t.activeOrderIds;
      if (typeof activeIds === 'string') {
        try {
          activeIds = JSON.parse(activeIds);
        } catch {
          activeIds = [];
        }
      }
      return {
        id: String(t.id || ''),
        tableNumber: Number(t.tableNumber) || 1,
        label: String(t.label || `Table ${t.tableNumber}`),
        capacity: Number(t.capacity) || 4,
        qrToken: String(t.qrToken || ''),
        status: String(t.status || 'available').toLowerCase() === 'occupied' ? 'occupied' : 'available',
        activeOrderIds: Array.isArray(activeIds) ? activeIds.map(String) : [],
      };
    })
    .sort((a, b) => a.tableNumber - b.tableNumber);
}

function normalizeProducts(rawProducts: unknown[]): { products: Product[]; repairedBlankIds: boolean } {
  const seenIds = new Set<string>();
  let repairedBlankIds = false;

  const list = rawProducts
    .filter((p): p is Record<string, unknown> => Boolean(p && typeof p === 'object'))
    .map((p, idx): Product => {
      let variants = p.variants;
      if (typeof variants === 'string' && variants.trim()) {
        try {
          variants = JSON.parse(variants);
        } catch {
          variants = undefined;
        }
      }
      const catId = String(p.categoryId || 'pizza').trim() || 'pizza';
      const name = String(p.name || '').trim();
      let id = String(p.id || '').trim();
      if (!id || seenIds.has(id)) {
        repairedBlankIds = true;
        const slug = name
          .toLowerCase()
          .replace(/[^a-z0-9]+/g, '-')
          .replace(/^-|-$/g, '')
          .slice(0, 18);
        id = `prd-${catId}-${slug || 'item'}-${idx}`;
        while (seenIds.has(id)) {
          id = `${id}-${Math.random().toString(36).slice(2, 5)}`;
        }
      }
      seenIds.add(id);

      const rawSort = p.sortOrder !== undefined && p.sortOrder !== '' ? Number(p.sortOrder) : idx;
      return {
        id,
        categoryId: catId,
        name,
        price: Number(p.price) || 0,
        dietary: (String(p.dietary || 'veg') as Product['dietary']) || 'veg',
        available: parseBool(p.available, true),
        variants: Array.isArray(variants) ? variants.map(String) : undefined,
        sortOrder: Number.isFinite(rawSort) ? rawSort : idx,
      };
    });

  list.sort((a, b) => (a.sortOrder ?? 0) - (b.sortOrder ?? 0));
  return { products: list, repairedBlankIds };
}

function normalizeCategories(rawCategories: unknown[]): CategoryInfo[] {
  const seen = new Set<string>();
  const list = rawCategories
    .filter((c): c is Record<string, unknown> => Boolean(c && typeof c === 'object'))
    .map((c, idx): CategoryInfo => {
      let id = String(c.id || '').trim();
      if (!id || seen.has(id)) {
        id = `cat-${idx}-${Date.now()}`;
      }
      seen.add(id);
      const rawName = String(c.name || id).trim();
      const name = id === 'coolers' && rawName.toLowerCase() === 'coolers' ? 'Hot and Cold Coffee' : rawName;
      const accent = String(c.accentColor || 'blue');
      const accentColor: CategoryInfo['accentColor'] =
        accent === 'peach' ? 'peach' : accent === 'lavender' ? 'lavender' : 'blue';
      const rawSort = c.sortOrder !== undefined && c.sortOrder !== '' ? Number(c.sortOrder) : idx;
      return {
        id,
        name,
        badge: c.badge ? String(c.badge) : undefined,
        description: String(c.description || ''),
        image: String(c.image || '/images/assets/pizza-board.webp'),
        accentColor,
        sortOrder: Number.isFinite(rawSort) ? rawSort : idx,
        outOfStock: parseBool(c.outOfStock, false),
      };
    });
  list.sort((a, b) => (a.sortOrder ?? 0) - (b.sortOrder ?? 0));
  return list;
}

const DELETED_CATS_KEY = 'nirvana_deleted_seed_cats_v1';
const MIGRATED_CATALOG_KEY = 'nirvana_migrated_combo_cd_v1';
const DELETED_ORDER_IDS_KEY = 'nirvana_deleted_order_ids_v1';
const COMPLETED_ORDERS_MAP_KEY = 'nirvana_completed_orders_map_v1';

function getDeletedOrderIdSet(): Set<string> {
  try {
    return new Set(JSON.parse(localStorage.getItem(DELETED_ORDER_IDS_KEY) || '[]'));
  } catch {
    return new Set();
  }
}

function addDeletedOrderId(orderId: string): void {
  try {
    const set = getDeletedOrderIdSet();
    set.add(orderId);
    localStorage.setItem(DELETED_ORDER_IDS_KEY, JSON.stringify(Array.from(set).slice(-300)));
  } catch {
    // Ignore storage error
  }
}

function getCompletedOrdersTombstone(): Record<string, { paymentMethod: PaymentMethod; completedAt: string }> {
  try {
    const raw = localStorage.getItem(COMPLETED_ORDERS_MAP_KEY);
    return raw ? (JSON.parse(raw) as Record<string, { paymentMethod: PaymentMethod; completedAt: string }>) : {};
  } catch {
    return {};
  }
}

function recordCompletedOrdersTombstone(
  orderIds: string[],
  paymentMethod: PaymentMethod,
  completedAt: string
): void {
  try {
    const map = getCompletedOrdersTombstone();
    orderIds.forEach((id) => {
      map[id] = { paymentMethod, completedAt };
    });
    const entries = Object.entries(map).slice(-300);
    localStorage.setItem(COMPLETED_ORDERS_MAP_KEY, JSON.stringify(Object.fromEntries(entries)));
  } catch {
    // Ignore storage error
  }
}

function applyOrderTombstonesAndReconcile(
  orders: OrderRecord[],
  tables: TableItem[]
): { orders: OrderRecord[]; tables: TableItem[] } {
  const deletedSet = getDeletedOrderIdSet();
  const completedMap = getCompletedOrdersTombstone();

  const cleanedOrders = orders
    .filter((o) => !deletedSet.has(o.id))
    .map((o) => {
      const doneMeta = completedMap[o.id];
      if (doneMeta && o.status !== 'completed') {
        return {
          ...o,
          status: 'completed' as const,
          paymentMethod: doneMeta.paymentMethod,
          completedAt: doneMeta.completedAt,
        };
      }
      return o;
    });

  // Truth-reconcile every table directly from active pending orders so billed/deleted tables always return Green
  const reconciledTables = tables.map((tbl) => {
    const pendingForTbl = cleanedOrders.filter(
      (o) => o.tableNumber === tbl.tableNumber && o.status === 'pending'
    );
    return {
      ...tbl,
      status: pendingForTbl.length > 0 ? ('occupied' as const) : ('available' as const),
      activeOrderIds: pendingForTbl.map((o) => o.id),
    };
  });

  return { orders: cleanedOrders, tables: reconciledTables };
}

function getDeletedSeedCats(): Set<string> {
  try {
    return new Set(JSON.parse(localStorage.getItem(DELETED_CATS_KEY) || '[]'));
  } catch {
    return new Set();
  }
}

function markSeedCatDeleted(catId: string): void {
  try {
    const set = getDeletedSeedCats();
    set.add(catId);
    localStorage.setItem(DELETED_CATS_KEY, JSON.stringify(Array.from(set)));
  } catch {
    // Ignore storage error
  }
}

function ensureCatalogMigrations(
  categories: CategoryInfo[],
  products: Product[]
): { categories: CategoryInfo[]; products: Product[]; addedCats: CategoryInfo[]; addedProducts: Product[] } {
  const deleted = getDeletedSeedCats();
  let nextCats = [...categories];
  let nextProducts = [...products];
  const addedCats: CategoryInfo[] = [];
  const addedProducts: Product[] = [];

  // Ensure Coolers is renamed to "Hot and Cold Coffee" if still named "Coolers"
  nextCats = nextCats.map((c) =>
    c.id === 'coolers' && c.name.trim().toLowerCase() === 'coolers'
      ? { ...c, name: 'Hot and Cold Coffee', badge: 'Coffee & Chillers' }
      : c
  );

  // Ensure Combo sits FIRST (before Pizza) if not yet present & not manually deleted
  if (!nextCats.some((c) => c.id === 'combo') && !deleted.has('combo')) {
    const comboCat = INITIAL_CATEGORIES.find((c) => c.id === 'combo');
    if (comboCat) {
      const pizzaIdx = nextCats.findIndex((c) => c.id === 'pizza');
      if (pizzaIdx >= 0) {
        nextCats.splice(pizzaIdx, 0, comboCat);
      } else {
        nextCats.unshift(comboCat);
      }
      addedCats.push(comboCat);
    }
  }

  // Ensure Cold Drinks sits after Hot & Cold Coffee and before Mastani if not yet present & not manually deleted
  if (!nextCats.some((c) => c.id === 'cold-drinks') && !deleted.has('cold-drinks')) {
    const cdCat = INITIAL_CATEGORIES.find((c) => c.id === 'cold-drinks');
    if (cdCat) {
      const mastaniIdx = nextCats.findIndex((c) => c.id === 'mastani');
      const coolersIdx = nextCats.findIndex((c) => c.id === 'coolers');
      if (coolersIdx >= 0) {
        nextCats.splice(coolersIdx + 1, 0, cdCat);
      } else if (mastaniIdx >= 0) {
        nextCats.splice(mastaniIdx, 0, cdCat);
      } else {
        nextCats.push(cdCat);
      }
      addedCats.push(cdCat);
    }
  }

  nextCats = nextCats.map((c, idx) => ({ ...c, sortOrder: idx }));

  if (!nextProducts.some((p) => p.categoryId === 'combo') && !deleted.has('combo')) {
    const starterCombos = INITIAL_PRODUCTS.filter((p) => p.categoryId === 'combo');
    nextProducts = [...starterCombos, ...nextProducts];
    addedProducts.push(...starterCombos);
  }
  if (!nextProducts.some((p) => p.categoryId === 'cold-drinks') && !deleted.has('cold-drinks')) {
    const starterCd = INITIAL_PRODUCTS.filter((p) => p.categoryId === 'cold-drinks');
    nextProducts = [...nextProducts, ...starterCd];
    addedProducts.push(...starterCd);
  }

  return { categories: nextCats, products: nextProducts, addedCats, addedProducts };
}

function normalizeExpenses(rawExpenses: unknown[]): ExpenseRecord[] {
  return rawExpenses
    .filter((e): e is Record<string, unknown> => Boolean(e && typeof e === 'object'))
    .map((e) => {
      const createdAt = e.createdAt ? new Date(String(e.createdAt)).toISOString() : new Date().toISOString();
      return {
        id: String(e.id || ''),
        title: String(e.title || ''),
        amount: Number(e.amount) || 0,
        note: e.note ? String(e.note) : undefined,
        dateKey: normalizeDateKey(e.dateKey, createdAt),
        createdAt,
      };
    });
}

function normalizeLoyaltyMap(rawMap: Record<string, unknown>): Record<string, LoyaltyProfile> {
  const out: Record<string, LoyaltyProfile> = {};
  Object.entries(rawMap).forEach(([k, val]) => {
    if (!val || typeof val !== 'object') return;
    const l = val as Record<string, unknown>;
    const phone = String(l.phone || k).replace(/\D/g, '').slice(-10);
    if (!phone) return;
    out[phone] = {
      phone,
      customerName: String(l.customerName || ''),
      stamps: Number(l.stamps) || 0,
      totalOrders: Number(l.totalOrders) || 0,
      freeOrdersClaimed: Number(l.freeOrdersClaimed) || 0,
      lastOrderAt: String(l.lastOrderAt || new Date().toISOString()),
    };
  });
  return out;
}

const ACK_SRV_KEY = 'nirvana_ack_srv_ids';

function getLocalAckSet(): Set<string> {
  try {
    return new Set(JSON.parse(localStorage.getItem(ACK_SRV_KEY) || '[]'));
  } catch {
    return new Set();
  }
}

function normalizeServiceRequests(rawList: unknown[]): ServiceRequest[] {
  const localAcked = getLocalAckSet();
  return rawList
    .filter((s): s is Record<string, unknown> => Boolean(s && typeof s === 'object'))
    .map((s): ServiceRequest => {
      const id = String(s.id || '');
      return {
        id,
        tableNumber: Number(s.tableNumber) || 1,
        type: String(s.type || 'water') === 'waiter' ? 'waiter' : 'water',
        createdAt: s.createdAt ? new Date(String(s.createdAt)).toISOString() : new Date().toISOString(),
        acknowledged: parseBool(s.acknowledged, false) || localAcked.has(id),
      };
    });
}

export function loadState(): NirvanaState {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      const initial = createInitialState();
      localStorage.setItem(STORAGE_KEY, JSON.stringify(initial));
      return initial;
    }
    const parsed = JSON.parse(raw) as Partial<NirvanaState>;
    const base = createInitialState();
    const normProds = parsed.products?.length
      ? normalizeProducts(parsed.products).products
      : base.products;
    const normCats = parsed.categories?.length
      ? normalizeCategories(parsed.categories)
      : base.categories;
    const migrated = ensureCatalogMigrations(normCats, normProds);
    const baseTables = parsed.tables?.length ? parsed.tables : base.tables;
    const baseOrders = parsed.orders ? normalizeOrders(parsed.orders) : [];
    const reconciled = applyOrderTombstonesAndReconcile(baseOrders, baseTables);
    return {
      ...base,
      ...parsed,
      categories: migrated.categories,
      products: migrated.products,
      tables: reconciled.tables,
      orders: reconciled.orders,
      expenses: parsed.expenses ? normalizeExpenses(parsed.expenses) : [],
      loyalty: parsed.loyalty || {},
      serviceRequests: parsed.serviceRequests || [],
      billSequence: parsed.billSequence || 100,
      license: parsed.license || base.license,
    };
  } catch {
    return createInitialState();
  }
}

export function saveState(state: NirvanaState): void {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  channel?.postMessage({ type: 'STATE_UPDATED', updatedAt: Date.now() });
}

export function subscribeToStateChanges(callback: (state: NirvanaState) => void): () => void {
  const onStorage = (e: StorageEvent) => {
    if (e.key === STORAGE_KEY) {
      callback(loadState());
    }
  };
  const onMessage = () => {
    callback(loadState());
  };
  window.addEventListener('storage', onStorage);
  channel?.addEventListener('message', onMessage);
  return () => {
    window.removeEventListener('storage', onStorage);
    channel?.removeEventListener('message', onMessage);
  };
}

let pendingCatalogSyncCount = 0;
let catalogLockUntilMs = 0;
let lastCatalogMutationAt = 0;
let catalogWriteQueue: Promise<void> = Promise.resolve();

let pendingOrderSyncCount = 0;
let orderLockUntilMs = 0;
let lastOrderMutationAt = 0;
let orderWriteQueue: Promise<void> = Promise.resolve();

function isCatalogSyncLocked(syncStartedAt: number): boolean {
  return (
    pendingCatalogSyncCount > 0 ||
    Date.now() < catalogLockUntilMs ||
    lastCatalogMutationAt >= syncStartedAt
  );
}

function isOrderSyncLocked(syncStartedAt: number): boolean {
  return (
    pendingOrderSyncCount > 0 ||
    Date.now() < orderLockUntilMs ||
    lastOrderMutationAt >= syncStartedAt
  );
}

/**
 * Syncs an action asynchronously with the Client Google Apps Script Web App if configured.
 * Uses text/plain to prevent CORS preflight rejections on Google Apps Script.
 */
async function postToClientSheet(action: string, payload: unknown): Promise<void> {
  const url = getClientScriptUrl();
  if (!url) return;
  try {
    await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'text/plain;charset=utf-8' },
      body: JSON.stringify({ action, payload, timestamp: new Date().toISOString() }),
    });
  } catch {
    // Non-blocking sync; local state remains intact
  }
}

/**
 * Serializes product & category writes and locks remote catalog overwrites during & shortly
 * after mutations so periodic polling never snaps reordered/edited items back to old state.
 */
function enqueueCatalogMutation(action: string, payload: unknown): void {
  pendingCatalogSyncCount += 1;
  lastCatalogMutationAt = Date.now();
  catalogLockUntilMs = Math.max(catalogLockUntilMs, Date.now() + 8000);

  catalogWriteQueue = catalogWriteQueue
    .then(() => postToClientSheet(action, payload))
    .catch(() => {})
    .finally(() => {
      pendingCatalogSyncCount = Math.max(0, pendingCatalogSyncCount - 1);
      catalogLockUntilMs = Math.max(catalogLockUntilMs, Date.now() + 3000);
    });
}

function enqueueOrderMutation(action: string, payload: unknown): void {
  pendingOrderSyncCount += 1;
  lastOrderMutationAt = Date.now();
  orderLockUntilMs = Math.max(orderLockUntilMs, Date.now() + 8000);

  orderWriteQueue = orderWriteQueue
    .then(() => postToClientSheet(action, payload))
    .catch(() => {})
    .finally(() => {
      pendingOrderSyncCount = Math.max(0, pendingOrderSyncCount - 1);
      orderLockUntilMs = Math.max(orderLockUntilMs, Date.now() + 3000);
    });
}

/**
 * Pulls live snapshot from Client Google Sheet if configured.
 */
export async function syncFromClientSheet(): Promise<Partial<NirvanaState> | null> {
  const url = getClientScriptUrl();
  if (!url) return null;
  const syncStartedAt = Date.now();
  try {
    const res = await fetch(`${url}?action=getSnapshot&t=${syncStartedAt}`, { cache: 'no-store' });
    if (!res.ok) return null;
    const data = await res.json();
    if (data && data.ok) {
      const current = loadState();
      const catalogLocked = isCatalogSyncLocked(syncStartedAt);

      const sheetHasProducts = Array.isArray(data.products) && data.products.length > 0;
      const sheetHasTables = Array.isArray(data.tables) && data.tables.length > 0;
      const sheetHasCategories = Array.isArray(data.categories) && data.categories.length > 0;

      let nextCategories = current.categories;
      let nextProducts = current.products;

      if (!catalogLocked) {
        const normalizedRemoteProds = sheetHasProducts
          ? normalizeProducts(data.products)
          : { products: current.products, repairedBlankIds: false };
        const normalizedRemoteCats = sheetHasCategories
          ? normalizeCategories(data.categories)
          : current.categories;

        const migrated = ensureCatalogMigrations(normalizedRemoteCats, normalizedRemoteProds.products);
        nextCategories = migrated.categories;
        nextProducts = migrated.products;

        // Auto-populate Client Google Sheet if tabs are empty OR missing newly added sections/items OR repairing legacy blank IDs
        if (!sheetHasProducts || !sheetHasTables || !sheetHasCategories) {
          void postToClientSheet('seedInitialData', {
            products: !sheetHasProducts ? migrated.products : [],
            tables: !sheetHasTables ? current.tables : [],
            categories: !sheetHasCategories ? migrated.categories : [],
          });
        } else {
          if (normalizedRemoteProds.repairedBlankIds) {
            enqueueCatalogMutation('reorderProducts', { products: migrated.products });
          }
          if (migrated.addedProducts.length > 0 && !localStorage.getItem(MIGRATED_CATALOG_KEY)) {
            localStorage.setItem(MIGRATED_CATALOG_KEY, '1');
            migrated.addedProducts.forEach((p) => enqueueCatalogMutation('upsertProduct', p));
          }
          if (migrated.addedCats.length > 0) {
            migrated.addedCats.forEach((c) => enqueueCatalogMutation('upsertCategory', c));
          }
        }
      }

      const orderLocked = isOrderSyncLocked(syncStartedAt);
      const rawRemoteOrders = Array.isArray(data.orders) ? normalizeOrders(data.orders) : current.orders;
      const rawRemoteTables = sheetHasTables ? normalizeTables(data.tables) : current.tables;

      const effectiveOrders = orderLocked ? current.orders : rawRemoteOrders;
      const effectiveTablesBase = orderLocked ? current.tables : rawRemoteTables;
      const reconciled = applyOrderTombstonesAndReconcile(effectiveOrders, effectiveTablesBase);

      const merged: NirvanaState = {
        ...current,
        categories: nextCategories,
        products: nextProducts,
        tables: reconciled.tables,
        orders: reconciled.orders,
        expenses: Array.isArray(data.expenses) ? normalizeExpenses(data.expenses) : current.expenses,
        loyalty:
          !orderLocked && data.loyalty && typeof data.loyalty === 'object'
            ? normalizeLoyaltyMap(data.loyalty as Record<string, unknown>)
            : current.loyalty,
        serviceRequests: Array.isArray(data.serviceRequests)
          ? normalizeServiceRequests(data.serviceRequests)
          : current.serviceRequests,
        billSequence: Math.max(current.billSequence, 100 + reconciled.orders.length),
      };
      saveState(merged);
      return merged;
    }
  } catch {
    // Ignore offline error
  }
  return null;
}

/**
 * Checks Developer License Google Sheet (Developer controls access for Admin & QR Customer site).
 */
export async function checkDeveloperLicense(): Promise<LicenseState> {
  const url = getLicenseScriptUrl();
  if (!url) {
    return { status: 'active', checkedAt: new Date().toISOString() };
  }
  try {
    const res = await fetch(`${url}?clientId=${encodeURIComponent(CAFE_CONFIG.backends.clientId)}`);
    if (!res.ok) throw new Error('License check failed');
    const data = await res.json();
    const rawStatus = String(data.status || 'active').trim().toLowerCase();
    const status: 'active' | 'warning' | 'suspended' =
      rawStatus === 'suspended' ? 'suspended' : rawStatus === 'warning' ? 'warning' : 'active';
    const nextLicense: LicenseState = {
      status,
      message: data.message || undefined,
      activeMessage: data.activeMessage || undefined,
      warningMessage: data.warningMessage || undefined,
      suspendedMessage: data.suspendedMessage || undefined,
      checkedAt: new Date().toISOString(),
    };
    const state = loadState();
    saveState({ ...state, license: nextLicense });
    return nextLicense;
  } catch {
    return loadState().license;
  }
}

export function getLoyaltyForPhone(phone: string): LoyaltyProfile | null {
  const clean = phone.replace(/\D/g, '').slice(-10);
  if (clean.length < 10) return null;
  const state = loadState();
  return state.loyalty[clean] || null;
}

/**
 * Places a new order (from Customer QR or Admin Walk-in POS).
 * Updates Loyalty Card stamps, marks Table as Occupied (Red), and syncs to Google Sheets.
 */
export function placeOrderInStore(params: {
  tableNumber: number;
  customerName: string;
  customerPhone: string;
  diningType: 'dine-in' | 'takeaway';
  items: OrderRecord['items'];
  source: 'qr' | 'pos';
}): { order: OrderRecord; loyaltyAfter: LoyaltyProfile; state: NirvanaState } {
  const state = loadState();
  const cleanPhone = params.customerPhone.replace(/\D/g, '').slice(-10);
  const existingLoyalty = state.loyalty[cleanPhone];
  const currentStamps = existingLoyalty?.stamps || 0;

  // 9 successful stamps completed -> 10th order unlocks surprise FREE Thick Cold Coffee (Rs. 49) along with their order!
  const isFreeLoyaltyOrder = currentStamps >= CAFE_CONFIG.loyaltyTargetStamps;

  const finalItems = isFreeLoyaltyOrder
    ? [
        ...params.items,
        {
          productId: 'gift-thick-cold-coffee',
          name: 'Thick Cold Coffee (10th Order Free Gift)',
          price: 0,
          quantity: 1,
          dietary: 'beverage' as const,
          selectedVariant: 'Loyalty Surprise Gift • ₹49 FREE',
        },
      ]
    : params.items;

  const subTotal = params.items.reduce((sum, item) => sum + item.price * item.quantity, 0);
  const takeawayCharge = params.diningType === 'takeaway' ? CAFE_CONFIG.takeawayFee : 0;
  const loyaltyDiscount = 0;
  const grandTotal = Math.max(0, subTotal + takeawayCharge);

  const existingPendingOnTable = state.orders.filter(
    (o) => o.tableNumber === params.tableNumber && o.status === 'pending'
  );
  const sharedSessionId =
    existingPendingOnTable[0]?.tableSessionId ||
    `sess-t${params.tableNumber}-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`;
  const isAddOn = existingPendingOnTable.length > 0;

  const nextSeq = state.billSequence + 1;
  const nowIso = new Date().toISOString();
  const dateKey = getLocalDateKey();

  const table = state.tables.find((t) => t.tableNumber === params.tableNumber) || state.tables[0];

  const order: OrderRecord = {
    id: `ord-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    billNo: existingPendingOnTable[0]?.billNo || generateBillNumber(nextSeq),
    tableSessionId: sharedSessionId,
    isAddOn,
    tableId: table ? table.id : `table-${params.tableNumber}`,
    tableNumber: params.tableNumber,
    customerName: params.customerName.trim(),
    customerPhone: cleanPhone,
    diningType: params.diningType,
    items: finalItems,
    subTotal,
    takeawayCharge,
    loyaltyDiscount,
    grandTotal,
    isFreeLoyaltyOrder,
    status: 'pending',
    createdAt: nowIso,
    dateKey,
    source: params.source,
  };

  // Update loyalty stamps: if this was the 10th order (unlocked free gift), reset stamps to 0 so next visit starts fresh from 1st stamp
  const updatedLoyalty: LoyaltyProfile = {
    phone: cleanPhone,
    customerName: params.customerName.trim(),
    stamps: isFreeLoyaltyOrder ? 0 : currentStamps + 1,
    totalOrders: (existingLoyalty?.totalOrders || 0) + 1,
    freeOrdersClaimed: (existingLoyalty?.freeOrdersClaimed || 0) + (isFreeLoyaltyOrder ? 1 : 0),
    lastOrderAt: nowIso,
  };

  // Mark table Occupied (Red) on Admin Dashboard
  const updatedTables = state.tables.map((t) =>
    t.tableNumber === params.tableNumber
      ? {
          ...t,
          status: 'occupied' as const,
          activeOrderIds: [...t.activeOrderIds, order.id],
        }
      : t
  );

  const nextState: NirvanaState = {
    ...state,
    billSequence: isAddOn ? state.billSequence : nextSeq,
    orders: [order, ...state.orders],
    tables: updatedTables,
    loyalty: {
      ...state.loyalty,
      [cleanPhone]: updatedLoyalty,
    },
  };

  saveState(nextState);
  enqueueOrderMutation('createOrder', { order, loyalty: updatedLoyalty });
  const updatedTable = updatedTables.find((t) => t.tableNumber === params.tableNumber);
  if (updatedTable) {
    enqueueOrderMutation('upsertTable', updatedTable);
  }

  return { order, loyaltyAfter: updatedLoyalty, state: nextState };
}

/**
 * Completes billing for an order (or table group of orders) when Print Bill + Payment Method is selected.
 * Marks orders as Completed and turns the Table back to Available (Green).
 */
export function completeOrdersBilling(
  orderIds: string[],
  paymentMethod: PaymentMethod
): { completedOrders: OrderRecord[]; state: NirvanaState } {
  const state = loadState();
  const nowIso = new Date().toISOString();
  const idSet = new Set(orderIds);
  recordCompletedOrdersTombstone(orderIds, paymentMethod, nowIso);

  const affectedTableNumbers = new Set<number>();
  const updatedOrders = state.orders.map((order) => {
    if (!idSet.has(order.id)) return order;
    affectedTableNumbers.add(order.tableNumber);
    return {
      ...order,
      status: 'completed' as const,
      paymentMethod,
      completedAt: nowIso,
    };
  });

  // Free tables if no pending orders remain on those tables
  const updatedTables = state.tables.map((table) => {
    if (!affectedTableNumbers.has(table.tableNumber)) return table;
    const remainingPending = updatedOrders.filter(
      (o) => o.tableNumber === table.tableNumber && o.status === 'pending'
    );
    return {
      ...table,
      status: remainingPending.length > 0 ? ('occupied' as const) : ('available' as const),
      activeOrderIds: remainingPending.map((o) => o.id),
    };
  });

  const nextState: NirvanaState = {
    ...state,
    orders: updatedOrders,
    tables: updatedTables,
  };
  saveState(nextState);

  const completedOrders = updatedOrders.filter((o) => idSet.has(o.id));
  const changedTables = updatedTables.filter((t) => affectedTableNumbers.has(t.tableNumber));
  enqueueOrderMutation('completeBilling', {
    orderIds,
    paymentMethod,
    completedAt: nowIso,
    tables: changedTables,
  });

  return { completedOrders, state: nextState };
}

/**
 * Deletes a mistakenly placed order from Admin Dashboard or Billing, recalculating table status & totals.
 */
export function deleteOrderFromStore(orderId: string): NirvanaState {
  const state = loadState();
  const cleanId = orderId?.trim();
  const target = state.orders.find((o) => o.id === cleanId);
  if (!cleanId || !target) return state;

  addDeletedOrderId(cleanId);

  const updatedOrders = state.orders.filter((o) => o.id !== cleanId);
  const updatedTables = state.tables.map((table) => {
    if (table.tableNumber !== target.tableNumber) return table;
    const remainingPending = updatedOrders.filter(
      (o) => o.tableNumber === table.tableNumber && o.status === 'pending'
    );
    return {
      ...table,
      status: remainingPending.length > 0 ? ('occupied' as const) : ('available' as const),
      activeOrderIds: remainingPending.map((o) => o.id),
    };
  });

  let updatedLoyaltyMap = state.loyalty;
  let adjustedLoyalty: LoyaltyProfile | undefined;
  const cleanPhone = (target.customerPhone || '').replace(/\D/g, '').slice(-10);
  if (cleanPhone.length === 10 && state.loyalty[cleanPhone]) {
    const cur = state.loyalty[cleanPhone];
    adjustedLoyalty = {
      ...cur,
      stamps: target.isFreeLoyaltyOrder ? cur.stamps : Math.max(0, cur.stamps - 1),
      totalOrders: Math.max(0, cur.totalOrders - 1),
    };
    updatedLoyaltyMap = { ...state.loyalty, [cleanPhone]: adjustedLoyalty };
  }

  const nextState: NirvanaState = {
    ...state,
    orders: updatedOrders,
    tables: updatedTables,
    loyalty: updatedLoyaltyMap,
  };
  saveState(nextState);

  const changedTables = updatedTables.filter((t) => t.tableNumber === target.tableNumber);
  enqueueOrderMutation('deleteOrder', {
    orderId: cleanId,
    tables: changedTables,
    loyalty: adjustedLoyalty,
  });

  return nextState;
}

/**
 * Removes or decrements an individual product from a customer's order and updates totals/sheet cleanly.
 * If removing the last product, removes the empty order & releases the table if no other active orders remain.
 */
export function updateOrRemoveOrderItemInStore(
  orderId: string,
  itemIndex: number,
  mode: 'decrement' | 'remove' = 'remove'
): NirvanaState {
  const state = loadState();
  const target = state.orders.find((o) => o.id === orderId);
  if (!target || itemIndex < 0 || itemIndex >= target.items.length) return state;

  const item = target.items[itemIndex];
  const nextItems =
    mode === 'decrement' && item.quantity > 1
      ? target.items.map((it, idx) =>
          idx === itemIndex ? { ...it, quantity: it.quantity - 1 } : it
        )
      : target.items.filter((_, idx) => idx !== itemIndex);

  if (nextItems.length === 0) {
    return deleteOrderFromStore(orderId);
  }

  const nextSubTotal = nextItems.reduce((sum, it) => sum + it.price * it.quantity, 0);
  const nextGrandTotal = Math.max(
    0,
    nextSubTotal + target.takeawayCharge - (target.loyaltyDiscount || 0)
  );
  const updatedOrder: OrderRecord = {
    ...target,
    items: nextItems,
    subTotal: nextSubTotal,
    grandTotal: nextGrandTotal,
  };

  const nextState: NirvanaState = {
    ...state,
    orders: state.orders.map((o) => (o.id === orderId ? updatedOrder : o)),
  };
  saveState(nextState);
  enqueueOrderMutation('updateOrder', { order: updatedOrder });
  return nextState;
}

export function addExpenseToStore(title: string, amount: number, note?: string, dateKey?: string): NirvanaState {
  const state = loadState();
  const expense: ExpenseRecord = {
    id: `exp-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
    title: title.trim(),
    amount,
    note: note?.trim(),
    dateKey: dateKey || getLocalDateKey(),
    createdAt: new Date().toISOString(),
  };
  const nextState: NirvanaState = {
    ...state,
    expenses: [expense, ...state.expenses],
  };
  saveState(nextState);
  void postToClientSheet('addExpense', expense);
  return nextState;
}

export function deleteExpenseFromStore(expenseId: string): NirvanaState {
  const state = loadState();
  const nextState: NirvanaState = {
    ...state,
    expenses: state.expenses.filter((e) => e.id !== expenseId),
  };
  saveState(nextState);
  void postToClientSheet('deleteExpense', { expenseId });
  return nextState;
}

export function upsertProductInStore(product: Omit<Product, 'id'> & { id?: string }): NirvanaState {
  const state = loadState();
  const cleanIncomingId = product.id?.trim();
  const existing = cleanIncomingId ? state.products.find((p) => p.id === cleanIncomingId) : undefined;

  let savedProduct: Product;
  let updatedProducts: Product[];

  if (existing) {
    savedProduct = {
      ...existing,
      ...product,
      id: existing.id,
      sortOrder: product.sortOrder ?? existing.sortOrder ?? 0,
    };
    updatedProducts = state.products.map((p) => (p.id === existing.id ? savedProduct : p));
  } else {
    const newId = `prd-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    const maxSort = state.products.reduce((m, p) => Math.max(m, p.sortOrder ?? 0), 0);
    savedProduct = {
      ...product,
      id: newId,
      sortOrder: product.sortOrder ?? maxSort + 1,
    };
    updatedProducts = [savedProduct, ...state.products];
  }

  const nextState = { ...state, products: updatedProducts };
  saveState(nextState);
  enqueueCatalogMutation('upsertProduct', savedProduct);
  return nextState;
}

export function deleteProductFromStore(productId: string): NirvanaState {
  const state = loadState();
  const cleanId = productId?.trim();
  if (!cleanId) return state;
  const nextState = {
    ...state,
    products: state.products.filter((p) => p.id !== cleanId),
  };
  saveState(nextState);
  enqueueCatalogMutation('deleteProduct', { productId: cleanId });
  return nextState;
}

export function reorderProductsInCategory(categoryId: string, orderedCategoryProductIds: string[]): NirvanaState {
  const state = loadState();
  const orderIndexMap = new Map<string, number>();
  orderedCategoryProductIds.forEach((id, idx) => orderIndexMap.set(id, idx));

  const otherProducts = state.products.filter((p) => p.categoryId !== categoryId);
  const reorderedCategoryProducts = state.products
    .filter((p) => p.categoryId === categoryId)
    .sort((a, b) => (orderIndexMap.get(a.id) ?? 9999) - (orderIndexMap.get(b.id) ?? 9999));

  // Preserve category block order and re-index sequential sortOrder across all products
  const firstCatPos = state.products.findIndex((p) => p.categoryId === categoryId);
  const combined: Product[] = [];
  if (firstCatPos === -1) {
    combined.push(...otherProducts, ...reorderedCategoryProducts);
  } else {
    let inserted = false;
    state.products.forEach((p) => {
      if (p.categoryId === categoryId) {
        if (!inserted) {
          combined.push(...reorderedCategoryProducts);
          inserted = true;
        }
      } else {
        combined.push(p);
      }
    });
  }

  const finalized = combined.map((p, idx) => ({ ...p, sortOrder: idx }));
  const nextState = { ...state, products: finalized };
  saveState(nextState);
  enqueueCatalogMutation('reorderProducts', { products: finalized });
  return nextState;
}

export function upsertCategoryInStore(
  category: Omit<CategoryInfo, 'id'> & { id?: string; insertAt?: 'start' | 'end' | string }
): NirvanaState {
  const state = loadState();
  const cleanId = category.id?.trim();
  const existing = cleanId ? state.categories.find((c) => c.id === cleanId) : undefined;

  let updatedCategories: CategoryInfo[];
  let savedCategory: CategoryInfo;

  if (existing) {
    savedCategory = {
      id: existing.id,
      name: category.name.trim(),
      badge: category.badge?.trim() || undefined,
      description: category.description.trim(),
      image: category.image || existing.image,
      accentColor: category.accentColor || existing.accentColor,
      sortOrder: existing.sortOrder,
      outOfStock: category.outOfStock ?? existing.outOfStock ?? false,
    };
    updatedCategories = state.categories.map((c) => (c.id === existing.id ? savedCategory : c));
  } else {
    const slug = category.name
      .trim()
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '')
      .slice(0, 24);
    const newId = `${slug || 'section'}-${Date.now().toString(36)}`;
    savedCategory = {
      id: newId,
      name: category.name.trim(),
      badge: category.badge?.trim() || undefined,
      description: category.description.trim(),
      image: category.image || '/images/assets/pizza-board.webp',
      accentColor: category.accentColor || 'blue',
      outOfStock: category.outOfStock ?? false,
    };
    const nextList = [...state.categories];
    if (category.insertAt === 'start') {
      nextList.unshift(savedCategory);
    } else if (category.insertAt && category.insertAt !== 'end') {
      const afterIdx = nextList.findIndex((c) => c.id === category.insertAt);
      if (afterIdx >= 0) nextList.splice(afterIdx + 1, 0, savedCategory);
      else nextList.push(savedCategory);
    } else {
      nextList.push(savedCategory);
    }
    updatedCategories = nextList;
  }

  updatedCategories = updatedCategories.map((c, idx) => ({ ...c, sortOrder: idx }));

  const nextState = { ...state, categories: updatedCategories };
  saveState(nextState);
  enqueueCatalogMutation('reorderCategories', { categories: updatedCategories });
  return nextState;
}

export function reorderCategoriesInStore(orderedCategoryIds: string[]): NirvanaState {
  const state = loadState();
  const orderMap = new Map<string, number>();
  orderedCategoryIds.forEach((id, idx) => orderMap.set(id, idx));
  const sorted = [...state.categories]
    .sort((a, b) => (orderMap.get(a.id) ?? 9999) - (orderMap.get(b.id) ?? 9999))
    .map((c, idx) => ({ ...c, sortOrder: idx }));
  const nextState = { ...state, categories: sorted };
  saveState(nextState);
  enqueueCatalogMutation('reorderCategories', { categories: sorted });
  return nextState;
}

export function deleteCategoryFromStore(categoryId: string): NirvanaState {
  const state = loadState();
  const cleanId = categoryId?.trim();
  if (!cleanId || state.categories.length <= 1) return state;
  markSeedCatDeleted(cleanId);
  const nextCategories = state.categories
    .filter((c) => c.id !== cleanId)
    .map((c, idx) => ({ ...c, sortOrder: idx }));
  const nextProducts = state.products
    .filter((p) => p.categoryId !== cleanId)
    .map((p, idx) => ({ ...p, sortOrder: idx }));
  const nextState = {
    ...state,
    categories: nextCategories,
    products: nextProducts,
  };
  saveState(nextState);
  enqueueCatalogMutation('deleteCategory', { categoryId: cleanId });
  enqueueCatalogMutation('reorderCategories', { categories: nextCategories });
  enqueueCatalogMutation('reorderProducts', { products: nextProducts });
  return nextState;
}

export function toggleSectionStockInStore(categoryId: string, outOfStock: boolean): NirvanaState {
  const state = loadState();
  const nextCategories = state.categories.map((c, idx) =>
    c.id === categoryId ? { ...c, outOfStock, sortOrder: idx } : { ...c, sortOrder: idx }
  );
  const nextState = { ...state, categories: nextCategories };
  saveState(nextState);
  enqueueCatalogMutation('reorderCategories', { categories: nextCategories });
  return nextState;
}

export function toggleProductStockInStore(productId: string, available: boolean): NirvanaState {
  const state = loadState();
  const target = state.products.find((p) => p.id === productId);
  if (!target) return state;
  const updated = { ...target, available };
  const nextProducts = state.products.map((p) => (p.id === productId ? updated : p));
  const nextState = { ...state, products: nextProducts };
  saveState(nextState);
  enqueueCatalogMutation('upsertProduct', updated);
  return nextState;
}

export function addTableInStore(tableNumber: number, label: string, capacity: number): NirvanaState {
  const state = loadState();
  const newTable: TableItem = {
    id: `table-${Date.now()}`,
    tableNumber,
    label: label.trim() || `Table ${String(tableNumber).padStart(2, '0')}`,
    capacity,
    qrToken: generateSecureTableToken(),
    status: 'available',
    activeOrderIds: [],
  };
  const nextState = {
    ...state,
    tables: [...state.tables, newTable].sort((a, b) => a.tableNumber - b.tableNumber),
  };
  saveState(nextState);
  void postToClientSheet('upsertTable', newTable);
  return nextState;
}

export function updateTableInStore(
  tableId: string,
  updates: Partial<Pick<TableItem, 'tableNumber' | 'label' | 'capacity' | 'qrToken'>>
): NirvanaState {
  const state = loadState();
  const nextState = {
    ...state,
    tables: state.tables
      .map((t) => (t.id === tableId ? { ...t, ...updates } : t))
      .sort((a, b) => a.tableNumber - b.tableNumber),
  };
  saveState(nextState);
  void postToClientSheet('upsertTable', { tableId, ...updates });
  return nextState;
}

export function deleteTableFromStore(tableId: string): NirvanaState {
  const state = loadState();
  const nextState = {
    ...state,
    tables: state.tables.filter((t) => t.id !== tableId),
  };
  saveState(nextState);
  void postToClientSheet('deleteTable', { tableId });
  return nextState;
}

export function logServiceRequestInStore(tableNumber: number, type: 'water' | 'waiter'): NirvanaState {
  const state = loadState();
  const req: ServiceRequest = {
    id: `srv-${Date.now()}`,
    tableNumber,
    type,
    createdAt: new Date().toISOString(),
    acknowledged: false,
  };
  const nextState = {
    ...state,
    serviceRequests: [req, ...state.serviceRequests.slice(0, 49)],
  };
  saveState(nextState);
  void postToClientSheet('logServiceRequest', req);
  return nextState;
}

export function acknowledgeServiceRequest(requestId: string): NirvanaState {
  const localAcked = getLocalAckSet();
  localAcked.add(requestId);
  localStorage.setItem(ACK_SRV_KEY, JSON.stringify(Array.from(localAcked).slice(-400)));

  const state = loadState();
  const nextState = {
    ...state,
    serviceRequests: state.serviceRequests.map((r) =>
      r.id === requestId ? { ...r, acknowledged: true } : r
    ),
  };
  saveState(nextState);
  void postToClientSheet('acknowledgeServiceRequest', { id: requestId });
  return nextState;
}
