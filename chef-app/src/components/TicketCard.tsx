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

  const cardSurface = isDark
    ? `glass-panel-dark ${ticket.done ? 'opacity-60' : ''}`
    : `glass-panel ${ticket.done ? 'opacity-70' : ''}`;

  return (
    <article className={`rounded-3xl p-4 sm:p-5 transition-all ${cardSurface}`}>
      {/* Header Row */}
      <div
        className={`flex items-center justify-between gap-2 pb-3 border-b ${
          isDark ? 'border-white/10' : 'border-[#E9E8F8]'
        }`}
      >
        <div className="flex items-center gap-2 flex-wrap">
          <span
            className={`inline-flex items-center px-3 py-1 rounded-full text-xs font-extrabold tracking-wide ${
              ticket.done
                ? isDark
                  ? 'bg-slate-800 text-slate-400'
                  : 'bg-[#E9E8F8] text-[#4D4B63]'
                : isDark
                  ? 'bg-white text-[#1C1B29]'
                  : 'bg-[#1C1B29] text-white'
            }`}
          >
            Table {String(ticket.tableNumber).padStart(2, '0')}
          </span>

          {isWater && (
            <span
              className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-bold ${
                isDark ? 'bg-sky-500/20 text-sky-300' : 'bg-[#8DB9F0]/25 text-[#1E40AF]'
              }`}
            >
              <Droplets className="w-3.5 h-3.5" />
              Water
            </span>
          )}

          {ticket.kind === 'waiter' && (
            <span
              className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-bold ${
                isDark ? 'bg-amber-500/20 text-amber-300' : 'bg-[#F5B69E]/35 text-[#9A3412]'
              }`}
            >
              <BellRing className="w-3.5 h-3.5" />
              Call Waiter
            </span>
          )}

          {isOrder && (
            <span
              className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-bold ${
                isDark ? 'bg-indigo-500/20 text-indigo-300' : 'bg-[#E9E8F8] text-[#4D4B63]'
              }`}
            >
              <UtensilsCrossed className="w-3.5 h-3.5" />
              {ticket.isAddOn ? 'Add-on' : 'Order'}
            </span>
          )}

          {isOrder && ticket.diningType && (
            <span
              className={`px-2.5 py-1 rounded-full text-[11px] font-bold ${
                ticket.diningType === 'takeaway'
                  ? isDark
                    ? 'bg-orange-500/20 text-orange-300'
                    : 'bg-amber-50 text-amber-800 border border-amber-200'
                  : isDark
                    ? 'bg-emerald-500/20 text-emerald-300'
                    : 'bg-emerald-50 text-emerald-800 border border-emerald-200'
              }`}
            >
              {ticket.diningType === 'takeaway' ? 'Takeaway' : 'Dine-In'}
            </span>
          )}
        </div>

        <div
          className={`flex items-center gap-1 text-xs font-semibold shrink-0 font-mono-num ${
            isDark ? 'text-slate-400' : 'text-[#7B7894]'
          }`}
        >
          <Clock className="w-3.5 h-3.5" />
          <span>{timeStr}</span>
        </div>
      </div>

      {/* Body */}
      <div className="py-3.5">
        {isWater && (
          <p className={`text-sm font-medium ${isDark ? 'text-slate-200' : 'text-[#4D4B63]'}`}>
            Send drinking water to{' '}
            <span className={`font-bold ${isDark ? 'text-sky-300' : 'text-[#1C1B29]'}`}>
              Table {ticket.tableNumber}
            </span>
            .
          </p>
        )}

        {ticket.kind === 'waiter' && (
          <p className={`text-sm font-medium ${isDark ? 'text-slate-200' : 'text-[#4D4B63]'}`}>
            Table{' '}
            <span className={`font-bold ${isDark ? 'text-amber-300' : 'text-[#1C1B29]'}`}>
              {ticket.tableNumber}
            </span>{' '}
            requested staff at their seat.
          </p>
        )}

        {isOrder && (
          <div className="space-y-2">
            {ticket.items.map((item, index) => (
              <div
                key={`${item.productId}-${index}`}
                className={`flex items-center justify-between gap-3 rounded-2xl px-3.5 py-2.5 border ${
                  isDark
                    ? 'bg-slate-900/70 border-white/10'
                    : 'bg-white/90 border-[#E9E8F8]'
                }`}
              >
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <span
                      className={`h-3 w-3 rounded-[4px] border flex items-center justify-center shrink-0 ${
                        item.dietary === 'non-veg' ? 'border-rose-500' : 'border-emerald-600'
                      }`}
                    >
                      <span
                        className={`h-1.5 w-1.5 rounded-full ${
                          item.dietary === 'non-veg' ? 'bg-rose-500' : 'bg-emerald-600'
                        }`}
                      />
                    </span>
                    <p
                      className={`text-sm font-bold leading-snug ${
                        isDark ? 'text-white' : 'text-[#1C1B29]'
                      }`}
                    >
                      {item.name}
                    </p>
                  </div>

                  {item.selectedVariant && (
                    <div
                      className={`mt-1 inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-bold ${
                        isDark
                          ? 'bg-amber-500/20 text-amber-200'
                          : 'bg-[#FDF0EB] text-[#C2410C] border border-[#F5B69E]/60'
                      }`}
                    >
                      <Flame className="w-3 h-3 shrink-0" />
                      <span>{item.selectedVariant}</span>
                    </div>
                  )}
                </div>

                <span
                  className={`shrink-0 rounded-xl px-2.5 py-1 text-xs font-extrabold font-mono-num ${
                    isDark
                      ? 'bg-sky-500/20 text-sky-200'
                      : 'bg-[#E9E8F8] text-[#1C1B29]'
                  }`}
                >
                  {item.quantity}x
                </span>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Footer */}
      <div className="pt-1 flex items-center justify-between gap-3">
        <span className={`text-xs font-semibold ${isDark ? 'text-slate-400' : 'text-[#7B7894]'}`}>
          {isOrder
            ? `${ticket.totalQuantity} ${ticket.totalQuantity === 1 ? 'item' : 'items'}`
            : 'Table Request'}
        </span>

        {ticket.done ? (
          <span
            className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-xs font-extrabold ${
              isDark
                ? 'bg-emerald-500/20 text-emerald-300'
                : 'bg-emerald-100 text-emerald-800'
            }`}
          >
            <CheckCircle2 className="w-3.5 h-3.5" />
            {isOrder ? 'Prepared' : 'Served'}
          </span>
        ) : (
          <button
            type="button"
            onClick={() => onMarkDone(ticket)}
            className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-full text-xs font-bold tracking-wide shadow-sm active:scale-95 transition cursor-pointer ${
              isDark
                ? 'bg-emerald-500 hover:bg-emerald-400 text-slate-950'
                : 'bg-[#1C1B29] hover:bg-[#34324A] text-white'
            }`}
          >
            <Check className="w-3.5 h-3.5 stroke-[2.75]" />
            {isOrder ? 'Mark Prepared' : 'Mark Done'}
          </button>
        )}
      </div>
    </article>
  );
};
