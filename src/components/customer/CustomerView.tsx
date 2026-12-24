import React, { useMemo, useState } from 'react';
import {
  ArrowRight,
  Award,
  Clock,
  Instagram,
  Layers,
  MapPin,
  Minus,
  Plus,
  QrCode,
  Search,
  ShieldAlert,
  UtensilsCrossed,
  X,
} from 'lucide-react';
import { CAFE_CONFIG } from '../../config/cafeConfig';
import {
  getLoyaltyForPhone,
  logServiceRequestInStore,
  NirvanaState,
  placeOrderInStore,
  syncFromClientSheet,
} from '../../services/dataStore';
import { printKitchenKOT, printKitchenServiceSlip } from '../../services/printService';
import { CartItem, DiningType, LoyaltyProfile, OrderRecord, Product } from '../../types';
import { formatCurrency } from '../../utils/format';
import { NirvanaLogo } from '../common/NirvanaLogo';
import { CheckoutModal } from './CheckoutModal';
import { DeveloperWatermark } from './DeveloperWatermark';
import { DietaryIndicator } from './DietaryIndicator';
import { LoyaltyCard } from './LoyaltyCard';
import { OrderSuccessView } from './OrderSuccessView';
import { PizzaUpgradeModal, PizzaUpgradeOption } from './PizzaUpgradeModal';

interface CustomerViewProps {
  state: NirvanaState;
  tableToken: string | null;
  onSelectDemoToken: (token: string) => void;
}

const PIZZA_CATEGORY_IDS = new Set([
  'pizza',
  'double-topping-pizza',
  'single-topping-pizza',
]);

export const CustomerView: React.FC<CustomerViewProps> = ({
  state,
  tableToken,
  onSelectDemoToken,
}) => {
  const activeTable = useMemo(() => {
    if (!tableToken) return null;
    return state.tables.find((t) => t.qrToken === tableToken) || null;
  }, [state.tables, tableToken]);

  const activeTablePendingOrders = useMemo(() => {
    if (!activeTable) return [];
    return state.orders.filter(
      (o) => o.tableNumber === activeTable.tableNumber && o.status === 'pending'
    );
  }, [state.orders, activeTable]);

  const [selectedCategoryId, setSelectedCategoryId] = useState<string>(
    state.categories[0]?.id || 'combo'
  );
  const [searchQuery, setSearchQuery] = useState('');
  const [cart, setCart] = useState<CartItem[]>([]);
  const [selectedVariants, setSelectedVariants] = useState<Record<string, string>>({});
  const [upgradeModalProduct, setUpgradeModalProduct] = useState<Product | null>(null);
  const [isCheckoutOpen, setIsCheckoutOpen] = useState(false);
  const [placedOrder, setPlacedOrder] = useState<{
    order: OrderRecord;
    loyalty: LoyaltyProfile;
  } | null>(null);
  const [isLoyaltyModalOpen, setIsLoyaltyModalOpen] = useState(false);
  const [loyaltyLookupPhone, setLoyaltyLookupPhone] = useState('');

  if (state.license.status === 'suspended') {
    return (
      <div className="min-h-screen flex flex-col justify-between p-4 max-w-lg mx-auto">
        <div />
        <div className="glass-panel rounded-[32px] p-8 text-center space-y-4">
          <div className="mx-auto h-14 w-14 rounded-2xl bg-amber-100 text-amber-700 flex items-center justify-center">
            <ShieldAlert className="h-7 w-7" />
          </div>
          <div className="flex justify-center">
            <NirvanaLogo size="md" />
          </div>
          <h2 className="font-display font-bold text-xl text-[#1C1B29]">
            Digital Ordering Temporarily Paused
          </h2>
          <p className="text-sm text-[#4D4B63]">
            {state.license.message ||
              'Please place your order directly at the Cafe Nirvana counter. Thank you!'}
          </p>
        </div>
        <div />
        <DeveloperWatermark />
      </div>
    );
  }

  if (!activeTable) {
    const isInvalidToken = Boolean(tableToken);
    return (
      <div className="min-h-screen flex flex-col justify-between p-4 sm:p-6 max-w-xl mx-auto">
        <header className="glass-pill rounded-full px-5 py-3 flex items-center justify-between">
          <NirvanaLogo size="sm" />
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#E9E8F8] text-xs font-bold text-[#4D4B63]">
            <MapPin className="h-3 w-3 text-[#E07A4D]" />
            Dharashiv
          </span>
        </header>

        <main className="my-auto py-8">
          <div className="glass-panel rounded-[32px] p-7 sm:p-9 text-center space-y-5">
            <div className="mx-auto h-20 w-20 rounded-[26px] bg-gradient-to-br from-[#8DB9F0]/35 via-white to-[#F5B69E]/35 flex items-center justify-center border border-white shadow-lg">
              <QrCode className="h-9 w-9 text-[#1C1B29]" />
            </div>
            <div>
              <h1 className="font-display font-extrabold text-2xl sm:text-3xl text-[#1C1B29]">
                {isInvalidToken ? 'Invalid Table QR Code' : 'Welcome to Cafe Nirvana'}
              </h1>
              <p className="text-sm text-[#4D4B63] mt-2 max-w-md mx-auto leading-relaxed">
                {isInvalidToken
                  ? 'This table QR link is not recognized or has been refreshed. Please scan the official QR sticker placed on your table.'
                  : 'Scan the QR code placed on your table to explore our menu and order right from your seat.'}
              </p>
            </div>

            <div className="pt-4 border-t border-[#E9E8F8] space-y-3">
              <p className="text-[11px] font-bold uppercase tracking-wider text-[#7B7894]">
                Preview a Table Session
              </p>
              <div className="flex flex-wrap justify-center gap-2">
                {state.tables.slice(0, 6).map((tbl) => (
                  <button
                    key={tbl.id}
                    type="button"
                    onClick={() => onSelectDemoToken(tbl.qrToken)}
                    className="px-4 py-2 rounded-full bg-white hover:bg-[#8DB9F0]/25 border border-[#E9E8F8] text-xs font-bold text-[#1C1B29] shadow-sm transition-all cursor-pointer"
                  >
                    {tbl.label}
                  </button>
                ))}
              </div>
            </div>
          </div>
        </main>

        <div className="pb-12" />
        <DeveloperWatermark />
      </div>
    );
  }

  const upgradeProducts = useMemo(
    () => state.products.filter((p) => p.categoryId === 'pizza-upgrade' && p.available),
    [state.products]
  );

  const getCartKey = (productId: string, variant?: string) =>
    variant ? `${productId}::${variant}` : productId;

  const getProductCartItems = (productId: string) =>
    cart.filter((c) => c.productId === productId);

  const getProductTotalQty = (productId: string) =>
    getProductCartItems(productId).reduce((sum, item) => sum + item.quantity, 0);

  const getItemQuantity = (product: Product) => {
    const activeVariant = product.variants?.length
      ? selectedVariants[product.id] || product.variants[0]
      : undefined;
    const key = getCartKey(product.id, activeVariant);
    return cart.find((c) => getCartKey(c.productId, c.selectedVariant) === key)?.quantity || 0;
  };

  const updateCartItem = (
    product: Product,
    delta: number,
    overrideVariant?: string,
    overrideUnitPrice?: number
  ) => {
    const activeVariant =
      overrideVariant !== undefined
        ? overrideVariant
        : product.variants?.length
        ? selectedVariants[product.id] || product.variants[0]
        : undefined;
    const targetKey = getCartKey(product.id, activeVariant);
    const unitPrice = overrideUnitPrice ?? product.price;

    setCart((prev) => {
      const idx = prev.findIndex((c) => getCartKey(c.productId, c.selectedVariant) === targetKey);
      if (idx === -1) {
        if (delta <= 0) return prev;
        return [
          ...prev,
          {
            productId: product.id,
            name: product.name,
            price: unitPrice,
            quantity: delta,
            dietary: product.dietary,
            selectedVariant: activeVariant,
          },
        ];
      }
      const nextQty = prev[idx].quantity + delta;
      if (nextQty <= 0) {
        return prev.filter((_, i) => i !== idx);
      }
      return prev.map((item, i) => (i === idx ? { ...item, quantity: nextQty } : item));
    });
  };

  const handleAddClicked = (product: Product) => {
    if (PIZZA_CATEGORY_IDS.has(product.categoryId)) {
      setUpgradeModalProduct(product);
      return;
    }
    updateCartItem(product, 1);
  };

  const handleConfirmPizzaUpgrade = (params: {
    product: Product;
    selectedTopping?: string;
    selectedUpgrades: PizzaUpgradeOption[];
  }) => {
    const upgradeNames = params.selectedUpgrades.map((u) => u.name);
    const descriptorParts: string[] = [];
    if (params.selectedTopping) descriptorParts.push(params.selectedTopping);
    if (upgradeNames.length) descriptorParts.push(...upgradeNames);
    const variantSummary = descriptorParts.length ? descriptorParts.join(' + ') : undefined;
    const unitPrice =
      params.product.price + params.selectedUpgrades.reduce((s, u) => s + u.price, 0);

    updateCartItem(params.product, 1, variantSummary, unitPrice);
    setUpgradeModalProduct(null);
  };

  const adjustLastProductCartItem = (product: Product, delta: number) => {
    const matching = getProductCartItems(product.id);
    if (!matching.length) {
      handleAddClicked(product);
      return;
    }
    const last = matching[matching.length - 1];
    updateCartItem(product, delta, last.selectedVariant, last.price);
  };

  const cartTotalCount = cart.reduce((sum, item) => sum + item.quantity, 0);
  const cartSubTotal = cart.reduce((sum, item) => sum + item.price * item.quantity, 0);

  const activeCategory =
    state.categories.find((c) => c.id === selectedCategoryId) || state.categories[0];

  const visibleProducts = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const menuItems = state.products.filter((p) => p.categoryId !== 'pizza-upgrade');
    if (q) {
      return menuItems.filter((p) => {
        const catName =
          state.categories.find((c) => c.id === p.categoryId)?.name.toLowerCase() || '';
        return p.name.toLowerCase().includes(q) || catName.includes(q);
      });
    }
    return menuItems.filter((p) => p.categoryId === (activeCategory?.id || selectedCategoryId));
  }, [searchQuery, selectedCategoryId, activeCategory, state.products, state.categories]);

  const handleConfirmOrder = async (details: {
    customerName: string;
    customerPhone: string;
    diningType: DiningType;
  }) => {
    // Pull freshest order/billing status before assigning tableSessionId so newly vacated tables never merge with previous guests
    await syncFromClientSheet().catch(() => null);

    const { order, loyaltyAfter } = placeOrderInStore({
      tableNumber: activeTable.tableNumber,
      customerName: details.customerName,
      customerPhone: details.customerPhone,
      diningType: details.diningType,
      items: cart,
      source: 'qr',
    });

    const kotRes = await printKitchenKOT(order);
    if (kotRes.viaBridge) {
      try {
        const ids = new Set<string>(JSON.parse(localStorage.getItem('nirvana_printed_kot_ids') || '[]'));
        ids.add(order.id);
        localStorage.setItem('nirvana_printed_kot_ids', JSON.stringify(Array.from(ids).slice(-300)));
      } catch {}
    }

    setIsCheckoutOpen(false);
    setCart([]);
    setPlacedOrder({ order, loyalty: loyaltyAfter });
  };

  if (placedOrder) {
    return (
      <div className="min-h-screen pt-4">
        <header className="max-w-2xl mx-auto px-4 mb-4">
          <div className="glass-pill rounded-full px-4 py-2.5 flex items-center justify-between">
            <NirvanaLogo size="sm" />
            <span className="px-3.5 py-1.5 rounded-full bg-[#313B66] text-white text-xs font-extrabold">
              {activeTable.label}
            </span>
          </div>
        </header>

        <OrderSuccessView
          order={placedOrder.order}
          loyalty={placedOrder.loyalty}
          onOrderMore={() => setPlacedOrder(null)}
          onRequestWater={async () => {
            logServiceRequestInStore(activeTable.tableNumber, 'water');
            await printKitchenServiceSlip(activeTable.tableNumber, 'water');
          }}
          onCallWaiter={async () => {
            logServiceRequestInStore(activeTable.tableNumber, 'waiter');
            await printKitchenServiceSlip(activeTable.tableNumber, 'waiter');
          }}
        />
        <DeveloperWatermark />
      </div>
    );
  }

  const loyaltyLookupProfile =
    loyaltyLookupPhone.length === 10 ? getLoyaltyForPhone(loyaltyLookupPhone) : null;

  return (
    <div className="min-h-screen pb-32">
      {/* Top Floating Pill Header */}
      <header className="sticky top-2.5 z-30 max-w-4xl mx-auto px-3 sm:px-5">
        <div className="glass-pill rounded-full px-4 sm:px-5 py-2 flex items-center justify-between gap-2">
          <NirvanaLogo size="sm" />

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setIsLoyaltyModalOpen(true)}
              className="inline-flex items-center gap-1.5 px-3 sm:px-3.5 py-1.5 rounded-full bg-[#E9E8F8] hover:bg-[#8DB9F0]/30 text-xs font-bold text-[#262E52] transition-colors cursor-pointer"
            >
              <Award className="h-3.5 w-3.5 text-[#E07A4D] shrink-0" />
              <span className="hidden sm:inline">Loyalty Card</span>
              <span className="sm:hidden">Rewards</span>
            </button>

            <span className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-[#313B66] text-white text-xs font-extrabold shadow-sm">
              <UtensilsCrossed className="h-3.5 w-3.5 text-[#F5B69E] shrink-0" />
              <span>{activeTable.label}</span>
            </span>
          </div>
        </div>
      </header>

      <main className="max-w-4xl mx-auto px-3 sm:px-5 pt-4 space-y-5">
        {/* Hero Card */}
        <section className="relative overflow-hidden rounded-[28px] bg-gradient-to-br from-[#35467A] via-[#5369AC] to-[#E8A590] p-5 sm:p-8 shadow-[0_22px_50px_-14px_rgba(49,59,102,0.38)] border border-white/40 min-h-[210px] sm:min-h-[250px] flex items-center">
          <div className="pointer-events-none absolute -top-20 -left-16 h-60 w-60 rounded-full bg-[#8DB9F0]/30 blur-3xl" />
          <div className="pointer-events-none absolute -bottom-16 right-20 h-52 w-52 rounded-full bg-[#F5B69E]/35 blur-3xl" />

          <div className="relative z-20 max-w-[63%] sm:max-w-[58%] space-y-2 sm:space-y-3">
            <p className="text-[10px] sm:text-xs font-extrabold uppercase tracking-[0.2em] text-[#FCE2D5]">
              WELCOME TO
            </p>
            <h1 className="font-display font-extrabold text-2xl sm:text-4xl lg:text-[42px] leading-[1.06] tracking-tight text-white drop-shadow-sm">
              Cafe Nirvana
            </h1>
            <p className="text-xs sm:text-base font-bold text-[#FDE8DF]">
              Enjoy the Taste in Every Bite
            </p>
            <p className="text-[11px] sm:text-sm text-white/85 font-medium">
              Order right from your seat.
            </p>

            <div className="flex flex-wrap items-center gap-1.5 sm:gap-2 pt-1.5">
              <a
                href={CAFE_CONFIG.googleMapsUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 px-2.5 sm:px-3 py-1 sm:py-1.5 rounded-full bg-white/95 text-[#1C1B29] text-[10px] sm:text-xs font-bold shadow-sm hover:scale-[1.03] transition-transform"
              >
                <MapPin className="h-3 w-3 text-[#E07A4D] shrink-0" />
                <span>Dharashiv</span>
              </a>
              <a
                href={CAFE_CONFIG.instagramUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 px-2.5 sm:px-3 py-1 sm:py-1.5 rounded-full bg-white/95 text-[#1C1B29] text-[10px] sm:text-xs font-bold shadow-sm hover:scale-[1.03] transition-transform"
              >
                <Instagram className="h-3 w-3 text-[#E1306C] shrink-0" />
                <span>@cafenirvana_mh25</span>
              </a>
              <span className="inline-flex items-center gap-1 px-2.5 sm:px-3 py-1 sm:py-1.5 rounded-full bg-[#E9E8F8]/95 text-[#262E52] text-[10px] sm:text-xs font-bold shadow-sm">
                <Clock className="h-3 w-3 text-[#4E7FD9] shrink-0" />
                <span>15 Min Fresh</span>
              </span>
            </div>
          </div>

          <div className="pointer-events-none absolute right-0 top-0 bottom-0 w-[44%] sm:w-[46%]">
            <img
              src="/images/assets/leaf.webp"
              alt=""
              aria-hidden="true"
              className="absolute -top-2 right-12 sm:right-20 h-10 sm:h-14 w-auto object-contain opacity-95 drop-shadow-md"
            />
            <img
              src="/images/assets/pizza-green.webp"
              alt="Fresh Artisan Pizza"
              className="animate-float-slow absolute -right-10 sm:-right-8 top-2 sm:top-3 h-36 sm:h-52 md:h-56 w-auto object-contain drop-shadow-[0_18px_24px_rgba(20,24,48,0.42)]"
            />
            <img
              src="/images/assets/burger.webp"
              alt="Gourmet Burger"
              className="absolute bottom-0 right-14 sm:right-24 h-16 sm:h-24 w-auto object-contain drop-shadow-[0_12px_16px_rgba(20,24,48,0.45)] z-20"
            />
            <img
              src="/images/assets/fries-realistic.png"
              alt="Crispy Fries"
              className="animate-float-reverse absolute bottom-0 right-1 sm:right-3 h-16 sm:h-24 w-auto object-contain drop-shadow-[0_12px_16px_rgba(20,24,48,0.45)] z-20"
            />
          </div>
        </section>

        {/* Active Group / Table Session Banner */}
        {(activeTable.status === 'occupied' || activeTablePendingOrders.length > 0) && (
          <section className="rounded-2xl bg-gradient-to-r from-[#FFF7E6] via-[#FFFDF9] to-[#EBF3FE] border border-[#F5D08A] px-4 py-3 flex items-start gap-3 shadow-xs">
            <div className="h-8 w-8 rounded-xl bg-amber-100 text-amber-800 flex items-center justify-center shrink-0">
              <Layers className="h-4 w-4" />
            </div>
            <div className="text-xs text-[#3C3A52] leading-relaxed">
              <p className="font-display font-bold text-[#1C1B29]">
                {activeTable.label} already has an active order
                {activeTablePendingOrders.length > 0 &&
                  ` (with ${activeTablePendingOrders
                    .map((o) => o.customerName)
                    .filter((v, i, a) => a.indexOf(v) === i)
                    .join(', ')})`}
                .
              </p>
              <p className="text-[11px] text-[#5B5872]">
                Your new order will automatically be added to the same table bill!
              </p>
            </div>
          </section>
        )}

        {/* Search Bar */}
        <section>
          <div className="bg-white/90 backdrop-blur-xl border border-white rounded-full px-4 py-1.5 shadow-[0_8px_24px_-8px_rgba(49,59,102,0.12)] flex items-center gap-3">
            <Search className="h-4 w-4 text-[#7B7894] shrink-0" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search dishes..."
              className="w-full bg-transparent py-2 text-sm font-medium text-[#1C1B29] placeholder:text-[#8E8BA6] focus:outline-none"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                className="p-1.5 rounded-full bg-[#E9E8F8] text-[#4D4B63] hover:text-[#1C1B29] cursor-pointer"
                aria-label="Clear search"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            )}
          </div>
        </section>

        {/* Horizontal Scrollable Category Pills */}
        <section aria-label="Menu Categories">
          <div className="flex items-center gap-2.5 overflow-x-auto no-scrollbar pb-2 pt-0.5">
            {state.categories.map((cat) => {
              const isSelected = cat.id === selectedCategoryId && !searchQuery;
              const catOutOfStock = Boolean(cat.outOfStock);
              return (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => {
                    setSearchQuery('');
                    setSelectedCategoryId(cat.id);
                  }}
                  className={`shrink-0 pl-1.5 pr-4 py-1.5 rounded-full text-xs sm:text-sm font-bold inline-flex items-center gap-2 transition-all cursor-pointer border ${
                    isSelected
                      ? 'bg-[#313B66] text-white border-[#313B66] shadow-[0_10px_22px_-8px_rgba(49,59,102,0.5)]'
                      : 'bg-white/95 text-[#262E52] border-white hover:border-[#8DB9F0] shadow-xs'
                  } ${catOutOfStock ? 'opacity-65' : ''}`}
                >
                  <span
                    className={`h-8 w-8 rounded-full flex items-center justify-center overflow-hidden p-0.5 shrink-0 ${
                      isSelected ? 'bg-white/15' : 'bg-[#F4F3FB]'
                    } ${catOutOfStock ? 'grayscale' : ''}`}
                  >
                    <img
                      src={cat.image}
                      alt={cat.name}
                      className="h-full w-full object-contain"
                    />
                  </span>
                  <span className="whitespace-nowrap">{cat.name}</span>
                  {catOutOfStock && (
                    <span className="text-[10px] font-extrabold px-2 py-0.5 rounded-full bg-rose-500/20 text-rose-300 border border-rose-400/30">
                      Out
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        </section>

        {/* Sleek Reference-Style Category Banner */}
        {!searchQuery && activeCategory && (
          <section className="relative overflow-visible pt-3 pb-2">
            <div
              className={`relative rounded-[22px] bg-gradient-to-r from-[#313B66] via-[#4E7FD9] to-[#DF967E] px-5 sm:px-7 py-5 sm:py-6 flex items-center justify-between shadow-[0_16px_38px_-12px_rgba(49,59,102,0.35)] ${
                activeCategory.outOfStock ? 'opacity-85' : ''
              }`}
            >
              <div className="pr-28 sm:pr-40">
                <p className="text-xs font-bold text-[#FCE2D5]">
                  {visibleProducts.length} dish{visibleProducts.length === 1 ? '' : 'es'}
                </p>
                <h2 className="font-display font-extrabold text-xl sm:text-3xl text-white tracking-tight mt-0.5">
                  {activeCategory.name}
                </h2>
                {activeCategory.outOfStock && (
                  <span className="mt-2 inline-flex items-center px-3 py-1 rounded-full bg-rose-600 text-white text-[11px] font-extrabold shadow-sm">
                    Currently Out of Stock
                  </span>
                )}
              </div>

              <div className="pointer-events-none absolute right-3 sm:right-6 top-1/2 -translate-y-1/2">
                <img
                  src={activeCategory.image}
                  alt={activeCategory.name}
                  className={`animate-float-slow h-28 sm:h-36 w-auto object-contain drop-shadow-[0_16px_22px_rgba(20,24,48,0.38)] ${
                    activeCategory.outOfStock ? 'grayscale opacity-75' : ''
                  }`}
                />
              </div>
            </div>
          </section>
        )}

        {/* Menu Dish List */}
        <section className="space-y-2.5 pt-1">
          {searchQuery && (
            <div className="flex items-center justify-between px-1 pb-1">
              <h3 className="font-display font-bold text-sm text-[#262E52]">
                Search Results ({visibleProducts.length})
              </h3>
            </div>
          )}

          {visibleProducts.length === 0 ? (
            <div className="glass-panel rounded-3xl p-8 text-center text-sm text-[#4D4B63]">
              No dishes matched &ldquo;{searchQuery}&rdquo;. Try searching Pizza, Burger, Pasta, or Milkshake.
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {visibleProducts.map((product) => {
                const productCat = state.categories.find((c) => c.id === product.categoryId);
                const isOutOfStock = !product.available || Boolean(productCat?.outOfStock);
                const isPizza = PIZZA_CATEGORY_IDS.has(product.categoryId);
                const qty = isPizza
                  ? getProductTotalQty(product.id)
                  : getItemQuantity(product);
                const selectedVariant = product.variants?.length
                  ? selectedVariants[product.id] || product.variants[0]
                  : undefined;
                const pizzaCartItems = isPizza ? getProductCartItems(product.id) : [];

                return (
                  <div
                    key={`${product.categoryId}-${product.id}`}
                    className={`card-3d rounded-[20px] px-4 py-3.5 flex items-center justify-between gap-3 border transition-all ${
                      isOutOfStock
                        ? 'bg-slate-100/80 border-slate-200 opacity-65'
                        : qty > 0
                          ? 'bg-white border-[#5D8FE0] shadow-[0_12px_28px_-10px_rgba(78,127,217,0.28)]'
                          : 'bg-white/92 border-white shadow-[0_4px_16px_-6px_rgba(49,59,102,0.08)]'
                    }`}
                  >
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2">
                        <DietaryIndicator type={product.dietary} />
                        <h4 className="font-display font-bold text-sm sm:text-[15px] text-[#1C1B29] truncate">
                          {product.name}
                        </h4>
                      </div>

                      {product.variants && product.variants.length > 0 && (
                        <div className="flex flex-wrap gap-1.5 mt-2">
                          {product.variants.map((variant) => {
                            const active = selectedVariant === variant;
                            return (
                              <button
                                key={variant}
                                type="button"
                                onClick={() =>
                                  setSelectedVariants((prev) => ({
                                    ...prev,
                                    [product.id]: variant,
                                  }))
                                }
                                className={`px-2.5 py-0.5 rounded-full text-[11px] font-bold border transition-colors cursor-pointer ${
                                  active
                                    ? 'bg-[#4E7FD9] text-white border-[#4E7FD9]'
                                    : 'bg-[#E9E8F8]/70 text-[#262E52] border-[#D6D9F0]'
                                }`}
                              >
                                {variant}
                              </button>
                            );
                          })}
                        </div>
                      )}

                      <div className="flex items-center gap-2 mt-1">
                        <span className="font-mono-num font-extrabold text-sm text-[#4E7FD9]">
                          {formatCurrency(product.price)}
                        </span>
                        {isPizza && (
                          <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-[#E9E8F8] text-[#4E7FD9]">
                            Customizable
                          </span>
                        )}
                        {searchQuery && (
                          <span className="text-[11px] text-[#7B7894]">
                            • {state.categories.find((c) => c.id === product.categoryId)?.name}
                          </span>
                        )}
                      </div>

                      {pizzaCartItems.length > 0 && (
                        <div className="mt-1.5 flex flex-wrap gap-1">
                          {pizzaCartItems.map((pi, i) => (
                            <span
                              key={i}
                              className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-[#EBF3FE] text-[#262E52]"
                            >
                              {pi.quantity}× {pi.selectedVariant || 'Classic'} ({formatCurrency(pi.price)})
                            </span>
                          ))}
                        </div>
                      )}
                    </div>

                    <div className="shrink-0">
                      {isOutOfStock ? (
                        <span className="inline-flex items-center px-3.5 py-2 rounded-full bg-rose-100 text-rose-700 border border-rose-200 font-extrabold text-[11px] tracking-wide select-none">
                          Out of Stock
                        </span>
                      ) : qty === 0 ? (
                        <button
                          type="button"
                          onClick={() => handleAddClicked(product)}
                          className="px-5 py-2 rounded-full bg-white hover:bg-[#4E7FD9] text-[#262E52] hover:text-white border-[1.5px] border-[#5D8FE0] font-extrabold text-xs tracking-wide inline-flex items-center gap-1 shadow-[0_4px_12px_-4px_rgba(78,127,217,0.3)] hover:shadow-[0_8px_18px_-4px_rgba(78,127,217,0.5)] transition-all cursor-pointer"
                        >
                          <Plus className="h-3.5 w-3.5 stroke-[2.5]" />
                          <span>ADD</span>
                        </button>
                      ) : (
                        <div className="inline-flex items-center gap-1 rounded-full bg-gradient-to-r from-[#4E7FD9] to-[#6B66C6] text-white p-1 shadow-[0_8px_20px_-6px_rgba(78,127,217,0.6)]">
                          <button
                            type="button"
                            onClick={() =>
                              isPizza
                                ? adjustLastProductCartItem(product, -1)
                                : updateCartItem(product, -1)
                            }
                            className="h-7 w-7 rounded-full bg-white/20 hover:bg-white/30 flex items-center justify-center transition-colors cursor-pointer"
                            aria-label={`Decrease ${product.name}`}
                          >
                            <Minus className="h-3.5 w-3.5 stroke-[2.5]" />
                          </button>
                          <span className="w-7 text-center font-mono-num font-extrabold text-xs sm:text-sm">
                            {qty}
                          </span>
                          <button
                            type="button"
                            onClick={() =>
                              isPizza
                                ? handleAddClicked(product)
                                : updateCartItem(product, 1)
                            }
                            className="h-7 w-7 rounded-full bg-white text-[#313B66] hover:bg-[#FCE2D5] flex items-center justify-center transition-colors cursor-pointer"
                            aria-label={`Increase ${product.name}`}
                          >
                            <Plus className="h-3.5 w-3.5 stroke-[2.5]" />
                          </button>
                        </div>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>

        <div className="pb-8" />
      </main>

      <DeveloperWatermark hasBottomCartBar={cartTotalCount > 0} />

      {/* Airy Frosted-Glass Floating Bottom Checkout Bar */}
      {cartTotalCount > 0 && (
        <div className="fixed bottom-4 left-0 right-0 z-40 px-3 sm:px-5 pointer-events-none">
          <div className="max-w-4xl mx-auto pointer-events-auto">
            <div className="rounded-full bg-white/92 backdrop-blur-2xl border-2 border-white px-4 sm:px-5 py-2.5 shadow-[0_20px_50px_-10px_rgba(49,59,102,0.3)] flex items-center justify-between gap-4">
              <div className="pl-1 flex items-center gap-3">
                <span className="hidden sm:inline-flex px-3 py-1 rounded-full bg-[#E9E8F8] text-[#313B66] text-[11px] font-extrabold uppercase tracking-wider">
                  {cartTotalCount} Item{cartTotalCount === 1 ? '' : 's'} • {activeTable.label}
                </span>
                <div>
                  <p className="sm:hidden text-[10px] uppercase tracking-wider text-[#7B7894] font-bold">
                    {cartTotalCount} Item{cartTotalCount === 1 ? '' : 's'} • {activeTable.label}
                  </p>
                  <p className="font-mono-num font-extrabold text-lg sm:text-xl text-[#1C1B29] leading-tight">
                    {formatCurrency(cartSubTotal)}
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={() => setIsCheckoutOpen(true)}
                className="px-6 py-3 rounded-full bg-gradient-to-r from-[#4A78D0] to-[#6596EB] hover:from-[#3D6AC2] hover:to-[#5382DA] text-white font-extrabold text-xs sm:text-sm inline-flex items-center gap-2 shadow-[0_10px_26px_-6px_rgba(74,120,208,0.55)] hover:shadow-[0_14px_30px_-6px_rgba(74,120,208,0.65)] hover:scale-[1.02] transition-all cursor-pointer"
              >
                <span>Place Order</span>
                <ArrowRight className="h-4 w-4" />
              </button>
            </div>
          </div>
        </div>
      )}

      {/* 5-Option Pizza Upgrade Modal */}
      <PizzaUpgradeModal
        key={upgradeModalProduct?.id || 'closed'}
        product={upgradeModalProduct}
        upgradeProducts={upgradeProducts}
        initialTopping={
          upgradeModalProduct?.variants?.length
            ? selectedVariants[upgradeModalProduct.id] || upgradeModalProduct.variants[0]
            : undefined
        }
        onClose={() => setUpgradeModalProduct(null)}
        onConfirmAdd={handleConfirmPizzaUpgrade}
      />

      <CheckoutModal
        isOpen={isCheckoutOpen}
        tableNumber={activeTable.tableNumber}
        cart={cart}
        onClose={() => setIsCheckoutOpen(false)}
        onConfirmOrder={handleConfirmOrder}
      />

      {isLoyaltyModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#1C1B29]/50 backdrop-blur-sm p-4">
          <div className="w-full max-w-md rounded-[30px] bg-[#F6F5FC] border border-white p-6 shadow-2xl space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="font-display font-bold text-lg text-[#1C1B29]">
                Check Your Loyalty Card
              </h3>
              <button
                type="button"
                onClick={() => setIsLoyaltyModalOpen(false)}
                className="p-1.5 rounded-full bg-[#E9E8F8] text-[#4D4B63] cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <input
              type="tel"
              inputMode="numeric"
              maxLength={10}
              value={loyaltyLookupPhone}
              onChange={(e) =>
                setLoyaltyLookupPhone(e.target.value.replace(/\D/g, '').slice(0, 10))
              }
              placeholder="Enter 10-digit mobile number"
              className="w-full px-4 py-3 rounded-2xl bg-white border border-[#E9E8F8] text-sm font-mono-num focus:outline-none focus:border-[#8DB9F0]"
            />

            <LoyaltyCard
              customerName={loyaltyLookupProfile?.customerName}
              phone={loyaltyLookupPhone.length === 10 ? loyaltyLookupPhone : undefined}
              stamps={loyaltyLookupProfile?.stamps || 0}
            />
          </div>
        </div>
      )}
    </div>
  );
};
