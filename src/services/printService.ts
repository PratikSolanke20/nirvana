import { CAFE_CONFIG } from '../config/cafeConfig';
import { OrderRecord, PaymentMethod } from '../types';
import { formatDisplayDate, formatTime12h, maskPhoneNumber } from '../utils/format';

export interface PrintResult {
  viaBridge: boolean;
  success: boolean;
  message: string;
}

function getBridgeUrl(): string {
  return localStorage.getItem('nirvana_print_bridge_url') || CAFE_CONFIG.printers.printBridgeUrl;
}

export async function checkPrintBridgeHealth(): Promise<{ online: boolean; details?: string }> {
  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 1500);
    const res = await fetch(`${getBridgeUrl()}/health`, { signal: controller.signal });
    clearTimeout(timer);
    if (!res.ok) return { online: false };
    const data = await res.json();
    return { online: true, details: data.status || 'Ready' };
  } catch {
    return { online: false };
  }
}

/**
 * Kitchen Order Ticket (KOT) -> RP3200 plus (192.168.1.251)
 * Mentions ONLY Table Number, Dishes, and Quantities (plus Dining Mode).
 */
export async function printKitchenKOT(order: OrderRecord): Promise<PrintResult> {
  const payload = {
    printerIp: CAFE_CONFIG.printers.kitchenPrinterIp,
    printerModel: CAFE_CONFIG.printers.kitchenPrinterModel,
    tableNumber: order.tableNumber,
    diningType: order.diningType === 'dine-in' ? 'DINE-IN' : 'TAKEAWAY',
    isAddOn: Boolean(order.isAddOn),
    time: formatTime12h(order.createdAt),
    items: order.items.map((item) => ({
      name: item.selectedVariant ? `${item.name} (${item.selectedVariant})` : item.name,
      quantity: item.quantity,
    })),
  };

  try {
    const res = await fetch(`${getBridgeUrl()}/print/kitchen`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    if (res.ok) {
      return { viaBridge: true, success: true, message: 'Sent to Kitchen Printer (RP3200 plus)' };
    }
  } catch {
    // Bridge offline — handled gracefully
  }

  return {
    viaBridge: false,
    success: false,
    message: 'Print Bridge offline — Kitchen KOT queued locally',
  };
}

/**
 * Water / Call Waiter slip -> RP3200 plus (192.168.1.251)
 */
export async function printKitchenServiceSlip(
  tableNumber: number,
  requestType: 'water' | 'waiter'
): Promise<PrintResult> {
  const payload = {
    printerIp: CAFE_CONFIG.printers.kitchenPrinterIp,
    printerModel: CAFE_CONFIG.printers.kitchenPrinterModel,
    tableNumber,
    requestType: requestType === 'water' ? 'WATER REQUEST' : 'CALL WAITER',
    time: formatTime12h(new Date().toISOString()),
  };

  try {
    const res = await fetch(`${getBridgeUrl()}/print/service`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    if (res.ok) {
      return { viaBridge: true, success: true, message: 'Service slip printed on RP3200 plus' };
    }
  } catch {
    // Bridge offline
  }

  return {
    viaBridge: false,
    success: false,
    message: 'Request logged on Admin Portal (Print Bridge offline)',
  };
}

export interface ReceiptPayload {
  printerShareName: string;
  cafeName: string;
  tagline: string;
  address: string;
  phone: string;
  instagram: string;
  billNo: string;
  date: string;
  time: string;
  tableDisplay: string;
  groups: Array<{
    orderLabel: string;
    items: Array<{ name: string; qty: number; rate: number; amount: number }>;
  }>;
  totalItems: number;
  subTotal: number;
  takeawayCharge: number;
  loyaltyDiscount: number;
  grandTotal: number;
  paymentMethod: PaymentMethod;
  reviewQrUrl: string;
}

export function buildReceiptPayload(
  orders: OrderRecord[],
  paymentMethod: PaymentMethod
): ReceiptPayload {
  const primary = orders[0];
  const totalItems = orders.reduce(
    (acc, o) => acc + o.items.reduce((s, it) => s + it.quantity, 0),
    0
  );
  const subTotal = orders.reduce((acc, o) => acc + o.subTotal, 0);
  const takeawayCharge = orders.reduce((acc, o) => acc + o.takeawayCharge, 0);
  const loyaltyDiscount = orders.reduce((acc, o) => acc + o.loyaltyDiscount, 0);
  const grandTotal = Math.max(0, subTotal + takeawayCharge - loyaltyDiscount);

  const diningLabel = primary.diningType === 'dine-in' ? 'Dine-in' : 'Takeaway';

  return {
    printerShareName: CAFE_CONFIG.printers.billingPrinterShareName,
    cafeName: CAFE_CONFIG.name.toUpperCase(),
    tagline: CAFE_CONFIG.tagline,
    address: CAFE_CONFIG.address,
    phone: CAFE_CONFIG.phone,
    instagram: CAFE_CONFIG.instagramHandle,
    billNo: primary.billNo,
    date: formatDisplayDate(primary.dateKey),
    time: formatTime12h(new Date().toISOString()),
    tableDisplay: `${primary.tableNumber} (${diningLabel})`,
    groups: orders.map((order, index) => ({
      orderLabel: `Order ${index + 1} - ${order.customerName} (${maskPhoneNumber(order.customerPhone)})`,
      items: order.items.map((item) => ({
        name: item.selectedVariant ? `${item.name} (${item.selectedVariant})` : item.name,
        qty: item.quantity,
        rate: item.price,
        amount: item.price * item.quantity,
      })),
    })),
    totalItems,
    subTotal,
    takeawayCharge,
    loyaltyDiscount,
    grandTotal,
    paymentMethod,
    reviewQrUrl: CAFE_CONFIG.googleReviewShortUrl,
  };
}

export async function sendTestUsbPrint(): Promise<PrintResult> {
  try {
    const res = await fetch(`${getBridgeUrl()}/print/test-usb`, { method: 'POST' });
    const data = await res.json().catch(() => ({}));
    if (res.ok) {
      return { viaBridge: true, success: true, message: 'Test slip + QR printed on THERMAL!' };
    }
    return {
      viaBridge: true,
      success: false,
      message: data.error || 'Printer returned an error. Check USB cable & THERMAL name.',
    };
  } catch {
    return {
      viaBridge: false,
      success: false,
      message: 'Print Bridge is not running. Double-click print-bridge/start-print-bridge.bat first.',
    };
  }
}

/**
 * Customer Final Bill -> USB THERMAL Receipt Printer (via Print Bridge silent print).
 * Never forces the OS Select Printer dialog when Print Bridge isn't running unless manually triggered.
 */
export async function printThermalCustomerBill(
  orders: OrderRecord[],
  paymentMethod: PaymentMethod,
  _onFallbackPrint?: (receipt: ReceiptPayload) => void
): Promise<PrintResult & { receipt: ReceiptPayload }> {
  const receipt = buildReceiptPayload(orders, paymentMethod);

  try {
    const res = await fetch(`${getBridgeUrl()}/print/bill`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(receipt),
    });
    const data = await res.json().catch(() => ({}));
    if (res.ok) {
      return {
        viaBridge: true,
        success: true,
        message: 'Receipt printed silently on USB THERMAL printer',
        receipt,
      };
    }
    return {
      viaBridge: true,
      success: false,
      message: data.error || 'USB THERMAL printer error — check printer power/paper',
      receipt,
    };
  } catch {
    return {
      viaBridge: false,
      success: false,
      message: 'Print Bridge offline — start print-bridge/start-print-bridge.bat for silent print',
      receipt,
    };
  }
}
