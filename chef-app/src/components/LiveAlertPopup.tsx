import React from 'react';
import { BellRing, Check, Droplets, Flame, Utensils, VolumeX, X } from 'lucide-react';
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

  const borderAccent = isWater
    ? 'border-sky-400/50 shadow-sky-500/20'
    : ticket.kind === 'waiter'
      ? 'border-amber-400/50 shadow-amber-500/20'
      : 'border-emerald-400/50 shadow-emerald-500/20';

  const iconBg = isWater
    ? 'bg-sky-500/20 border-sky-400/40 text-sky-300'
    : ticket.kind === 'waiter'
      ? 'bg-amber-500/20 border-amber-400/40 text-amber-300'
      : 'bg-emerald-500/20 border-emerald-400/40 text-emerald-300';

  const headline = isWater
    ? `WATER REQUEST • TABLE ${String(ticket.tableNumber).padStart(2, '0')}`
    : ticket.kind === 'waiter'
      ? `CALL WAITER • TABLE ${String(ticket.tableNumber).padStart(2, '0')}`
      : `${ticket.isAddOn ? 'ADD-ON ORDER' : 'NEW ORDER'} • TABLE ${String(ticket.tableNumber).padStart(2, '0')}`;

  return (
    <div className="fixed inset-x-0 top-0 z-40 p-3 sm:p-4 flex justify-center pointer-events-none">
      <div
        className={`pointer-events-auto w-full max-w-lg rounded-3xl bg-[#0B162C]/98 backdrop-blur-xl text-white border-2 ${borderAccent} shadow-2xl overflow-hidden animate-card-pop`}
      >
        {/* Top Notification Strip (inspired by high-contrast dark alert cards) */}
        <div className="px-4 pt-3.5 pb-2.5 flex items-center justify-between gap-2 border-b border-white/10 bg-white/[0.03]">
          <div className="flex items-center gap-2 min-w-0">
            <img src="/favicon.png" alt="Cafe Nirvana" className="w-5 h-5 rounded-md shrink-0" />
            <span className={`text-[11px] sm:text-xs font-extrabold tracking-wider uppercase truncate ${headerAccent}`}>
              {isWater
                ? 'CAFE NIRVANA • TABLE WATER ALERT'
                : ticket.kind === 'waiter'
                  ? 'CAFE NIRVANA • WAITER CALL ALERT'
                  : 'CAFE NIRVANA • NEW KITCHEN ORDER'}
            </span>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            {queue.length > 1 && (
              <span className="px-2 py-0.5 rounded-full bg-rose-500 text-white text-[10px] font-extrabold">
                +{queue.length - 1} more
              </span>
            )}
            <span className="text-xs font-semibold text-slate-300 tabular-nums">{timeStr}</span>
          </div>
        </div>

        {/* Main Content */}
        <div className="p-4 space-y-3">
          <div className="flex items-start gap-3.5">
            <div className={`h-14 w-14 rounded-2xl border flex items-center justify-center shrink-0 ${iconBg}`}>
              {isWater ? (
                <Droplets className="w-7 h-7 animate-bounce" />
              ) : ticket.kind === 'waiter' ? (
                <BellRing className="w-7 h-7 animate-bell-swing" />
              ) : (
                <Utensils className="w-7 h-7 animate-bell-swing" />
              )}
            </div>

            <div className="flex-1 min-w-0">
              <div className="flex items-center flex-wrap gap-2">
                <h3 className="text-base sm:text-lg font-extrabold text-white tracking-tight">
                  {headline}
                </h3>
                {isOrder && ticket.diningType && (
                  <span
                    className={`text-[10px] font-extrabold uppercase px-2 py-0.5 rounded-full ${
                      ticket.diningType === 'takeaway'
                        ? 'bg-orange-500/25 text-orange-200 border border-orange-400/40'
                        : 'bg-sky-500/25 text-sky-200 border border-sky-400/40'
                    }`}
                  >
                    {ticket.diningType === 'takeaway' ? 'Takeaway / Parcel' : 'Dine-In'}
                  </span>
                )}
              </div>

              {isWater && (
                <p className="mt-1 text-sm text-sky-200 font-medium">
                  Customer on Table {ticket.tableNumber} requested fresh drinking water.
                </p>
              )}

              {ticket.kind === 'waiter' && (
                <p className="mt-1 text-sm text-amber-200 font-medium">
                  Table {ticket.tableNumber} needs staff assistance immediately.
                </p>
              )}

              {isOrder && (
                <div className="mt-2 space-y-1.5 max-h-44 overflow-y-auto pr-1">
                  {ticket.items.map((item, idx) => (
                    <div
                      key={`${item.productId}-${idx}`}
                      className="rounded-xl bg-slate-900/90 border border-white/10 px-3 py-2 flex items-start justify-between gap-2"
                    >
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <span
                            className={`h-2.5 w-2.5 rounded-sm border shrink-0 flex items-center justify-center ${
                              item.dietary === 'non-veg' ? 'border-rose-400' : 'border-emerald-400'
                            }`}
                          >
                            <span
                              className={`h-1.5 w-1.5 rounded-full ${
                                item.dietary === 'non-veg' ? 'bg-rose-400' : 'bg-emerald-400'
                              }`}
                            />
                          </span>
                          <span className="text-sm font-bold text-white leading-snug">
                            {item.name}
                          </span>
                        </div>
                        {item.selectedVariant && (
                          <div className="mt-1 inline-flex items-center gap-1 rounded-lg bg-amber-500/20 border border-amber-400/35 px-2 py-0.5 text-[11px] font-bold text-amber-200">
                            <Flame className="w-3 h-3 text-amber-300 shrink-0" />
                            <span>Taste / Upgrade: {item.selectedVariant}</span>
                          </div>
                        )}
                      </div>
                      <span className="shrink-0 rounded-lg bg-sky-500/25 border border-sky-400/40 px-2.5 py-1 text-xs font-extrabold text-sky-100 tabular-nums">
                        {item.quantity}x
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>

          {/* Action CTA Grid (High-Contrast Green Primary + Rose Secondary) */}
          <div className="grid grid-cols-2 gap-2.5 pt-1">
            <button
              type="button"
              onClick={() => onMarkDone(ticket)}
              className="py-3 px-4 rounded-2xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-extrabold text-xs sm:text-sm tracking-wide flex items-center justify-center gap-1.5 shadow-lg shadow-emerald-500/25 active:scale-95 transition"
            >
              <Check className="w-4 h-4 stroke-[3]" />
              {isOrder ? 'MARK PREPARED' : 'MARK DONE'}
            </button>

            <button
              type="button"
              onClick={() => onDismiss(ticket)}
              className="py-3 px-4 rounded-2xl bg-slate-900 hover:bg-rose-500/15 text-rose-300 border-2 border-rose-500/70 font-extrabold text-xs sm:text-sm tracking-wide flex items-center justify-center gap-1.5 active:scale-95 transition"
            >
              <X className="w-4 h-4 stroke-[2.5]" />
              DISMISS
            </button>
          </div>

          {!isMuted && (
            <button
              type="button"
              onClick={onSilenceBell}
              className="w-full py-2 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-[11px] font-semibold text-slate-300 flex items-center justify-center gap-1.5 transition"
            >
              <VolumeX className="w-3.5 h-3.5 text-amber-300" />
              Mute Bell Chimes
            </button>
          )}
        </div>
      </div>
    </div>
  );
};
