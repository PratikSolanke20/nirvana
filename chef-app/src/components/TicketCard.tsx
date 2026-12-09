import React from 'react';
import { BellRing, Check, CheckCircle2, Clock, Droplets, Flame, UtensilsCrossed } from 'lucide-react';
import { KitchenTicket } from '../types';

interface Props {
  ticket: KitchenTicket;
  onMarkDone: (ticket: KitchenTicket) => void;
}

export const TicketCard: React.FC<Props> = ({ ticket, onMarkDone }) => {
  const timeStr = new Date(ticket.createdAt).toLocaleTimeString('en-IN', {
    hour: '2-digit',
    minute: '2-digit',
  });

  const isOrder = ticket.kind === 'order';
  const isWater = ticket.kind === 'water';

  const cardTheme = ticket.done
    ? 'bg-white/65 border-slate-200/90 opacity-75'
    : isWater
      ? 'bg-gradient-to-br from-sky-50 via-white to-cyan-50/70 border-sky-300 shadow-md shadow-sky-500/10'
      : ticket.kind === 'waiter'
        ? 'bg-gradient-to-br from-amber-50 via-white to-orange-50/70 border-amber-300 shadow-md shadow-amber-500/10'
        : 'bg-white border-indigo-200/90 shadow-md shadow-indigo-500/10';

  return (
    <article className={`rounded-3xl border p-4 transition-all ${cardTheme}`}>
      {/* Header Row */}
      <div className="flex items-center justify-between gap-2 pb-3 border-b border-slate-100">
        <div className="flex items-center gap-2 flex-wrap">
          <span
            className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-xl text-xs font-extrabold tracking-wide ${
              ticket.done
                ? 'bg-slate-200 text-slate-700'
                : 'bg-slate-900 text-white'
            }`}
          >
            TABLE {String(ticket.tableNumber).padStart(2, '0')}
          </span>

          {isWater && (
            <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-xl bg-sky-100 text-sky-800 text-xs font-bold">
              <Droplets className="w-3.5 h-3.5" />
              Water Request
            </span>
          )}

          {ticket.kind === 'waiter' && (
            <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-xl bg-amber-100 text-amber-800 text-xs font-bold">
              <BellRing className="w-3.5 h-3.5" />
              Call Waiter
            </span>
          )}

          {isOrder && (
            <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-xl bg-indigo-100 text-indigo-800 text-xs font-bold">
              <UtensilsCrossed className="w-3.5 h-3.5" />
              {ticket.isAddOn ? 'Add-on Order' : 'Food Order'}
            </span>
          )}

          {isOrder && ticket.diningType && (
            <span
              className={`px-2.5 py-1 rounded-xl text-[11px] font-bold ${
                ticket.diningType === 'takeaway'
                  ? 'bg-orange-100 text-orange-800'
                  : 'bg-emerald-100 text-emerald-800'
              }`}
            >
              {ticket.diningType === 'takeaway' ? 'Takeaway / Parcel' : 'Dine-In'}
            </span>
          )}
        </div>

        <div className="flex items-center gap-1 text-xs font-semibold text-slate-500 shrink-0 tabular-nums">
          <Clock className="w-3.5 h-3.5" />
          <span>{timeStr}</span>
        </div>
      </div>

      {/* Content */}
      <div className="py-3">
        {isWater && (
          <p className="text-sm font-semibold text-slate-700">
            Please send fresh drinking water to{' '}
            <span className="font-extrabold text-sky-700">Table {ticket.tableNumber}</span>.
          </p>
        )}

        {ticket.kind === 'waiter' && (
          <p className="text-sm font-semibold text-slate-700">
            Table <span className="font-extrabold text-amber-700">{ticket.tableNumber}</span> has
            requested a waiter at their seat.
          </p>
        )}

        {isOrder && (
          <div className="space-y-2">
            {ticket.items.map((item, index) => (
              <div
                key={`${item.productId}-${index}`}
                className="flex items-start justify-between gap-3 rounded-2xl bg-slate-50/90 border border-slate-200/70 px-3 py-2.5"
              >
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <span
                      className={`h-3 w-3 rounded-[4px] border flex items-center justify-center shrink-0 ${
                        item.dietary === 'non-veg' ? 'border-rose-600' : 'border-emerald-600'
                      }`}
                    >
                      <span
                        className={`h-1.5 w-1.5 rounded-full ${
                          item.dietary === 'non-veg' ? 'bg-rose-600' : 'bg-emerald-600'
                        }`}
                      />
                    </span>
                    <p className="text-sm font-bold text-slate-900 leading-snug">{item.name}</p>
                  </div>

                  {item.selectedVariant ? (
                    <div className="mt-1.5 inline-flex items-center gap-1.5 rounded-xl bg-amber-100/90 border border-amber-300/80 px-2.5 py-0.5 text-[11px] font-extrabold text-amber-900">
                      <Flame className="w-3 h-3 text-amber-600 shrink-0" />
                      <span>Taste / Upgrade: {item.selectedVariant}</span>
                    </div>
                  ) : (
                    <p className="mt-0.5 text-[11px] font-medium text-slate-400">
                      Standard preparation
                    </p>
                  )}
                </div>

                <div className="shrink-0 rounded-xl bg-indigo-600 text-white px-3 py-1 text-sm font-extrabold tabular-nums shadow-sm">
                  {item.quantity}x
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Footer */}
      <div className="pt-2 flex items-center justify-between gap-3">
        <span className="text-xs font-semibold text-slate-500">
          {isOrder
            ? `Total Qty: ${ticket.totalQuantity} ${ticket.totalQuantity === 1 ? 'item' : 'items'}`
            : 'Service Notification'}
        </span>

        {ticket.done ? (
          <span className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-emerald-100 text-emerald-800 text-xs font-extrabold">
            <CheckCircle2 className="w-4 h-4" />
            {isOrder ? 'Prepared' : 'Served'}
          </span>
        ) : (
          <button
            type="button"
            onClick={() => onMarkDone(ticket)}
            className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-extrabold tracking-wide shadow-md shadow-emerald-600/20 active:scale-95 transition"
          >
            <Check className="w-4 h-4 stroke-[2.75]" />
            {isOrder ? 'Mark Prepared' : 'Mark Done'}
          </button>
        )}
      </div>
    </article>
  );
};
