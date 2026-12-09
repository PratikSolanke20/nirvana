export type DietaryType = 'veg' | 'non-veg';
export type DiningType = 'dine-in' | 'takeaway';
export type AlertKind = 'order' | 'water' | 'waiter';

export interface KitchenDishItem {
  productId: string;
  name: string;
  quantity: number;
  dietary: DietaryType;
  selectedVariant?: string;
}

export interface KitchenTicket {
  id: string;
  kind: AlertKind;
  tableNumber: number;
  diningType?: DiningType;
  billNo?: string;
  isAddOn?: boolean;
  items: KitchenDishItem[];
  totalQuantity: number;
  createdAt: string;
  dateKey: string;
  done: boolean;
}

export interface ChefLicenseState {
  status: 'active' | 'warning' | 'suspended';
  message: string;
}

export interface ChefPermissions {
  notifications: NotificationPermission | 'unsupported';
  audioUnlocked: boolean;
  vibrationSupported: boolean;
  wakeLockEnabled: boolean;
  wakeLockActive: boolean;
  repeatBellEnabled: boolean;
  setupCompleted: boolean;
}
