import React, { useState } from 'react';
import { Bell, CheckCircle2, ShieldCheck, Smartphone, Sun, Volume2 } from 'lucide-react';
import { ChefPermissions } from '../types';
import { ringKitchenBell, unlockKitchenAudio } from '../services/bellAudio';
import {
  requestChefNotificationPermission,
  requestKitchenWakeLock,
} from '../services/notificationService';

interface Props {
  permissions: ChefPermissions;
  onComplete: (updated: Partial<ChefPermissions>) => void;
  onClose?: () => void;
  isRevisit?: boolean;
}

export const PermissionsOnboardingModal: React.FC<Props> = ({
  permissions,
  onComplete,
  onClose,
  isRevisit = false,
}) => {
  const [busy, setBusy] = useState(false);
  const [testedBell, setTestedBell] = useState(false);
  const [localNotif, setLocalNotif] = useState(permissions.notifications);
  const [localAudio, setLocalAudio] = useState(permissions.audioUnlocked);
  const [localWake, setLocalWake] = useState(permissions.wakeLockActive);
  const [repeatBell, setRepeatBell] = useState(permissions.repeatBellEnabled);

  const handleTestBell = async () => {
    const ok = await unlockKitchenAudio();
    setLocalAudio(ok);
    await ringKitchenBell('order');
    setTestedBell(true);
  };

  const handleEnableAll = async () => {
    setBusy(true);
    try {
      const audioOk = await unlockKitchenAudio();
      setLocalAudio(audioOk);

      const notifStatus = await requestChefNotificationPermission();
      setLocalNotif(notifStatus);

      const wakeOk = await requestKitchenWakeLock();
      setLocalWake(wakeOk);

      await ringKitchenBell('order');

      onComplete({
        notifications: notifStatus,
        audioUnlocked: audioOk,
        wakeLockEnabled: true,
        wakeLockActive: wakeOk,
        repeatBellEnabled: repeatBell,
        setupCompleted: true,
      });
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-950/70 backdrop-blur-md p-3 sm:p-5">
      <div className="w-full max-w-md rounded-3xl bg-[#0B162C] text-white border border-sky-400/25 shadow-2xl overflow-hidden animate-card-pop">
        {/* Header */}
        <div className="px-5 pt-5 pb-4 bg-gradient-to-r from-sky-500/20 via-indigo-500/15 to-amber-500/20 border-b border-white/10">
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <div className="h-11 w-11 rounded-2xl bg-white/10 border border-white/15 flex items-center justify-center overflow-hidden">
                <img src="/logo.png" alt="Cafe Nirvana" className="h-9 w-9 object-contain" />
              </div>
              <div>
                <p className="text-[11px] font-bold tracking-widest uppercase text-sky-300">
                  Chef Kitchen Setup
                </p>
                <h2 className="text-lg font-extrabold text-white leading-tight">
                  Enable Live Kitchen Alerts
                </h2>
              </div>
            </div>
            {isRevisit && onClose && (
              <button
                type="button"
                onClick={onClose}
                className="text-xs font-semibold text-slate-300 hover:text-white px-2.5 py-1 rounded-lg bg-white/10"
              >
                Close
              </button>
            )}
          </div>
          <p className="mt-2.5 text-xs text-slate-300 leading-relaxed">
            Allow notifications, bell sound, and screen-awake mode so you never miss a customer dish order, water call, or waiter alert even away from the thermal printer.
          </p>
        </div>

        {/* Permission Checklist */}
        <div className="p-5 space-y-3">
          <div className="flex items-center justify-between gap-3 rounded-2xl bg-slate-900/90 border border-white/10 px-3.5 py-3">
            <div className="flex items-center gap-3">
              <div className="h-9 w-9 rounded-xl bg-sky-500/20 text-sky-300 flex items-center justify-center shrink-0">
                <Bell className="w-4.5 h-4.5" />
              </div>
              <div>
                <p className="text-sm font-bold text-white">Mobile Notifications</p>
                <p className="text-[11px] text-slate-400">
                  Popup banners for New Orders, Water &amp; Waiter
                </p>
              </div>
            </div>
            <span
              className={`text-[11px] font-bold px-2.5 py-1 rounded-full ${
                localNotif === 'granted'
                  ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-400/30'
                  : localNotif === 'denied'
                    ? 'bg-rose-500/20 text-rose-300 border border-rose-400/30'
                    : 'bg-amber-500/20 text-amber-300 border border-amber-400/30'
              }`}
            >
              {localNotif === 'granted' ? 'Allowed' : localNotif === 'denied' ? 'Blocked' : 'Required'}
            </span>
          </div>

          <div className="flex items-center justify-between gap-3 rounded-2xl bg-slate-900/90 border border-white/10 px-3.5 py-3">
            <div className="flex items-center gap-3">
              <div className="h-9 w-9 rounded-xl bg-amber-500/20 text-amber-300 flex items-center justify-center shrink-0">
                <Volume2 className="w-4.5 h-4.5" />
              </div>
              <div>
                <p className="text-sm font-bold text-white">Kitchen Bell &amp; Chime</p>
                <p className="text-[11px] text-slate-400">
                  Distinct brass bell chime rings on every new ticket
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={handleTestBell}
              className="text-[11px] font-bold px-3 py-1.5 rounded-xl bg-amber-400/20 hover:bg-amber-400/30 text-amber-200 border border-amber-400/40 transition active:scale-95"
            >
              {testedBell || localAudio ? 'Ring Again' : 'Test Bell'}
            </button>
          </div>

          <div className="flex items-center justify-between gap-3 rounded-2xl bg-slate-900/90 border border-white/10 px-3.5 py-3">
            <div className="flex items-center gap-3">
              <div className="h-9 w-9 rounded-xl bg-emerald-500/20 text-emerald-300 flex items-center justify-center shrink-0">
                <Smartphone className="w-4.5 h-4.5" />
              </div>
              <div>
                <p className="text-sm font-bold text-white">Haptic Vibration</p>
                <p className="text-[11px] text-slate-400">
                  Strong pulse alert in pocket during rush hours
                </p>
              </div>
            </div>
            <span className="text-[11px] font-bold px-2.5 py-1 rounded-full bg-emerald-500/20 text-emerald-300 border border-emerald-400/30">
              {permissions.vibrationSupported ? 'Ready' : 'Auto'}
            </span>
          </div>

          <div className="flex items-center justify-between gap-3 rounded-2xl bg-slate-900/90 border border-white/10 px-3.5 py-3">
            <div className="flex items-center gap-3">
              <div className="h-9 w-9 rounded-xl bg-indigo-500/20 text-indigo-300 flex items-center justify-center shrink-0">
                <Sun className="w-4.5 h-4.5" />
              </div>
              <div>
                <p className="text-sm font-bold text-white">Keep Screen Awake</p>
                <p className="text-[11px] text-slate-400">
                  Prevents mobile screen sleep while Kitchen Live is open
                </p>
              </div>
            </div>
            <span
              className={`text-[11px] font-bold px-2.5 py-1 rounded-full ${
                localWake
                  ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-400/30'
                  : 'bg-sky-500/20 text-sky-300 border border-sky-400/30'
              }`}
            >
              {localWake ? 'Active' : 'On Tap'}
            </span>
          </div>

          <label className="flex items-center justify-between rounded-2xl bg-slate-900/60 border border-white/10 px-3.5 py-2.5 cursor-pointer">
            <span className="text-xs font-medium text-slate-200">
              Repeat bell reminder until ticket is acknowledged
            </span>
            <input
              type="checkbox"
              checked={repeatBell}
              onChange={(e) => setRepeatBell(e.target.checked)}
              className="h-4 w-4 accent-emerald-500 rounded"
            />
          </label>

          {localNotif === 'denied' && (
            <p className="text-[11px] text-rose-300 bg-rose-500/10 border border-rose-400/25 rounded-xl px-3 py-2">
              Browser notifications are blocked in site settings. Tap the lock icon in Chrome&apos;s address bar &rarr; Permissions &rarr; Allow Notifications, while in-app ringing bell remains active.
            </p>
          )}
        </div>

        {/* Action CTA */}
        <div className="px-5 pb-5 pt-1 flex flex-col gap-2">
          <button
            type="button"
            disabled={busy}
            onClick={handleEnableAll}
            className="w-full py-3.5 rounded-2xl bg-gradient-to-r from-emerald-500 to-teal-500 hover:from-emerald-400 hover:to-teal-400 text-slate-950 font-extrabold text-sm tracking-wide flex items-center justify-center gap-2 shadow-lg shadow-emerald-500/25 active:scale-[0.98] transition disabled:opacity-60"
          >
            <CheckCircle2 className="w-5 h-5" />
            {busy ? 'Activating Kitchen Permissions...' : 'Allow All & Activate Chef Bell'}
          </button>
          <div className="flex items-center justify-center gap-1.5 text-[11px] text-slate-400 pt-1">
            <ShieldCheck className="w-3.5 h-3.5 text-sky-400" />
            <span>Chef-only access — Billing &amp; Admin controls are locked out</span>
          </div>
        </div>
      </div>
    </div>
  );
};
