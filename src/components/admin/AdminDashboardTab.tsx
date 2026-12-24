import React, { useEffect, useMemo, useState } from 'react';
import {
  BellRing,
  CheckCircle2,
  Clock,
  Droplets,
  Gift,
  IndianRupee,
  Minus,
  Trash2,
  TrendingDown,
  TrendingUp,
  Users,
} from 'lucide-react';
import { CAFE_CONFIG } from '../../config/cafeConfig';
import {
  acknowledgeServiceRequest,
  deleteOrderFromStore,
  NirvanaState,
  updateOrRemoveOrderItemInStore,
} from '../../services/dataStore';
import { OrderRecord, PaymentMethod } from '../../types';
import { formatCurrency, formatTime12h, getLocalDateKey } from '../../utils/format';
import {
  createDefaultPeriodFilter,
  matchesPeriodFilter,
  PeriodFilterBar,
  PeriodFilterValue,
} from './PeriodFilterBar';

interface AdminDashboardTabProps {
  state: NirvanaState;
  onRefreshState: () => void;
}

type FilterMode = 'today' | 'day' | 'month' | 'year';

const PAYMENT_COLORS: Record<PaymentMethod, string> = {
  UPI: '#5B95E0',
  Cash: '#34C759',
  Zomato: '#EF4444',
  Swiggy: '#F97316',
  'Uber Eats': '#10B981',
};

export const AdminDashboardTab: React.FC<AdminDashboardTabProps> = ({
  state,
  onRefreshState,
}) => {
  const todayKey = getLocalDateKey();
  const [periodFilter, setPeriodFilter] = useState<PeriodFilterValue>(() =>
    createDefaultPeriodFilter()
  );
  const [nowMs, setNowMs] = useState<number>(() => Date.now());
  const [confirmDeleteOrder, setConfirmDeleteOrder] = useState<OrderRecord | null>(null);
  const [confirmItemAction, setConfirmItemAction] = useState<{
    order: OrderRecord;
    itemIndex: number;
    mode: 'decrement' | 'remove';
  } | null>(null);

  useEffect(() => {
    const timer = window.setInterval(() => {
      setNowMs(Date.now());
    }, 1000);
    return () => window.clearInterval(timer);
  }, []);

  const filteredOrders = useMemo(
    () => state.orders.filter((o) => matchesPeriodFilter(o.dateKey, periodFilter)),
    [state.orders, periodFilter]
  );

  // Never combine completed (paid) customer bills with new pending customers on the same table
  const groupedCustomerSessions = useMemo(() => {
    const map = new Map<string, typeof filteredOrders>();
    filteredOrders.forEach((order) => {
      const key =
        order.status === 'completed'
          ? `paid-${order.completedAt || order.tableSessionId || order.id}`
          : `active-${order.tableSessionId || order.id}`;
      const list = map.get(key) || [];
      list.push(order);
      map.set(key, list);
    });
    // Sort chronological oldest-first inside each group so Order 1 (first student) is at top, Order 2+ below
    return Array.from(map.values()).map((group) =>
      [...group].sort((a, b) => a.createdAt.localeCompare(b.createdAt))
    );
  }, [filteredOrders]);

  const filteredExpenses = useMemo(
    () => state.expenses.filter((e) => matchesPeriodFilter(e.dateKey, periodFilter)),
    [state.expenses, periodFilter]
  );

  const completedOrders = filteredOrders.filter((o) => o.status === 'completed');
  const netSale = completedOrders.reduce((sum, o) => sum + o.grandTotal, 0);
  const netExpense = filteredExpenses.reduce((sum, e) => sum + e.amount, 0);
  const netProfit = netSale - netExpense;

  const paymentBreakdown = useMemo(() => {
    const modes: PaymentMethod[] = ['UPI', 'Cash', 'Zomato', 'Swiggy', 'Uber Eats'];
    const totals: Record<PaymentMethod, number> = {
      UPI: 0,
      Cash: 0,
      Zomato: 0,
      Swiggy: 0,
      'Uber Eats': 0,
    };
    completedOrders.forEach((o) => {
      if (o.paymentMethod && totals[o.paymentMethod] !== undefined) {
        totals[o.paymentMethod] += o.grandTotal;
      }
    });
    const sum = Object.values(totals).reduce((a, b) => a + b, 0);
    return { modes, totals, sum };
  }, [completedOrders]);

  // Build SVG Pie Chart slices
  const pieSlices = useMemo(() => {
    const { modes, totals, sum } = paymentBreakdown;
    if (sum <= 0) return [];
    let cumulative = 0;
    return modes
      .map((mode) => {
        const val = totals[mode];
        if (val <= 0) return null;
        const pct = val / sum;
        const startAngle = cumulative * 2 * Math.PI;
        cumulative += pct;
        const endAngle = cumulative * 2 * Math.PI;
        return { mode, val, pct, startAngle, endAngle, color: PAYMENT_COLORS[mode] };
      })
      .filter(Boolean) as Array<{
      mode: PaymentMethod;
      val: number;
      pct: number;
      startAngle: number;
      endAngle: number;
      color: string;
    }>;
  }, [paymentBreakdown]);

  // Show ONLY today's unacknowledged Water / Call Waiter requests
  const unacknowledgedRequests = state.serviceRequests.filter((r) => {
    if (r.acknowledged) return false;
    return getLocalDateKey(new Date(r.createdAt)) === todayKey;
  });

  return (
    <div className="space-y-6">
      {/* Live Water / Call Waiter Alerts */}
      {unacknowledgedRequests.length > 0 && (
        <div className="rounded-3xl bg-gradient-to-r from-[#F5B69E]/45 to-[#8DB9F0]/35 border border-white p-4 flex flex-col gap-2 shadow-md">
          <p className="text-xs font-extrabold uppercase tracking-wider text-[#1C1B29]">
            Live Table Service Requests
          </p>
          <div className="flex flex-wrap gap-2">
            {unacknowledgedRequests.map((req) => (
              <div
                key={req.id}
                className="inline-flex items-center gap-2.5 bg-white/90 rounded-full px-3.5 py-1.5 shadow-sm text-xs font-bold text-[#1C1B29]"
              >
                {req.type === 'water' ? (
                  <Droplets className="h-3.5 w-3.5 text-[#3A8DDE]" />
                ) : (
                  <BellRing className="h-3.5 w-3.5 text-[#E68A5C]" />
                )}
                <span>
                  Table {String(req.tableNumber).padStart(2, '0')} —{' '}
                  {req.type === 'water' ? 'Needs Water' : 'Called Waiter'}
                </span>
                <span className="text-[#7B7894] font-normal">{formatTime12h(req.createdAt)}</span>
                <button
                  type="button"
                  onClick={() => {
                    acknowledgeServiceRequest(req.id);
                    onRefreshState();
                  }}
                  className="px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 hover:bg-emerald-200 cursor-pointer"
                >
                  Done
                </button>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* 5-Mode Period Filter Bar (Matches Reports) */}
      <div className="glass-panel rounded-3xl p-4 flex flex-wrap items-center justify-between gap-3">
        <span className="font-display font-bold text-sm text-[#1C1B29]">
          Analytics Filter:
        </span>
        <PeriodFilterBar value={periodFilter} onChange={setPeriodFilter} />
      </div>

      {/* Top Row: 4 Rounded Square Flash Cards (Net Sale, Net Expense, Net Profit, Payment Methods Pie Chart) */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        {/* Card 1: Net Sale */}
        <div className="glass-panel rounded-[28px] p-5 flex flex-col justify-between min-h-[190px] bg-gradient-to-br from-[#8DB9F0]/25 to-white/90">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold uppercase tracking-wider text-[#4D4B63]">
              Net Sale
            </span>
            <div className="h-9 w-9 rounded-2xl bg-[#8DB9F0]/35 flex items-center justify-center text-[#1C1B29]">
              <IndianRupee className="h-4 w-4" />
            </div>
          </div>
          <div>
            <p className="font-mono-num font-extrabold text-3xl text-[#1C1B29]">
              {formatCurrency(netSale)}
            </p>
            <p className="text-xs text-[#4D4B63] mt-1.5 flex items-center gap-1.5 font-semibold">
              <Users className="h-3.5 w-3.5 text-[#5B95E0]" />
              <span>
                {completedOrders.length} Paid Customer{completedOrders.length === 1 ? '' : 's'}
              </span>
            </p>
          </div>
          <div className="text-[11px] text-[#7B7894]">
            Pending bills: {filteredOrders.filter((o) => o.status === 'pending').length}
          </div>
        </div>

        {/* Card 2: Net Expense */}
        <div className="glass-panel rounded-[28px] p-5 flex flex-col justify-between min-h-[190px] bg-gradient-to-br from-[#F5B69E]/25 to-white/90">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold uppercase tracking-wider text-[#4D4B63]">
              Net Expense
            </span>
            <div className="h-9 w-9 rounded-2xl bg-[#F5B69E]/40 flex items-center justify-center text-[#1C1B29]">
              <TrendingDown className="h-4 w-4" />
            </div>
          </div>
          <div>
            <p className="font-mono-num font-extrabold text-3xl text-[#1C1B29]">
              {formatCurrency(netExpense)}
            </p>
            <p className="text-xs text-[#4D4B63] mt-1.5 font-semibold">
              {filteredExpenses.length} Expense Entr{filteredExpenses.length === 1 ? 'y' : 'ies'}
            </p>
          </div>
          <div className="text-[11px] text-[#7B7894]">Synced from Expenses module</div>
        </div>

        {/* Card 3: Net Profit */}
        <div className="glass-panel rounded-[28px] p-5 flex flex-col justify-between min-h-[190px] bg-gradient-to-br from-[#E9E8F8]/90 to-white/90">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold uppercase tracking-wider text-[#4D4B63]">
              Net Profit
            </span>
            <div
              className={`h-9 w-9 rounded-2xl flex items-center justify-center ${
                netProfit >= 0 ? 'bg-emerald-100 text-emerald-700' : 'bg-rose-100 text-rose-700'
              }`}
            >
              <TrendingUp className="h-4 w-4" />
            </div>
          </div>
          <div>
            <p
              className={`font-mono-num font-extrabold text-3xl ${
                netProfit >= 0 ? 'text-emerald-700' : 'text-rose-600'
              }`}
            >
              {formatCurrency(netProfit)}
            </p>
            <p className="text-xs text-[#4D4B63] mt-1.5 font-semibold">
              Net Sale minus Net Expense
            </p>
          </div>
          <div className="text-[11px] text-[#7B7894]">Real-time margin tracking</div>
        </div>

        {/* Card 4: Payment Methods Circular Pie Chart */}
        <div className="glass-panel rounded-[28px] p-5 flex flex-col justify-between min-h-[190px]">
          <div className="flex items-center justify-between mb-2">
            <span className="text-xs font-bold uppercase tracking-wider text-[#4D4B63]">
              Payment Methods
            </span>
            <span className="text-[11px] font-bold text-[#7B7894]">Pie Chart</span>
          </div>

          <div className="flex items-center gap-3">
            <svg viewBox="0 0 100 100" className="h-24 w-24 shrink-0">
              {pieSlices.length === 0 ? (
                <circle cx="50" cy="50" r="40" fill="#E9E8F8" />
              ) : pieSlices.length === 1 ? (
                <circle cx="50" cy="50" r="40" fill={pieSlices[0].color} />
              ) : (
                pieSlices.map((slice) => {
                  const r = 40;
                  const x1 = 50 + r * Math.sin(slice.startAngle);
                  const y1 = 50 - r * Math.cos(slice.startAngle);
                  const x2 = 50 + r * Math.sin(slice.endAngle);
                  const y2 = 50 - r * Math.cos(slice.endAngle);
                  const largeArc = slice.pct > 0.5 ? 1 : 0;
                  return (
                    <path
                      key={slice.mode}
                      d={`M50,50 L${x1},${y1} A${r},${r} 0 ${largeArc},1 ${x2},${y2} Z`}
                      fill={slice.color}
                      stroke="#FFFFFF"
                      strokeWidth="1.5"
                    />
                  );
                })
              )}
              <circle cx="50" cy="50" r="20" fill="#FFFFFF" />
            </svg>

            <div className="flex-1 space-y-1 text-[11px]">
              {paymentBreakdown.modes.map((mode) => (
                <div key={mode} className="flex items-center justify-between gap-1">
                  <span className="inline-flex items-center gap-1.5 text-[#4D4B63] font-semibold">
                    <span
                      className="h-2 w-2 rounded-full shrink-0"
                      style={{ backgroundColor: PAYMENT_COLORS[mode] }}
                    />
                    {mode}
                  </span>
                  <span className="font-mono-num font-bold text-[#1C1B29]">
                    {formatCurrency(paymentBreakdown.totals[mode])}
                  </span>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* Live Tables Grid (10 Tables Per Row on Desktop; Green=Available, Red=Occupied) */}
      <div className="glass-panel rounded-[28px] p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="font-display font-bold text-base text-[#1C1B29]">
              Live Cafe Tables ({state.tables.length})
            </h3>
            <p className="text-xs text-[#7B7894]">
              Turns Red automatically on order placement • Returns Green after Print Bill
            </p>
          </div>
          <div className="flex items-center gap-3 text-xs font-bold">
            <span className="inline-flex items-center gap-1.5 text-emerald-700">
              <span className="h-3 w-3 rounded-full bg-emerald-500" />
              Available ({state.tables.filter((t) => t.status === 'available').length})
            </span>
            <span className="inline-flex items-center gap-1.5 text-rose-700">
              <span className="h-3 w-3 rounded-full bg-rose-500" />
              Occupied ({state.tables.filter((t) => t.status === 'occupied').length})
            </span>
          </div>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-5 lg:grid-cols-10 gap-2.5">
          {state.tables.map((table) => {
            const isOccupied = table.status === 'occupied';
            return (
              <div
                key={table.id}
                className={`rounded-2xl p-3 text-center border-2 transition-all ${
                  isOccupied
                    ? 'bg-rose-500 text-white border-rose-300 shadow-md'
                    : 'bg-emerald-500/90 text-white border-emerald-200 shadow-sm'
                }`}
              >
                <p className="text-[10px] uppercase tracking-wider font-bold opacity-90">
                  {isOccupied ? 'Occupied' : 'Available'}
                </p>
                <p className="font-display font-extrabold text-base mt-0.5">
                  T-{String(table.tableNumber).padStart(2, '0')}
                </p>
                <p className="text-[10px] opacity-85 truncate">{table.label}</p>
              </div>
            );
          })}
        </div>
      </div>

      {/* Today's Customers Section (Grouped by Table Session so friends at same table appear together) */}
      <div className="glass-panel rounded-[28px] p-5 space-y-4">
        <div className="flex items-center justify-between">
          <div>
            <h3 className="font-display font-bold text-base text-[#1C1B29]">
              Today&apos;s Customers ({filteredOrders.length} Order{filteredOrders.length === 1 ? '' : 's'} across {groupedCustomerSessions.length} Table Session{groupedCustomerSessions.length === 1 ? '' : 's'})
            </h3>
            <p className="text-xs text-[#7B7894]">
              Group orders on the same table appear stacked in one horizontal card • Automatically turns Completed after Print Bill
            </p>
          </div>
        </div>

        {groupedCustomerSessions.length === 0 ? (
          <div className="rounded-2xl bg-white/70 p-8 text-center text-sm text-[#7B7894]">
            No customer orders recorded for this selected period yet.
          </div>
        ) : (
          <div className="space-y-3">
            {groupedCustomerSessions.map((group) => {
              const primary = group[0];
              const totalBill = group.reduce((sum, o) => sum + o.grandTotal, 0);
              const allCompleted = group.every((o) => o.status === 'completed');
              const activePendingOrders = group.filter((o) => o.status === 'pending');
              const timerOriginMs = activePendingOrders.length
                ? Math.max(...activePendingOrders.map((o) => new Date(o.createdAt).getTime()))
                : new Date(primary.createdAt).getTime();
              const prepTotalSec = CAFE_CONFIG.orderPrepMinutes * 60;
              const elapsedSec = Math.max(0, Math.floor((nowMs - timerOriginMs) / 1000));
              const remainingSec = Math.max(0, prepTotalSec - elapsedSec);
              const timerMins = String(Math.floor(remainingSec / 60)).padStart(2, '0');
              const timerSecs = String(remainingSec % 60).padStart(2, '0');
              const timerProgressPct = Math.min(100, Math.round((elapsedSec / prepTotalSec) * 100));
              const timerUrgent = remainingSec > 0 && remainingSec <= 180;
              const timerDue = remainingSec === 0;

              const sessionKey = `${allCompleted ? 'paid' : 'active'}-${primary.tableSessionId || primary.id}`;

              return (
                <div
                  key={sessionKey}
                  className="rounded-2xl bg-white/88 border border-white px-4 py-3.5 flex flex-col md:flex-row md:items-center justify-between gap-3 shadow-xs"
                >
                  <div className="flex items-start gap-3 min-w-0 flex-1">
                    <span className="h-10 w-10 rounded-xl bg-[#E9E8F8] font-display font-extrabold text-xs text-[#313B66] flex items-center justify-center shrink-0 mt-0.5">
                      T{String(primary.tableNumber).padStart(2, '0')}
                    </span>

                    <div className="min-w-0 flex-1 space-y-2">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="text-[11px] px-2.5 py-0.5 rounded-full bg-[#E9E8F8] text-[#313B66] font-bold">
                          {primary.billNo}
                        </span>
                        {group.length > 1 && (
                          <span className="text-[11px] px-2.5 py-0.5 rounded-full bg-[#EBF3FE] text-[#4E7FD9] font-bold">
                            Group of {group.length} Orders
                          </span>
                        )}
                      </div>

                      {group.map((memberOrder, mIdx) => (
                        <div
                          key={memberOrder.id}
                          className={`${
                            mIdx > 0 ? 'pt-2 border-t border-dashed border-[#E2E4F5]' : ''
                          }`}
                        >
                          <div className="flex items-center justify-between gap-2 flex-wrap">
                            <div className="flex items-center gap-2 flex-wrap">
                              <span className="text-[10px] font-extrabold uppercase tracking-wider px-2 py-0.5 rounded-full bg-[#F4F3FB] text-[#4E7FD9]">
                                Order {mIdx + 1}
                              </span>
                              <span className="font-display font-bold text-sm text-[#1C1B29]">
                                {memberOrder.customerName}
                              </span>
                              <span className="text-xs font-mono-num text-[#7B7894]">
                                {memberOrder.customerPhone}
                              </span>
                              <span className="text-[11px] text-[#7B7894]">
                                • {formatTime12h(memberOrder.createdAt)}
                              </span>
                              {memberOrder.isFreeLoyaltyOrder && (
                                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 text-[10px] font-extrabold">
                                  <Gift className="h-3 w-3" />
                                  <span>10th Order Gift: Free Thick Cold Coffee (₹49)</span>
                                </span>
                              )}
                            </div>

                            <button
                              type="button"
                              onClick={() => setConfirmDeleteOrder(memberOrder)}
                              className="p-1.5 rounded-full bg-rose-50 hover:bg-rose-100 text-rose-600 cursor-pointer transition-colors"
                              title="Delete mistakenly placed order"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          </div>
                          <div className="mt-2 space-y-1.5">
                            {memberOrder.items.map((it, itemIdx) => (
                              <div
                                key={itemIdx}
                                className="flex items-center justify-between gap-2 rounded-xl bg-[#F6F5FC]/90 border border-[#E9E8F8] px-2.5 py-1.5 text-xs"
                              >
                                <span className="text-[#1C1B29] font-medium truncate">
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
                                          itemIndex: itemIdx,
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
                                        itemIndex: itemIdx,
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
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>

                  <div className="flex items-center justify-between md:justify-end gap-3 sm:gap-4 shrink-0 flex-wrap">
                    {!allCompleted && (
                      <div
                        className={`rounded-2xl px-3.5 py-2 min-w-[134px] border transition-colors ${
                          timerDue
                            ? 'bg-rose-50 border-rose-200 text-rose-700'
                            : timerUrgent
                              ? 'bg-[#FDF0EB] border-[#F5B69E] text-[#9A3412]'
                              : 'bg-gradient-to-br from-[#EBF3FE] via-white to-[#FDF0EB]/60 border-[#8DB9F0]/45 text-[#1C1B29]'
                        }`}
                        title="Synchronized 15-minute customer preparation countdown"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="inline-flex items-center gap-1 text-[10px] font-extrabold uppercase tracking-wider opacity-80">
                            <Clock className="h-3 w-3" />
                            <span>{timerDue ? 'Due Now' : 'Prep Timer'}</span>
                          </span>
                          <span className="font-mono-num font-extrabold text-sm">
                            {timerMins}:{timerSecs}
                          </span>
                        </div>
                        <div className="w-full h-1.5 rounded-full bg-white/80 overflow-hidden mt-1.5 border border-black/5">
                          <div
                            className={`h-full rounded-full transition-all duration-1000 ${
                              timerDue
                                ? 'bg-rose-500'
                                : timerUrgent
                                  ? 'bg-[#E07A4D]'
                                  : 'bg-gradient-to-r from-[#8DB9F0] to-[#F5B69E]'
                            }`}
                            style={{ width: `${Math.max(5, timerProgressPct)}%` }}
                          />
                        </div>
                      </div>
                    )}

                    <div className="text-right">
                      <p className="text-[10px] uppercase tracking-wider text-[#7B7894] font-bold">
                        Combined Bill
                      </p>
                      <p className="font-mono-num font-extrabold text-base text-[#1C1B29]">
                        {formatCurrency(totalBill)}
                      </p>
                    </div>

                    {allCompleted ? (
                      <span className="inline-flex items-center gap-1 px-3 py-1.5 rounded-full bg-emerald-100 text-emerald-800 text-xs font-bold">
                        <CheckCircle2 className="h-3.5 w-3.5" />
                        Completed
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1 px-3 py-1.5 rounded-full bg-amber-100 text-amber-800 text-xs font-bold">
                        Pending
                      </span>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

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
                    ? 'This is the last dish in this order, so removing it will clear the order and turn the table Green if empty.'
                    : `Updated Order Total: ${formatCurrency(projectedTotal)}`}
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

      {/* Confirm Delete Mistaken Order Modal */}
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
              Deleting removes this mistaken order from Today&apos;s Customers &amp; Billing, updates totals, and turns the table Green if no active orders remain.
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
