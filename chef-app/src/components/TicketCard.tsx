import React from 'react';
import {
  BellRing,
  Check,
  CheckCircle2,
  Clock,
  Droplets,
  Flame,
  UtensilsCrossed,
} from 'lucide-react';
import { KitchenTicket } from '../types';

interface Props {
  ticket: KitchenTicket;
  isDark: boolean;
  onMarkDone: (ticket: KitchenTicket) => void;
}

export const TicketCard: React.FC<Props> = ({ ticket, isDark, onMarkDone }) => {
  const timeStr = new Date(ticket.createdAt).toLocaleTimeString('en-IN', {
    hour: '2-digit',
    minute: '2-digit',
  });

  const isOrder = ticket.kind === 'order';
  const isWater = ticket.kind === 'water';

  const cardTheme = ticket.done
    ? isDark
      ? 'bg-slate-900/50 border-slate-800/80 opacity-65'
      : 'bg-white/65 border-slate-200/90 opacity-75'
    : isDark
      ? isWater
        ? 'bg-gradient-to-br from-sky-950/80 via-[#0B162C] to-cyan-950/60 border-sky-500/40 shadow-lg shadow-sky-950/40'
        : ticket.kind === 'waiter'
          ? 'bg-gradient-to-br from-amber-950/75 via-[#0B162C] to-orange-950/60 border-amber-500/45 shadow-lg shadow-amber-950/40'
          : 'bg-[#0B162C]/95 border-indigo-500/35 shadow-lg shadow-slate-950/60'
      : isWater
        ? 'bg-gradient-to-br from-sky-50 via-white to-cyan-50/75 border-sky-300 shadow-md shadow-sky-500/10'
        : ticket.kind === 'waiter'
          ? 'bg-gradient-to-br from-amber-50 via-white to-orange-50/75 border-amber-300 shadow-md shadow-amber-500/10'
          : 'bg-white/95 border-indigo-200/90 shadow-md shadow-indigo-500/10';

  return (
    <article className={`rounded-3xl border p-4 transition-all ${cardTheme}`}>
      {/* Header Row */}
      <div
        className={`flex items-center justify-between gap-2 pb-3 border-b ${
          isDark ? 'border-white/10' : 'border-slate-100'
        }`}
      >
        <div className="flex items-center gap-2 flex-wrap">
          <span
            className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-xl text-xs font-extrabold tracking-wide ${
              ticket.done
                ? isDark
                  ? 'bg-slate-800 text-slate-400'
                  : 'bg-slate-200 text-slate-700'
                : isDark
                  ? 'bg-sky-500 text-slate-950 shadow-sm shadow-sky-500/30'
                  : 'bg-slate-900 text-white'
            }`}
          >
            TABLE {String(ticket.tableNumber).padStart(2, '0')}
          </span>

          {isWater && (
            <span
              className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-xl text-xs font-bold ${
                isDark ? 'bg-sky-500/20 text-sky-300 border border-sky-400/30' : 'bg-sky-100 text-sky-800'
              }`}
            >
              <Droplets className="w-3.5 h-3.5" />
              Water Request
            </span>
          )}

          {ticket.kind === 'waiter' && (
            <span
              className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-xl text-xs font-bold ${
                isDark
                  ? 'bg-amber-500/20 text-amber-300 border border-amber-400/30'
                  : 'bg-amber-100 text-amber-800'
              }`}
            >
              <BellRing className="w-3.5 h-3.5" />
              Call Waiter
            </span>
          )}

          {isOrder && (
            <span
              className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-xl text-xs font-bold ${
                isDark
                  ? 'bg-indigo-500/20 text-indigo-300 border border-indigo-400/30'
                  : 'bg-indigo-100 text-indigo-800'
              }`}
            >
              <UtensilsCrossed className="w-3.5 h-3.5" />
              {ticket.isAddOn ? 'Add-on Order' : 'Food Order'}
            </span>
          )}

          {isOrder && ticket.diningType && (
            <span
              className={`px-2.5 py-1 rounded-xl text-[11px] font-bold ${
                ticket.diningType === 'takeaway'
                  ? isDark
                    ? 'bg-orange-500/20 text-orange-300 border border-orange-400/30'
                    : 'bg-orange-100 text-orange-800'
                  : isDark
                    ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-400/30'
                    : 'bg-emerald-100 text-emerald-800'
              }`}
            >
              {ticket.diningType === 'takeaway' ? 'Takeaway / Parcel' : 'Dine-In'}
            </span>
          )}
        </div>

        <div
          className={`flex items-center gap-1 text-xs font-semibold shrink-0 tabular-nums ${
            isDark ? 'text-slate-400' : 'text-slate-500'
          }`}
        >
          <Clock className="w-3.5 h-3.5" />
          <span>{timeStr}</span>
        </div>
      </div>

      {/* Content */}
      <div className="py-3">
        {isWater && (
          <p className={`text-sm font-semibold ${isDark ? 'text-slate-200' : 'text-slate-700'}`}>
            Please send fresh drinking water to{' '}
            <span className={`font-extrabold ${isDark ? 'text-sky-300' : 'text-sky-700'}`}>
              Table {ticket.tableNumber}
            </span>
            .
          </p>
        )}

        {ticket.kind === 'waiter' && (
          <p className={`text-sm font-semibold ${isDark ? 'text-slate-200' : 'text-slate-700'}`}>
            Table{' '}
            <span className={`font-extrabold ${isDark ? 'text-amber-300' : 'text-amber-700'}`}>
              {ticket.tableNumber}
            </span>{' '}
            has requested a waiter at their seat.
          </p>
        )}

        {isOrder && (
          <div className="space-y-2">
            {ticket.items.map((item, index) => (
              <div
                key={`${item.productId}-${index}`}
                className={`flex items-start justify-between gap-3 rounded-2xl border px-3 py-2.5 ${
                  isDark
                    ? 'bg-slate-900/90 border-white/10'
                    : 'bg-slate-50/90 border-slate-200/70'
                }`}
              >
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <span
                      className={`h-3 w-3 rounded-[4px] border flex items-center justify-center shrink-0 ${
                        item.dietary === 'non-veg' ? 'border-rose-500' : 'border-emerald-500'
                      }`}
                    >
                      <span
                        className={`h-1.5 w-1.5 rounded-full ${
                          item.dietary === 'non-veg' ? 'bg-rose-500' : 'bg-emerald-500'
                        }`}
                      />
                    </span>
                    <p
                      className={`text-sm font-bold leading-snug ${
                        isDark ? 'text-white' : 'text-slate-900'
                      }`}
                    >
                      {item.name}
                    </p>
                  </div>

                  {item.selectedVariant ? (
                    <div
                      className={`mt-1.5 inline-flex items-center gap-1.5 rounded-xl border px-2.5 py-0.5 text-[11px] font-extrabold ${
                        isDark
                          ? 'bg-amber-500/20 border-amber-400/35 text-amber-200'
                          : 'bg-amber-100/90 border-amber-300/80 text-amber-900'
                      }`}
                    >
                      <Flame className="w-3 h-3 text-amber-500 shrink-0" />
                      <span>Taste / Upgrade: {item.selectedVariant}</span>
                    </div>
                  ) : (
                    <p
                      className={`mt-0.5 text-[11px] font-medium ${
                        isDark ? 'text-slate-400' : 'text-slate-400'
                      }`}
                    >
                      Standard preparation
                    </p>
                  )}
                </div>

                <div className="shrink-0 rounded-xl bg-gradient-to-br from-indigo-500 to-sky-600 text-white px-3 py-1 text-sm font-extrabold tabular-nums shadow-sm">
                  {item.quantity}x
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Footer */}
      <div className="pt-2 flex items-center justify-between gap-3">
        <span className={`text-xs font-semibold ${isDark ? 'text-slate-400' : 'text-slate-500'}`}>
          {isOrder
            ? `Total Qty: ${ticket.totalQuantity} ${ticket.totalQuantity === 1 ? 'item' : 'items'}`
            : 'Service Notification'}
        </span>

        {ticket.done ? (
          <span
            className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-extrabold ${
              isDark
                ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-400/30'
                : 'bg-emerald-100 text-emerald-800'
            }`}
          >
            <CheckCircle2 className="w-4 h-4" />
            {isOrder ? 'Prepared' : 'Served'}
          </span>
        ) : (
          <button
            type="button"
            onClick={() => onMarkDone(ticket)}
            className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-gradient-to-r from-emerald-500 to-teal-500 hover:brightness-110 text-slate-950 text-xs font-extrabold tracking-wide shadow-md shadow-emerald-500/25 active:scale-95 transition"
          >
            <Check className="w-4 h-4 stroke-[3]" />
            {isOrder ? 'Mark Prepared' : 'Mark Done'}
          </button>
        )}
      </div>
    </article>
  );
};
