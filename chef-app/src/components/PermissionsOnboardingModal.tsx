import React, { useEffect, useState } from 'react';
import {
  BatteryCharging,
  Bell,
  CheckCircle2,
  ShieldCheck,
  Smartphone,
  Volume2,
} from 'lucide-react';
import { ChefPermissions } from '../types';
import { ringKitchenBell, unlockKitchenAudio } from '../services/bellAudio';
import {
  requestChefNotificationPermission,
  requestKitchenWakeLock,
} from '../services/notificationService';
import {
  getNativeBackgroundStatus,
  isNativeAndroid,
  requestIgnoreBatteryOptimization,
  startNativeBackgroundMonitor,
  triggerTestNativeAndroidNotification,
} from '../services/nativeKitchenBridge';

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
  const [batteryOk, setBatteryOk] = useState(!isNativeAndroid());
  const [repeatBell, setRepeatBell] = useState(permissions.repeatBellEnabled);

  useEffect(() => {
    if (!isNativeAndroid()) return;
    getNativeBackgroundStatus().then((st) => setBatteryOk(st.batteryOptimizationIgnored));
  }, []);

  const handleTestBellAndDrawer = async () => {
    const ok = await unlockKitchenAudio();
    setLocalAudio(ok);
    if (isNativeAndroid()) {
      await triggerTestNativeAndroidNotification();
    } else {
      await ringKitchenBell('order');
    }
    setTestedBell(true);
  };

  const handleAllowBattery = async () => {
    await requestIgnoreBatteryOptimization();
    window.setTimeout(async () => {
      const st = await getNativeBackgroundStatus();
      setBatteryOk(st.batteryOptimizationIgnored);
    }, 1000);
  };

  const handleEnableAll = async () => {
    setBusy(true);
    try {
      const audioOk = await unlockKitchenAudio();
      setLocalAudio(audioOk);

      const notifStatus = await requestChefNotificationPermission();
      setLocalNotif(notifStatus);

      const wakeOk = await requestKitchenWakeLock();

      if (isNativeAndroid()) {
        await startNativeBackgroundMonitor();
        const st = await getNativeBackgroundStatus();
        setBatteryOk(st.batteryOptimizationIgnored);
        if (!st.batteryOptimizationIgnored) {
          await requestIgnoreBatteryOptimization();
        }
      }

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
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-950/75 backdrop-blur-md p-3 sm:p-5">
      <div className="w-full max-w-md rounded-3xl bg-[#0B162C] text-white border border-sky-400/30 shadow-2xl overflow-hidden animate-card-pop max-h-[94dvh] overflow-y-auto">
        {/* Header with 3D Chef & Bell Asset */}
        <div className="px-5 pt-5 pb-4 bg-gradient-to-r from-sky-500/20 via-indigo-500/15 to-amber-500/20 border-b border-white/10">
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <div className="h-14 w-14 rounded-2xl bg-[#0B162C] border border-amber-300/35 flex items-center justify-center overflow-hidden shadow-lg shadow-amber-500/15 shrink-0">
                <img src="/chef-3d.jpg" alt="Cafe Nirvana Chef 3D" className="h-full w-full object-cover" />
              </div>
              <div>
                <p className="text-[11px] font-bold tracking-widest uppercase text-sky-300">
                  24/7 Kitchen Engine
                </p>
                <h2 className="text-lg font-extrabold text-white leading-tight">
                  Instant Mobile Alerts Setup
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
            Runs in the background even when the screen is locked or the app is closed — ringing immediately for new orders, water, and waiter calls.
          </p>
        </div>

        {/* Permission Checklist */}
        <div className="p-5 space-y-2.5">
          <div className="flex items-center justify-between gap-3 rounded-2xl bg-slate-900/90 border border-white/10 px-3.5 py-3">
            <div className="flex items-center gap-3">
              <div className="h-9 w-9 rounded-xl bg-sky-500/20 text-sky-300 flex items-center justify-center shrink-0">
                <Bell className="w-4.5 h-4.5" />
              </div>
              <div>
                <p className="text-sm font-bold text-white">Lockscreen &amp; Drawer Cards</p>
                <p className="text-[11px] text-slate-400">
                  Colorful dark notification popup even when locked
                </p>
              </div>
            </div>
            <span
              className={`text-[11px] font-bold px-2.5 py-1 rounded-full ${
                localNotif === 'granted'
                  ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-400/30'
                  : 'bg-amber-500/20 text-amber-300 border border-amber-400/30'
              }`}
            >
              {localNotif === 'granted' ? 'Allowed' : 'Required'}
            </span>
          </div>

          {isNativeAndroid() && (
            <div className="flex items-center justify-between gap-3 rounded-2xl bg-slate-900/90 border border-white/10 px-3.5 py-3">
              <div className="flex items-center gap-3">
                <div className="h-9 w-9 rounded-xl bg-emerald-500/20 text-emerald-300 flex items-center justify-center shrink-0">
                  <BatteryCharging className="w-4.5 h-4.5" />
                </div>
                <div>
                  <p className="text-sm font-bold text-white">Unrestricted Background Run</p>
                  <p className="text-[11px] text-slate-400">
                    Keeps bell live 24/7 when screen is OFF or closed
                  </p>
                </div>
              </div>
              {batteryOk ? (
                <span className="text-[11px] font-bold px-2.5 py-1 rounded-full bg-emerald-500/20 text-emerald-300 border border-emerald-400/30">
                  Allowed
                </span>
              ) : (
                <button
                  type="button"
                  onClick={handleAllowBattery}
                  className="text-[11px] font-bold px-3 py-1.5 rounded-xl bg-emerald-500/25 hover:bg-emerald-500/35 text-emerald-200 border border-emerald-400/40"
                >
                  Allow
                </button>
              )}
            </div>
          )}

          <div className="flex items-center justify-between gap-3 rounded-2xl bg-slate-900/90 border border-white/10 px-3.5 py-3">
            <div className="flex items-center gap-3">
              <div className="h-9 w-9 rounded-xl bg-amber-500/20 text-amber-300 flex items-center justify-center shrink-0">
                <Volume2 className="w-4.5 h-4.5" />
              </div>
              <div>
                <p className="text-sm font-bold text-white">Kitchen Bell &amp; Drawer Test</p>
                <p className="text-[11px] text-slate-400">
                  {isNativeAndroid()
                    ? 'Fires sample drawer card + rings bell chime'
                    : 'Rings bright multi-tone brass pass bell'}
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={handleTestBellAndDrawer}
              className="text-[11px] font-bold px-3 py-1.5 rounded-xl bg-amber-400/20 hover:bg-amber-400/30 text-amber-200 border border-amber-400/40 transition active:scale-95 shrink-0"
            >
              {testedBell || localAudio ? 'Test Again' : 'Test Alert'}
            </button>
          </div>

          <div className="flex items-center justify-between gap-3 rounded-2xl bg-slate-900/90 border border-white/10 px-3.5 py-3">
            <div className="flex items-center gap-3">
              <div className="h-9 w-9 rounded-xl bg-indigo-500/20 text-indigo-300 flex items-center justify-center shrink-0">
                <Smartphone className="w-4.5 h-4.5" />
              </div>
              <div>
                <p className="text-sm font-bold text-white">Vibration Waveform</p>
                <p className="text-[11px] text-slate-400">Strong tactile buzz in pocket during rush</p>
              </div>
            </div>
            <span className="text-[11px] font-bold px-2.5 py-1 rounded-full bg-emerald-500/20 text-emerald-300 border border-emerald-400/30">
              Ready
            </span>
          </div>

          <label className="flex items-center justify-between rounded-2xl bg-slate-900/60 border border-white/10 px-3.5 py-2.5 cursor-pointer">
            <span className="text-xs font-medium text-slate-200">
              Repeat in-app bell reminder until ticket is acknowledged
            </span>
            <input
              type="checkbox"
              checked={repeatBell}
              onChange={(e) => setRepeatBell(e.target.checked)}
              className="h-4 w-4 accent-emerald-500 rounded"
            />
          </label>
        </div>

        {/* Action CTA */}
        <div className="px-5 pb-5 pt-1 flex flex-col gap-2">
          <button
            type="button"
            disabled={busy}
            onClick={handleEnableAll}
            className="w-full py-3.5 rounded-2xl bg-gradient-to-r from-emerald-400 via-emerald-500 to-teal-400 hover:brightness-105 text-slate-950 font-extrabold text-sm tracking-wide flex items-center justify-center gap-2 shadow-lg shadow-emerald-500/30 active:scale-[0.98] transition disabled:opacity-60"
          >
            <CheckCircle2 className="w-5 h-5" />
            {busy ? 'Activating Background Engine...' : 'Allow All & Start 24/7 Kitchen Bell'}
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
