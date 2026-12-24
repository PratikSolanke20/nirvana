import React, { useMemo, useState } from 'react';
import { Calendar, CheckCircle2, Gift, Minus, Printer, Trash2, X } from 'lucide-react';
import {
  completeOrdersBilling,
  deleteOrderFromStore,
  NirvanaState,
  updateOrRemoveOrderItemInStore,
} from '../../services/dataStore';
import { printThermalCustomerBill, ReceiptPayload } from '../../services/printService';
import { OrderRecord, PaymentMethod } from '../../types';
import { formatCurrency, formatTime12h, getLocalDateKey } from '../../utils/format';
import { PAYMENT_BRAND_OPTIONS } from './PaymentModeBadges';

interface BillingTabProps {
  state: NirvanaState;
  onRefreshState: () => void;
  onFallbackPrint: (receipt: ReceiptPayload) => void;
}

export const BillingTab: React.FC<BillingTabProps> = ({
  state,
  onRefreshState,
  onFallbackPrint,
}) => {
  const [selectedDate, setSelectedDate] = useState(getLocalDateKey());
  const [activeOrdersForPayment, setActiveOrdersForPayment] = useState<OrderRecord[] | null>(null);
  const [confirmDeleteOrder, setConfirmDeleteOrder] = useState<OrderRecord | null>(null);
  const [confirmItemAction, setConfirmItemAction] = useState<{
    order: OrderRecord;
    itemIndex: number;
    mode: 'decrement' | 'remove';
  } | null>(null);
  const [toastInfo, setToastInfo] = useState<{
    message: string;
    ok: boolean;
    receipt?: ReceiptPayload;
  } | null>(null);

  const dayOrders = useMemo(
    () => state.orders.filter((o) => o.dateKey === selectedDate),
    [state.orders, selectedDate]
  );

  // Never combine completed (paid) orders from previous guests with new pending guests at the same table
  const groupedBillingSessions = useMemo(() => {
    const map = new Map<string, OrderRecord[]>();
    dayOrders.forEach((order) => {
      const key =
        order.status === 'completed'
          ? `paid-${order.completedAt || order.tableSessionId || order.id}`
          : `active-${order.tableSessionId || order.id}`;
      const list = map.get(key) || [];
      list.push(order);
      map.set(key, list);
    });
    return Array.from(map.values()).map((group) =>
      [...group].sort((a, b) => a.createdAt.localeCompare(b.createdAt))
    );
  }, [dayOrders]);

  const handleSelectPaymentAndPrint = async (mode: PaymentMethod) => {
    if (!activeOrdersForPayment?.length) return;
    const orderIds = activeOrdersForPayment.map((o) => o.id);
    const { completedOrders } = completeOrdersBilling(orderIds, mode);
    onRefreshState();
    setActiveOrdersForPayment(null);

    const printRes = await printThermalCustomerBill(completedOrders, mode, onFallbackPrint);
    setToastInfo({
      message: `Bill completed via ${mode}: ${printRes.message}`,
      ok: printRes.success,
      receipt: !printRes.success ? printRes.receipt : undefined,
    });
    setTimeout(() => setToastInfo(null), 9000);
  };

  return (
    <div className="space-y-5">
      {/* Header + Calendar Filter */}
      <div className="glass-panel rounded-3xl p-4 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h3 className="font-display font-bold text-lg text-[#1C1B29]">
            Customer Billing &amp; Thermal Receipts
          </h3>
          <p className="text-xs text-[#7B7894]">
            Same-table group orders are automatically combined • Click Print Bill → pick Payment Mode → Table turns Green
          </p>
        </div>

        <div className="flex items-center gap-2">
          <Calendar className="h-4 w-4 text-[#5B95E0]" />
          <input
            type="date"
            value={selectedDate}
            onChange={(e) => setSelectedDate(e.target.value)}
            className="px-3.5 py-2 rounded-full bg-white border border-[#E9E8F8] text-xs font-bold text-[#1C1B29]"
          />
        </div>
      </div>

      {toastInfo && (
        <div
          className={`rounded-2xl px-4 py-3 text-xs font-bold flex flex-wrap items-center justify-between gap-2 border ${
            toastInfo.ok
              ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
              : 'bg-amber-50 border-amber-200 text-amber-900'
          }`}
        >
          <div className="flex items-center gap-2">
            <CheckCircle2 className="h-4 w-4 shrink-0" />
            <span>{toastInfo.message}</span>
          </div>
          {toastInfo.receipt && (
            <button
              type="button"
              onClick={() => onFallbackPrint(toastInfo.receipt!)}
              className="px-3 py-1 rounded-full bg-[#1C1B29] text-white text-[11px] font-bold cursor-pointer"
            >
              Manual Browser Print
            </button>
          )}
        </div>
      )}

      {/* Horizontal Billing Rows (Grouped by Table Session) */}
      {groupedBillingSessions.length === 0 ? (
        <div className="glass-panel rounded-3xl p-10 text-center text-sm text-[#7B7894]">
          No billing records found for {selectedDate}.
        </div>
      ) : (
        <div className="space-y-3">
          {groupedBillingSessions.map((group, idx) => {
            const primary = group[0];
            const totalBaseCost = group.reduce((s, o) => s + o.subTotal, 0);
            const totalGrandBill = group.reduce((s, o) => s + o.grandTotal, 0);
            const allCompleted = group.every((o) => o.status === 'completed');
            const paymentMethod = group.find((o) => o.paymentMethod)?.paymentMethod;
            const sessionKey = `${allCompleted ? 'paid' : 'active'}-${primary.tableSessionId || primary.id}`;

            return (
              <div
                key={sessionKey}
                className="glass-panel rounded-3xl p-4 grid grid-cols-1 lg:grid-cols-12 items-center gap-4"
              >
                {/* Sr No + Table */}
                <div className="lg:col-span-2 flex items-center gap-3">
                  <span className="h-8 w-8 rounded-full bg-[#E9E8F8] text-xs font-mono-num font-bold text-[#313B66] flex items-center justify-center shrink-0">
                    #{idx + 1}
                  </span>
                  <div>
                    <p className="font-display font-extrabold text-sm text-[#1C1B29]">
                      Table {String(primary.tableNumber).padStart(2, '0')}
                    </p>
                    <p className="text-[11px] text-[#7B7894]">
                      {primary.billNo} • {primary.diningType === 'dine-in' ? 'Dine-in' : 'Takeaway'}
                    </p>
                    {group.length > 1 && (
                      <span className="inline-block mt-0.5 px-2 py-0.5 rounded-full bg-[#EBF3FE] text-[#4E7FD9] text-[10px] font-bold">
                        {group.length} Orders Combined
                      </span>
                    )}
                  </div>
                </div>

                {/* Stacked Customers (Customer 1 at top, Customer 2+ directly below inside same horizontal card) */}
                <div className="lg:col-span-5 space-y-2.5">
                  {group.map((memberOrder, mIdx) => (
                    <div
                      key={memberOrder.id}
                      className={`rounded-2xl bg-white/75 border border-white px-3 py-2 ${
                        mIdx > 0 ? 'shadow-xs' : ''
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2 flex-wrap mb-1">
                        <div className="flex items-center gap-2">
                          <span className="text-[10px] font-extrabold uppercase px-2 py-0.5 rounded-full bg-[#E9E8F8] text-[#313B66]">
                            Order {mIdx + 1}
                          </span>
                          <span className="font-display font-bold text-xs text-[#1C1B29]">
                            {memberOrder.customerName}
                          </span>
                          <span className="text-[11px] font-mono-num text-[#7B7894]">
                            ({memberOrder.customerPhone})
                          </span>
                        </div>
                        <div className="flex items-center gap-2">
                          <span className="text-[10px] text-[#7B7894]">
                            {formatTime12h(memberOrder.createdAt)}
                          </span>
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteOrder(memberOrder)}
                            className="p-1.5 rounded-full bg-rose-50 hover:bg-rose-100 text-rose-600 cursor-pointer transition-colors"
                            title="Delete mistakenly placed order"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </div>

                      <div className="space-y-1.5 pt-1">
                        {memberOrder.items.map((it, i) => (
                          <div
                            key={i}
                            className="flex items-center justify-between gap-2 rounded-xl bg-[#F6F5FC]/90 border border-[#E9E8F8] px-2.5 py-1.5 text-xs text-[#1C1B29]"
                          >
                            <span className="truncate font-medium">
                              <strong className="font-mono-num text-[#4E7FD9] mr-1">
                                {it.quantity}×
                              </strong>
                              {it.name}
                              {it.selectedVariant ? (
                                <span className="text-[#7B7894]"> ({it.selectedVariant})</span>
                              ) : null}
                            </span>

                            <div className="flex items-center gap-1.5 shrink-0">
                              <span className="font-mono-num font-bold text-[#1C1B29] mr-1">
                                {formatCurrency(it.price * it.quantity)}
                              </span>
                              {it.quantity > 1 && (
                                <button
                                  type="button"
                                  onClick={() =>
                                    setConfirmItemAction({
                                      order: memberOrder,
                                      itemIndex: i,
                                      mode: 'decrement',
                                    })
                                  }
                                  className="h-6 w-6 rounded-full bg-white border border-[#E9E8F8] hover:bg-[#E9E8F8] text-[#4D4B63] flex items-center justify-center cursor-pointer transition-colors"
                                  title={`Reduce quantity of ${it.name} by 1`}
                                >
                                  <Minus className="h-3 w-3" />
                                </button>
                              )}
                              <button
                                type="button"
                                onClick={() =>
                                  setConfirmItemAction({
                                    order: memberOrder,
                                    itemIndex: i,
                                    mode: 'remove',
                                  })
                                }
                                className="h-6 w-6 rounded-full bg-rose-50 hover:bg-rose-100 border border-rose-200/80 text-rose-600 flex items-center justify-center cursor-pointer transition-colors"
                                title={`Remove ${it.name} from order`}
                              >
                                <Trash2 className="h-3 w-3" />
                              </button>
                            </div>
                          </div>
                        ))}
                        {memberOrder.takeawayCharge > 0 && (
                          <div className="flex justify-between text-[11px] text-amber-700">
                            <span>Takeaway Fee</span>
                            <span className="font-mono-num">
                              {formatCurrency(memberOrder.takeawayCharge)}
                            </span>
                          </div>
                        )}
                        {memberOrder.isFreeLoyaltyOrder && (
                          <p className="inline-flex items-center gap-1 mt-1 px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 text-[10px] font-extrabold">
                            <Gift className="h-3 w-3" />
                            <span>10th Order Gift: Free Thick Cold Coffee (₹49)</span>
                          </p>
                        )}
                      </div>
                    </div>
                  ))}
                </div>

                {/* Combined Actual Cost & Net Total Bill */}
                <div className="lg:col-span-2 lg:text-right">
                  <p className="text-[11px] text-[#7B7894]">
                    Actual Cost: <span className="font-mono-num">{formatCurrency(totalBaseCost)}</span>
                  </p>
                  <p className="font-mono-num font-extrabold text-lg text-[#1C1B29]">
                    {formatCurrency(totalGrandBill)}
                  </p>
                </div>

                {/* Payment Method Column (Right before Print Bill) */}
                <div className="lg:col-span-1 flex lg:justify-center">
                  {paymentMethod ? (
                    <span className="px-3 py-1 rounded-full bg-emerald-100 text-emerald-800 text-xs font-bold whitespace-nowrap">
                      {paymentMethod}
                    </span>
                  ) : (
                    <span className="px-3 py-1 rounded-full bg-amber-100 text-amber-800 text-xs font-bold whitespace-nowrap">
                      Unpaid
                    </span>
                  )}
                </div>

                {/* Print Bill CTA */}
                <div className="lg:col-span-2 flex lg:justify-end">
                  <button
                    type="button"
                    onClick={() => setActiveOrdersForPayment(group)}
                    className={`w-full lg:w-auto px-4 py-2.5 rounded-full text-xs font-bold inline-flex items-center justify-center gap-2 shadow-sm transition-all cursor-pointer ${
                      allCompleted
                        ? 'bg-white border border-[#E9E8F8] text-[#1C1B29] hover:bg-[#E9E8F8]'
                        : 'bg-gradient-to-r from-[#4E7FD9] to-[#6B66C6] text-white hover:shadow-md'
                    }`}
                  >
                    <Printer className="h-4 w-4" />
                    <span>{allCompleted ? 'Reprint Bill' : 'Print Bill'}</span>
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Payment Mode Selection Modal */}
      {activeOrdersForPayment && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#1C1B29]/50 backdrop-blur-sm p-4">
          <div className="w-full max-w-md rounded-[32px] bg-[#F6F5FC] border border-white p-6 shadow-2xl space-y-5">
            <div className="flex items-start justify-between">
              <div>
                <p className="text-[11px] font-bold uppercase tracking-wider text-[#7B7894]">
                  Table {String(activeOrdersForPayment[0].tableNumber).padStart(2, '0')} •{' '}
                  {activeOrdersForPayment[0].billNo} ({activeOrdersForPayment.length} Order
                  {activeOrdersForPayment.length === 1 ? '' : 's'})
                </p>
                <h4 className="font-display font-extrabold text-xl text-[#1C1B29]">
                  Select Payment Mode &amp; Print
                </h4>
                <p className="font-mono-num font-bold text-lg text-[#4E7FD9] mt-1">
                  Net Total:{' '}
                  {formatCurrency(
                    activeOrdersForPayment.reduce((sum, o) => sum + o.grandTotal, 0)
                  )}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setActiveOrdersForPayment(null)}
                className="p-2 rounded-full bg-[#E9E8F8] text-[#4D4B63] cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="grid grid-cols-2 gap-3">
              {PAYMENT_BRAND_OPTIONS.map((opt) => (
                <button
                  key={opt.mode}
                  type="button"
                  onClick={() => handleSelectPaymentAndPrint(opt.mode)}
                  className={`p-3.5 rounded-2xl border bg-gradient-to-br ${opt.cardClass} flex items-center gap-3 shadow-sm hover:shadow-md hover:scale-[1.02] transition-all cursor-pointer ${
                    opt.mode === 'Uber Eats' ? 'col-span-2 justify-center' : ''
                  }`}
                >
                  <span
                    className={`h-9 min-w-[36px] px-2 rounded-xl flex items-center justify-center text-xs font-extrabold shadow-xs ${opt.badgeClass}`}
                  >
                    {opt.badgeText}
                  </span>
                  <div className="text-left">
                    <p className="font-display font-extrabold text-sm leading-tight">{opt.label}</p>
                    <p className="text-[11px] opacity-75">{opt.tagline}</p>
                  </div>
                </button>
              ))}
            </div>

            <p className="text-[11px] text-center text-[#7B7894]">
              Selecting a payment mode immediately prints the receipt to USB THERMAL printer and frees the table.
            </p>
          </div>
        </div>
      )}

      {/* Confirm Remove / Decrement Individual Product Modal */}
      {confirmItemAction && (() => {
        const targetItem = confirmItemAction.order.items[confirmItemAction.itemIndex];
        if (!targetItem) return null;
        const willDeleteWholeOrder =
          confirmItemAction.order.items.length === 1 &&
          (confirmItemAction.mode === 'remove' || targetItem.quantity <= 1);
        const deduction =
          confirmItemAction.mode === 'decrement'
            ? targetItem.price
            : targetItem.price * targetItem.quantity;
        const projectedTotal = Math.max(0, confirmItemAction.order.grandTotal - deduction);

        return (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#1C1B29]/55 backdrop-blur-sm p-4">
            <div className="w-full max-w-sm rounded-[28px] bg-[#F6F5FC] border border-white p-6 shadow-2xl space-y-4">
              <div className="flex items-center gap-3">
                <div className="h-11 w-11 rounded-2xl bg-rose-100 text-rose-600 flex items-center justify-center shrink-0">
                  <Trash2 className="h-5 w-5" />
                </div>
                <div>
                  <h4 className="font-display font-extrabold text-base text-[#1C1B29]">
                    {confirmItemAction.mode === 'decrement'
                      ? `Reduce "${targetItem.name}" by 1?`
                      : `Remove "${targetItem.name}"?`}
                  </h4>
                  <p className="text-xs text-[#7B7894]">
                    {confirmItemAction.order.customerName} • Table{' '}
                    {String(confirmItemAction.order.tableNumber).padStart(2, '0')}
                  </p>
                </div>
              </div>

              <div className="rounded-2xl bg-white border border-[#E9E8F8] p-3.5 text-xs space-y-1">
                <p className="text-[#4D4B63]">
                  Item:{' '}
                  <strong className="text-[#1C1B29]">
                    {confirmItemAction.mode === 'decrement' ? '1' : targetItem.quantity}×{' '}
                    {targetItem.name}
                  </strong>{' '}
                  ({formatCurrency(deduction)})
                </p>
                <p className="text-[#4D4B63]">
                  {willDeleteWholeOrder
                    ? 'This is the last dish in this order, so removing it will clear the order and free the table if empty.'
                    : `Updated Order Bill: ${formatCurrency(projectedTotal)}`}
                </p>
              </div>

              <div className="grid grid-cols-2 gap-2.5">
                <button
                  type="button"
                  onClick={() => setConfirmItemAction(null)}
                  className="py-2.5 px-4 rounded-full bg-white border border-[#E9E8F8] text-xs font-bold text-[#4D4B63] cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={() => {
                    updateOrRemoveOrderItemInStore(
                      confirmItemAction.order.id,
                      confirmItemAction.itemIndex,
                      confirmItemAction.mode
                    );
                    setConfirmItemAction(null);
                    onRefreshState();
                  }}
                  className="py-2.5 px-4 rounded-full bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold shadow-md cursor-pointer"
                >
                  Confirm
                </button>
              </div>
            </div>
          </div>
        );
      })()}

      {/* Confirm Delete Order Modal */}
      {confirmDeleteOrder && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#1C1B29]/55 backdrop-blur-sm p-4">
          <div className="w-full max-w-sm rounded-[28px] bg-[#F6F5FC] border border-white p-6 shadow-2xl space-y-4">
            <div className="flex items-center gap-3">
              <div className="h-11 w-11 rounded-2xl bg-rose-100 text-rose-600 flex items-center justify-center shrink-0">
                <Trash2 className="h-5 w-5" />
              </div>
              <div>
                <h4 className="font-display font-extrabold text-base text-[#1C1B29]">
                  Delete Order for {confirmDeleteOrder.customerName}?
                </h4>
                <p className="text-xs text-[#7B7894]">
                  Table {String(confirmDeleteOrder.tableNumber).padStart(2, '0')} •{' '}
                  {formatCurrency(confirmDeleteOrder.grandTotal)} •{' '}
                  {confirmDeleteOrder.items.map((it) => `${it.quantity}× ${it.name}`).join(', ')}
                </p>
              </div>
            </div>
            <p className="text-xs text-[#4D4B63]">
              Deleting removes this mistaken order from Billing, Admin Dashboard, and frees the table if no other active orders remain.
            </p>
            <div className="grid grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={() => setConfirmDeleteOrder(null)}
                className="py-2.5 px-4 rounded-full bg-white border border-[#E9E8F8] text-xs font-bold text-[#4D4B63] cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => {
                  deleteOrderFromStore(confirmDeleteOrder.id);
                  setConfirmDeleteOrder(null);
                  onRefreshState();
                }}
                className="py-2.5 px-4 rounded-full bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold shadow-md cursor-pointer"
              >
                Yes, Delete Order
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
