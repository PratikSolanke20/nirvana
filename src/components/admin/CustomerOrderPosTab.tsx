import React, { useMemo, useState } from 'react';
import {
  CheckCircle2,
  Clock,
  Minus,
  Plus,
  Printer,
  Search,
  ShoppingBag,
  Utensils,
} from 'lucide-react';
import { CAFE_CONFIG } from '../../config/cafeConfig';
import {
  completeOrdersBilling,
  NirvanaState,
  placeOrderInStore,
} from '../../services/dataStore';
import {
  printKitchenKOT,
  printThermalCustomerBill,
  ReceiptPayload,
} from '../../services/printService';
import { CartItem, DiningType, PaymentMethod, Product } from '../../types';
import { formatCurrency } from '../../utils/format';
import { DietaryIndicator } from '../customer/DietaryIndicator';
import { PAYMENT_BRAND_OPTIONS } from './PaymentModeBadges';

interface CustomerOrderPosTabProps {
  state: NirvanaState;
  onRefreshState: () => void;
  onFallbackPrint: (receipt: ReceiptPayload) => void;
}

export const CustomerOrderPosTab: React.FC<CustomerOrderPosTabProps> = ({
  state,
  onRefreshState,
  onFallbackPrint,
}) => {
  const [selectedCategoryId, setSelectedCategoryId] = useState<string>(
    state.categories[0]?.id || 'combo'
  );
  const [searchQuery, setSearchQuery] = useState('');
  const [tableNumber, setTableNumber] = useState<number>(
    state.tables[0]?.tableNumber || 1
  );
  const [customerName, setCustomerName] = useState('');
  const [customerPhone, setCustomerPhone] = useState('');
  const [diningType, setDiningType] = useState<DiningType>('dine-in');
  const [cart, setCart] = useState<CartItem[]>([]);
  const [instantPayMethod, setInstantPayMethod] = useState<PaymentMethod | ''>('');
  const [feedback, setFeedback] = useState<string | null>(null);

  const visibleProducts = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const menuItems = state.products.filter((p) => p.categoryId !== 'pizza-upgrade');
    if (q) {
      return menuItems.filter((p) => p.name.toLowerCase().includes(q));
    }
    return menuItems.filter((p) => p.categoryId === selectedCategoryId);
  }, [state.products, selectedCategoryId, searchQuery]);

  const updateCart = (product: Product, delta: number) => {
    setCart((prev) => {
      const idx = prev.findIndex((i) => i.productId === product.id);
      if (idx === -1) {
        if (delta <= 0) return prev;
        return [
          ...prev,
          {
            productId: product.id,
            name: product.name,
            price: product.price,
            quantity: delta,
            dietary: product.dietary,
          },
        ];
      }
      const next = prev[idx].quantity + delta;
      if (next <= 0) return prev.filter((_, i) => i !== idx);
      return prev.map((item, i) => (i === idx ? { ...item, quantity: next } : item));
    });
  };

  const subTotal = cart.reduce((s, it) => s + it.price * it.quantity, 0);
  const takeawayCharge = diningType === 'takeaway' ? CAFE_CONFIG.takeawayFee : 0;
  const total = subTotal + takeawayCharge;

  const handleBookOrder = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!cart.length) {
      setFeedback('Please add at least one dish.');
      return;
    }
    const cleanPhone = customerPhone.replace(/\D/g, '').slice(-10) || '0000000000';
    const { order } = placeOrderInStore({
      tableNumber,
      customerName: customerName.trim() || 'Walk-in Guest',
      customerPhone: cleanPhone,
      diningType,
      items: cart,
      source: 'pos',
    });

    // Print Kitchen KOT to RP3200 plus
    void printKitchenKOT(order);

    // If counter staff also picked instant payment mode, complete & print THERMAL bill right away
    if (instantPayMethod) {
      const { completedOrders } = completeOrdersBilling([order.id], instantPayMethod);
      await printThermalCustomerBill(completedOrders, instantPayMethod, onFallbackPrint);
      setFeedback(`Order ${order.billNo} booked, paid (${instantPayMethod}) & receipt printed!`);
    } else {
      setFeedback(`Order ${order.billNo} booked for Table ${tableNumber} & sent to Kitchen!`);
    }

    onRefreshState();
    setCart([]);
    setCustomerName('');
    setCustomerPhone('');
    setInstantPayMethod('');
    setTimeout(() => setFeedback(null), 4500);
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
      {/* Left: Menu Selector */}
      <div className="lg:col-span-7 space-y-4">
        <div className="glass-panel rounded-3xl p-4 space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="font-display font-bold text-base text-[#1C1B29]">
              Walk-In / Counter Order Menu
            </h3>
            <span className="text-xs text-[#7B7894]">For guests without smartphones</span>
          </div>

          <div className="relative">
            <Search className="h-4 w-4 text-[#7B7894] absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Quick search dishes..."
              className="w-full pl-10 pr-4 py-2.5 rounded-full bg-white border border-[#E9E8F8] text-xs font-medium focus:outline-none focus:border-[#8DB9F0]"
            />
          </div>

          <div className="flex gap-2 overflow-x-auto no-scrollbar pb-1">
            {state.categories.map((cat) => (
              <button
                key={cat.id}
                type="button"
                onClick={() => {
                  setSearchQuery('');
                  setSelectedCategoryId(cat.id);
                }}
                className={`shrink-0 px-3 py-1.5 rounded-full text-xs font-bold cursor-pointer ${
                  selectedCategoryId === cat.id && !searchQuery
                    ? 'bg-[#1C1B29] text-white'
                    : 'bg-white/80 text-[#4D4B63]'
                }`}
              >
                {cat.name}
              </button>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 max-h-[540px] overflow-y-auto pr-1">
          {visibleProducts.map((product) => {
            const productCat = state.categories.find((c) => c.id === product.categoryId);
            const isOutOfStock = !product.available || Boolean(productCat?.outOfStock);
            const qty = cart.find((c) => c.productId === product.id)?.quantity || 0;
            return (
              <div
                key={`${product.categoryId}-${product.id}`}
                className={`glass-panel rounded-2xl p-3 flex items-center justify-between gap-2 ${
                  isOutOfStock ? 'opacity-60' : ''
                }`}
              >
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5">
                    <DietaryIndicator type={product.dietary} />
                    <p className="font-display font-bold text-xs text-[#1C1B29] truncate">
                      {product.name}
                    </p>
                  </div>
                  <p className="font-mono-num font-bold text-xs text-[#4D4B63] mt-0.5">
                    {formatCurrency(product.price)}
                  </p>
                </div>

                {isOutOfStock ? (
                  <span className="px-2.5 py-1 rounded-full bg-rose-100 text-rose-700 text-[10px] font-extrabold shrink-0">
                    Out of Stock
                  </span>
                ) : qty === 0 ? (
                  <button
                    type="button"
                    onClick={() => updateCart(product, 1)}
                    className="px-3 py-1.5 rounded-full bg-[#8DB9F0]/35 hover:bg-[#8DB9F0]/60 text-xs font-bold text-[#1C1B29] cursor-pointer"
                  >
                    + Add
                  </button>
                ) : (
                  <div className="inline-flex items-center gap-1 rounded-full bg-[#1C1B29] text-white px-1.5 py-1">
                    <button
                      type="button"
                      onClick={() => updateCart(product, -1)}
                      className="h-5 w-5 rounded-full bg-white/15 flex items-center justify-center cursor-pointer"
                    >
                      <Minus className="h-3 w-3" />
                    </button>
                    <span className="w-5 text-center font-mono-num text-xs font-bold">{qty}</span>
                    <button
                      type="button"
                      onClick={() => updateCart(product, 1)}
                      className="h-5 w-5 rounded-full bg-[#8DB9F0] text-[#1C1B29] flex items-center justify-center cursor-pointer"
                    >
                      <Plus className="h-3 w-3" />
                    </button>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>

      {/* Right: Customer Details & Order Summary */}
      <form onSubmit={handleBookOrder} className="lg:col-span-5 glass-panel rounded-[28px] p-5 space-y-4 h-fit">
        <h3 className="font-display font-bold text-base text-[#1C1B29]">
          Book Counter Order
        </h3>

        {feedback && (
          <div className="rounded-2xl bg-emerald-50 border border-emerald-200 px-3.5 py-2.5 text-xs font-bold text-emerald-800 flex items-center gap-2">
            <CheckCircle2 className="h-4 w-4 shrink-0" />
            <span>{feedback}</span>
          </div>
        )}

        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="text-[11px] font-bold uppercase text-[#7B7894] block mb-1">
              Table
            </label>
            <select
              value={tableNumber}
              onChange={(e) => setTableNumber(Number(e.target.value))}
              className="w-full px-3 py-2.5 rounded-xl bg-white border border-[#E9E8F8] text-xs font-bold text-[#1C1B29]"
            >
              {state.tables.map((t) => (
                <option key={t.id} value={t.tableNumber}>
                  {t.label} ({t.status})
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="text-[11px] font-bold uppercase text-[#7B7894] block mb-1">
              Dining Mode
            </label>
            <div className="grid grid-cols-2 gap-1.5">
              <button
                type="button"
                onClick={() => setDiningType('dine-in')}
                className={`py-2 rounded-xl text-[11px] font-bold flex items-center justify-center gap-1 cursor-pointer ${
                  diningType === 'dine-in'
                    ? 'bg-[#8DB9F0] text-[#1C1B29]'
                    : 'bg-white text-[#4D4B63]'
                }`}
              >
                <Utensils className="h-3 w-3" /> Dine-In
              </button>
              <button
                type="button"
                onClick={() => setDiningType('takeaway')}
                className={`py-2 rounded-xl text-[11px] font-bold flex items-center justify-center gap-1 cursor-pointer ${
                  diningType === 'takeaway'
                    ? 'bg-[#F5B69E] text-[#1C1B29]'
                    : 'bg-white text-[#4D4B63]'
                }`}
              >
                <ShoppingBag className="h-3 w-3" /> Parcel
              </button>
            </div>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-3">
          <input
            type="text"
            value={customerName}
            onChange={(e) => setCustomerName(e.target.value)}
            placeholder="Customer Name"
            className="px-3.5 py-2.5 rounded-xl bg-white border border-[#E9E8F8] text-xs font-medium"
            required
          />
          <input
            type="tel"
            maxLength={10}
            value={customerPhone}
            onChange={(e) => setCustomerPhone(e.target.value.replace(/\D/g, '').slice(0, 10))}
            placeholder="Phone (10 digits)"
            className="px-3.5 py-2.5 rounded-xl bg-white border border-[#E9E8F8] text-xs font-mono-num"
          />
        </div>

        {/* Cart Items */}
        <div className="rounded-2xl bg-white/80 border border-[#E9E8F8] p-3 max-h-48 overflow-y-auto space-y-2">
          {cart.length === 0 ? (
            <p className="text-xs text-[#7B7894] text-center py-4">
              Select dishes from the menu to add to order
            </p>
          ) : (
            cart.map((it) => (
              <div key={it.productId} className="flex justify-between text-xs font-medium">
                <span>
                  {it.quantity}× {it.name}
                </span>
                <span className="font-mono-num font-bold">
                  {formatCurrency(it.price * it.quantity)}
                </span>
              </div>
            ))
          )}
        </div>

        <div className="space-y-2">
          <div className="flex items-center justify-between">
            <label className="text-[11px] font-bold uppercase tracking-wider text-[#7B7894]">
              Payment Mode (Optional Immediate Billing)
            </label>
            {instantPayMethod && (
              <button
                type="button"
                onClick={() => setInstantPayMethod('')}
                className="text-[11px] font-bold text-[#4E7FD9] hover:underline cursor-pointer"
              >
                Reset to Pending
              </button>
            )}
          </div>

          <div className="grid grid-cols-3 gap-2">
            <button
              type="button"
              onClick={() => setInstantPayMethod('')}
              className={`rounded-2xl p-2.5 border text-left transition-all cursor-pointer ${
                instantPayMethod === ''
                  ? 'bg-[#313B66] text-white border-[#313B66] shadow-sm'
                  : 'bg-white/90 text-[#4D4B63] border-[#E9E8F8] hover:border-[#8DB9F0]'
              }`}
            >
              <span className="inline-flex h-6 w-6 rounded-lg bg-amber-400 text-[#1C1B29] items-center justify-center mb-1">
                <Clock className="h-3.5 w-3.5" />
              </span>
              <p className="text-[11px] font-extrabold leading-tight">Bill Later</p>
              <p className="text-[9px] opacity-75">Keep Pending</p>
            </button>

            {PAYMENT_BRAND_OPTIONS.map((opt) => {
              const selected = instantPayMethod === opt.mode;
              return (
                <button
                  key={opt.mode}
                  type="button"
                  onClick={() => setInstantPayMethod(opt.mode)}
                  className={`rounded-2xl p-2.5 border bg-gradient-to-br text-left transition-all cursor-pointer ${
                    opt.cardClass
                  } ${
                    selected
                      ? 'ring-2 ring-[#313B66] shadow-md scale-[1.02]'
                      : 'opacity-85 hover:opacity-100'
                  }`}
                >
                  <span
                    className={`inline-flex h-6 min-w-[24px] px-1.5 rounded-lg items-center justify-center text-[10px] font-extrabold mb-1 ${opt.badgeClass}`}
                  >
                    {opt.badgeText}
                  </span>
                  <p className="text-[11px] font-extrabold leading-tight">{opt.label}</p>
                  <p className="text-[9px] opacity-75 truncate">{opt.tagline}</p>
                </button>
              );
            })}
          </div>
        </div>

        <div className="pt-2 border-t border-[#E9E8F8] flex items-center justify-between">
          <div>
            <span className="text-xs text-[#7B7894] block">Total Amount</span>
            <span className="font-mono-num font-extrabold text-xl text-[#1C1B29]">
              {formatCurrency(total)}
            </span>
          </div>

          <button
            type="submit"
            className="px-5 py-3 rounded-full bg-gradient-to-r from-[#1C1B29] to-[#34324A] text-white text-xs font-bold inline-flex items-center gap-2 shadow-lg cursor-pointer"
          >
            <Printer className="h-4 w-4" />
            <span>{instantPayMethod ? 'Book & Print Bill' : 'Place Order & KOT'}</span>
          </button>
        </div>
      </form>
    </div>
  );
};
