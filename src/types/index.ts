export type DietaryType = 'veg' | 'non-veg' | 'egg' | 'beverage';

export interface CategoryInfo {
  id: string;
  name: string;
  badge?: string;
  description: string;
  image: string;
  accentColor: 'blue' | 'peach' | 'lavender';
  sortOrder?: number;
  outOfStock?: boolean;
}

export interface Product {
  id: string;
  categoryId: string;
  name: string;
  price: number;
  dietary: DietaryType;
  available: boolean;
  variants?: string[]; // e.g. for Single Topping Pizza: Onion, Capsicum, Tomato, Corn
  sortOrder?: number;
}

export interface CartItem {
  productId: string;
  name: string;
  price: number;
  quantity: number;
  dietary: DietaryType;
  selectedVariant?: string;
}

export type DiningType = 'dine-in' | 'takeaway';

export type PaymentMethod = 'Cash' | 'UPI' | 'Zomato' | 'Swiggy' | 'Uber Eats';

export type OrderStatus = 'pending' | 'completed';

export interface OrderRecord {
  id: string;
  billNo: string;
  tableSessionId?: string; // Groups multiple friends' orders at the same table into one combined bill
  isAddOn?: boolean;
  tableId: string;
  tableNumber: number;
  customerName: string;
  customerPhone: string;
  diningType: DiningType;
  items: CartItem[];
  subTotal: number;
  takeawayCharge: number;
  loyaltyDiscount: number;
  grandTotal: number;
  isFreeLoyaltyOrder: boolean;
  status: OrderStatus;
  paymentMethod?: PaymentMethod;
  createdAt: string; // ISO string
  completedAt?: string;
  dateKey: string; // YYYY-MM-DD in local time
  source: 'qr' | 'pos';
}

export interface TableItem {
  id: string;
  tableNumber: number;
  label: string;
  capacity: number;
  qrToken: string; // Opaque non-guessable token so users cannot tamper URL table numbers
  status: 'available' | 'occupied';
  activeOrderIds: string[];
}

export interface ExpenseRecord {
  id: string;
  title: string;
  amount: number;
  note?: string;
  dateKey: string; // YYYY-MM-DD
  createdAt: string;
}

export interface LoyaltyProfile {
  phone: string;
  customerName: string;
  stamps: number; // 0 to 9; when 9, next order (10th) is free and resets/cycles
  totalOrders: number;
  freeOrdersClaimed: number;
  lastOrderAt: string;
}

export interface ServiceRequest {
  id: string;
  tableNumber: number;
  type: 'water' | 'waiter';
  createdAt: string;
  acknowledged: boolean;
}

export interface LicenseState {
  status: 'active' | 'warning' | 'suspended';
  message?: string;
  activeMessage?: string;
  warningMessage?: string;
  suspendedMessage?: string;
  checkedAt: string;
}

export interface ReviewTemplate {
  id: string;
  category: string;
  headline: string;
  message: string;
  ctaLabel: string;
}
