import React from 'react';
import { BellRing, Check, Droplets, Flame, UtensilsCrossed, VolumeX, X } from 'lucide-react';
import { KitchenTicket } from '../types';

interface Props {
  queue: KitchenTicket[];
  onMarkDone: (ticket: KitchenTicket) => void;
  onDismiss: (ticket: KitchenTicket) => void;
  onSilenceBell: () => void;
  isMuted: boolean;
}

export const LiveAlertPopup: React.FC<Props> = ({
  queue,
  onMarkDone,
  onDismiss,
  onSilenceBell,
  isMuted,
}) => {
  if (queue.length === 0) return null;

  const ticket = queue[0];
  const timeStr = new Date(ticket.createdAt).toLocaleTimeString('en-IN', {
    hour: '2-digit',
    minute: '2-digit',
  });

  const isOrder = ticket.kind === 'order';
  const isWater = ticket.kind === 'water';

  const headerAccent = isWater
    ? 'text-sky-300'
    : ticket.kind === 'waiter'
      ? 'text-amber-300'
      : 'text-emerald-300';

  const iconBg = isWater
    ? 'bg-sky-500/20 text-sky-300 border-sky-400/35'
    : ticket.kind === 'waiter'
      ? 'bg-amber-500/20 text-amber-300 border-amber-400/35'
      : 'bg-emerald-500/20 text-emerald-300 border-emerald-400/35';

  const headline = isWater
    ? `Table ${String(ticket.tableNumber).padStart(2, '0')} • Needs Water`
    : ticket.kind === 'waiter'
      ? `Table ${String(ticket.tableNumber).padStart(2, '0')} • Call Waiter`
      : `Table ${String(ticket.tableNumber).padStart(2, '0')} • ${
          ticket.isAddOn ? 'Add-on Order' : 'New Order'
        }`;

  return (
    <div className="fixed inset-x-0 top-0 z-40 p-3 sm:p-4 flex justify-center pointer-events-none">
      <div className="pointer-events-auto w-full max-w-lg rounded-3xl bg-[#0F172A]/95 backdrop-blur-xl text-white border border-white/15 shadow-2xl overflow-hidden animate-card-pop">
        {/* Header Bar */}
        <div className="px-4 pt-3.5 pb-2.5 flex items-center justify-between gap-2 border-b border-white/10">
          <div className="flex items-center gap-2 min-w-0">
            <span className="h-6 w-6 rounded-lg bg-white p-0.5 flex items-center justify-center shrink-0">
              <img src="/logo.png" alt="Cafe Nirvana" className="h-full w-full object-contain" />
            </span>
            <span className={`text-[11px] font-extrabold tracking-wider uppercase truncate ${headerAccent}`}>
              {isWater
                ? 'Cafe Nirvana • Water Request'
                : ticket.kind === 'waiter'
                  ? 'Cafe Nirvana • Call Waiter'
                  : 'Cafe Nirvana • New Order'}
            </span>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            {queue.length > 1 && (
              <span className="px-2 py-0.5 rounded-full bg-rose-500 text-white text-[10px] font-extrabold">
                +{queue.length - 1}
              </span>
            )}
            <span className="text-xs font-semibold text-slate-300 font-mono-num">{timeStr}</span>
          </div>
        </div>

        {/* Body */}
        <div className="p-4 space-y-3">
          <div className="flex items-start gap-3">
            <div className={`h-12 w-12 rounded-2xl border flex items-center justify-center shrink-0 ${iconBg}`}>
              {isWater ? (
                <Droplets className="w-6 h-6" />
              ) : ticket.kind === 'waiter' ? (
                <BellRing className="w-6 h-6" />
              ) : (
                <UtensilsCrossed className="w-6 h-6" />
              )}
            </div>

            <div className="flex-1 min-w-0">
              <div className="flex items-center flex-wrap gap-2">
                <h3 className="text-base font-extrabold text-white tracking-tight">{headline}</h3>
                {isOrder && ticket.diningType && (
                  <span className="text-[10px] font-bold uppercase px-2 py-0.5 rounded-full bg-white/10 text-slate-200">
                    {ticket.diningType === 'takeaway' ? 'Takeaway' : 'Dine-In'}
                  </span>
                )}
              </div>

              {isWater && (
                <p className="mt-1 text-sm text-slate-300">
                  Customer on Table {ticket.tableNumber} requested drinking water.
                </p>
              )}

              {ticket.kind === 'waiter' && (
                <p className="mt-1 text-sm text-slate-300">
                  Table {ticket.tableNumber} needs a waiter at their seat.
                </p>
              )}

              {isOrder && (
                <div className="mt-2 space-y-1.5 max-h-40 overflow-y-auto pr-1">
                  {ticket.items.map((item, idx) => (
                    <div
                      key={`${item.productId}-${idx}`}
                      className="rounded-xl bg-slate-800/80 border border-white/10 px-3 py-2 flex items-center justify-between gap-2"
                    >
                      <div className="min-w-0">
                        <span className="text-sm font-bold text-white block leading-snug">
                          {item.name}
                        </span>
                        {item.selectedVariant && (
                          <span className="mt-1 inline-flex items-center gap-1 text-[11px] font-bold text-amber-300">
                            <Flame className="w-3 h-3 shrink-0" />
                            {item.selectedVariant}
                          </span>
                        )}
                      </div>
                      <span className="shrink-0 rounded-lg bg-white/10 px-2.5 py-1 text-xs font-extrabold text-white font-mono-num">
                        {item.quantity}x
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2.5 pt-1">
            <button
              type="button"
              onClick={() => onMarkDone(ticket)}
              className="py-3 px-4 rounded-2xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-extrabold text-xs tracking-wide flex items-center justify-center gap-1.5 active:scale-95 transition cursor-pointer"
            >
              <Check className="w-4 h-4 stroke-[3]" />
              {isOrder ? 'MARK PREPARED' : 'MARK DONE'}
            </button>

            <button
              type="button"
              onClick={() => onDismiss(ticket)}
              className="py-3 px-4 rounded-2xl bg-transparent hover:bg-rose-500/15 text-rose-300 border border-rose-500/60 font-extrabold text-xs tracking-wide flex items-center justify-center gap-1.5 active:scale-95 transition cursor-pointer"
            >
              <X className="w-4 h-4 stroke-[2.5]" />
              DISMISS
            </button>
          </div>

          {!isMuted && (
            <button
              type="button"
              onClick={onSilenceBell}
              className="w-full py-1.5 rounded-xl text-[11px] font-semibold text-slate-400 hover:text-white flex items-center justify-center gap-1.5 transition cursor-pointer"
            >
              <VolumeX className="w-3.5 h-3.5" />
              Mute Bell
            </button>
          )}
        </div>
      </div>
    </div>
  );
};
