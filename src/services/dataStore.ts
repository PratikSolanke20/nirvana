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

function normalizeProducts(rawProducts: unknown[]): Product[] {
  return rawProducts
    .filter((p): p is Record<string, unknown> => Boolean(p && typeof p === 'object'))
    .map((p) => {
      let variants = p.variants;
      if (typeof variants === 'string' && variants.trim()) {
        try {
          variants = JSON.parse(variants);
        } catch {
          variants = undefined;
        }
      }
      return {
        id: String(p.id || ''),
        categoryId: String(p.categoryId || 'pizza'),
        name: String(p.name || ''),
        price: Number(p.price) || 0,
        dietary: (String(p.dietary || 'veg') as Product['dietary']) || 'veg',
        available: parseBool(p.available, true),
        variants: Array.isArray(variants) ? variants.map(String) : undefined,
      };
    });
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
    return {
      ...base,
      ...parsed,
      categories: base.categories,
      products: parsed.products?.length ? parsed.products : base.products,
      tables: parsed.tables?.length ? parsed.tables : base.tables,
      orders: parsed.orders ? normalizeOrders(parsed.orders) : [],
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
 * Pulls live snapshot from Client Google Sheet if configured.
 */
export async function syncFromClientSheet(): Promise<Partial<NirvanaState> | null> {
  const url = getClientScriptUrl();
  if (!url) return null;
  try {
    const res = await fetch(`${url}?action=getSnapshot`);
    if (!res.ok) return null;
    const data = await res.json();
    if (data && data.ok) {
      const current = loadState();
      const sheetHasProducts = Array.isArray(data.products) && data.products.length > 0;
      const sheetHasTables = Array.isArray(data.tables) && data.tables.length > 0;

      // Auto-populate Client Google Sheet on first connection if Products or Tables tabs are still empty
      if (!sheetHasProducts || !sheetHasTables) {
        void postToClientSheet('seedInitialData', {
          products: !sheetHasProducts ? current.products : [],
          tables: !sheetHasTables ? current.tables : [],
        });
      }

      const normalizedOrders = Array.isArray(data.orders) ? normalizeOrders(data.orders) : current.orders;
      const merged: NirvanaState = {
        ...current,
        products: sheetHasProducts ? normalizeProducts(data.products) : current.products,
        tables: sheetHasTables ? normalizeTables(data.tables) : current.tables,
        orders: normalizedOrders,
        expenses: Array.isArray(data.expenses) ? normalizeExpenses(data.expenses) : current.expenses,
        loyalty:
          data.loyalty && typeof data.loyalty === 'object'
            ? normalizeLoyaltyMap(data.loyalty as Record<string, unknown>)
            : current.loyalty,
        serviceRequests: Array.isArray(data.serviceRequests)
          ? normalizeServiceRequests(data.serviceRequests)
          : current.serviceRequests,
        billSequence: Math.max(current.billSequence, 100 + normalizedOrders.length),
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

  // 9 successful stamps completed -> 10th order is FREE!
  const isFreeLoyaltyOrder = currentStamps >= CAFE_CONFIG.loyaltyTargetStamps;

  const subTotal = params.items.reduce((sum, item) => sum + item.price * item.quantity, 0);
  const takeawayCharge = params.diningType === 'takeaway' ? CAFE_CONFIG.takeawayFee : 0;
  const loyaltyDiscount = isFreeLoyaltyOrder ? subTotal + takeawayCharge : 0;
  const grandTotal = Math.max(0, subTotal + takeawayCharge - loyaltyDiscount);

  const existingPendingOnTable = state.orders.filter(
    (o) => o.tableNumber === params.tableNumber && o.status === 'pending'
  );
  const sharedSessionId =
    existingPendingOnTable[0]?.tableSessionId ||
    `sess-t${params.tableNumber}-${Date.now()}`;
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
    items: params.items,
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

  // Update loyalty stamps: if this was the 10th (free) order, reset stamps to 0 for next cycle; else +1 stamp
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
  void postToClientSheet('createOrder', { order, loyalty: updatedLoyalty });
  const updatedTable = updatedTables.find((t) => t.tableNumber === params.tableNumber);
  if (updatedTable) {
    void postToClientSheet('upsertTable', updatedTable);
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
  void postToClientSheet('completeBilling', {
    orderIds,
    paymentMethod,
    completedAt: nowIso,
    tables: changedTables,
  });

  return { completedOrders, state: nextState };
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
  let updatedProducts: Product[];
  if (product.id && state.products.some((p) => p.id === product.id)) {
    updatedProducts = state.products.map((p) =>
      p.id === product.id ? ({ ...p, ...product } as Product) : p
    );
  } else {
    const newProduct: Product = {
      ...product,
      id: `prd-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
    };
    updatedProducts = [newProduct, ...state.products];
  }
  const nextState = { ...state, products: updatedProducts };
  saveState(nextState);
  void postToClientSheet('upsertProduct', product);
  return nextState;
}

export function deleteProductFromStore(productId: string): NirvanaState {
  const state = loadState();
  const nextState = {
    ...state,
    products: state.products.filter((p) => p.id !== productId),
  };
  saveState(nextState);
  void postToClientSheet('deleteProduct', { productId });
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
