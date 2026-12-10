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
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-[#1C1B29]/50 backdrop-blur-md p-3 sm:p-5">
      <div className="w-full max-w-md rounded-3xl bg-white/95 text-[#1C1B29] border border-white shadow-2xl overflow-hidden animate-card-pop max-h-[94dvh] overflow-y-auto">
        {/* Clean Admin-Matched Header with Official Cafe Nirvana Logo */}
        <div className="px-5 pt-5 pb-4 bg-gradient-to-r from-[#E9E8F8] via-[#F5F4FC] to-[#FDF0EB] border-b border-[#E9E8F8]">
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <div className="h-12 w-12 rounded-2xl bg-white border border-[#E9E8F8] flex items-center justify-center p-1.5 shadow-sm shrink-0">
                <img src="/logo.png" alt="Cafe Nirvana" className="h-full w-full object-contain" />
              </div>
              <div>
                <p className="text-[11px] font-bold tracking-wider uppercase text-[#E07A4D]">
                  Cafe Nirvana Kitchen
                </p>
                <h2 className="text-lg font-extrabold text-[#1C1B29] leading-tight">
                  Kitchen Alert Permissions
                </h2>
              </div>
            </div>
            {isRevisit && onClose && (
              <button
                type="button"
                onClick={onClose}
                className="text-xs font-bold text-[#4D4B63] hover:text-[#1C1B29] px-3 py-1.5 rounded-full bg-white border border-[#E9E8F8] cursor-pointer"
              >
                Close
              </button>
            )}
          </div>
          <p className="mt-2.5 text-xs text-[#4D4B63] leading-relaxed">
            Allow notifications and background mode so kitchen orders, water requests, and waiter calls ring instantly even if the screen is locked.
          </p>
        </div>

        {/* Permission Checklist */}
        <div className="p-5 space-y-2.5">
          <div className="flex items-center justify-between gap-3 rounded-2xl bg-[#F5F4FC] border border-[#E9E8F8] px-3.5 py-3">
            <div className="flex items-center gap-3">
              <div className="h-9 w-9 rounded-xl bg-[#8DB9F0]/25 text-[#1E40AF] flex items-center justify-center shrink-0">
                <Bell className="w-4 h-4" />
              </div>
              <div>
                <p className="text-sm font-bold text-[#1C1B29]">Mobile Notifications</p>
                <p className="text-[11px] text-[#7B7894]">Alerts on lockscreen &amp; drawer</p>
              </div>
            </div>
            <span
              className={`text-[11px] font-bold px-2.5 py-1 rounded-full ${
                localNotif === 'granted'
                  ? 'bg-emerald-100 text-emerald-800'
                  : 'bg-amber-100 text-amber-800'
              }`}
            >
              {localNotif === 'granted' ? 'Allowed' : 'Required'}
            </span>
          </div>

          {isNativeAndroid() && (
            <div className="flex items-center justify-between gap-3 rounded-2xl bg-[#F5F4FC] border border-[#E9E8F8] px-3.5 py-3">
              <div className="flex items-center gap-3">
                <div className="h-9 w-9 rounded-xl bg-emerald-100 text-emerald-700 flex items-center justify-center shrink-0">
                  <BatteryCharging className="w-4 h-4" />
                </div>
                <div>
                  <p className="text-sm font-bold text-[#1C1B29]">Background Running</p>
                  <p className="text-[11px] text-[#7B7894]">Works when app is closed or locked</p>
                </div>
              </div>
              {batteryOk ? (
                <span className="text-[11px] font-bold px-2.5 py-1 rounded-full bg-emerald-100 text-emerald-800">
                  Allowed
                </span>
              ) : (
                <button
                  type="button"
                  onClick={handleAllowBattery}
                  className="text-[11px] font-bold px-3 py-1 rounded-full bg-[#1C1B29] text-white cursor-pointer"
                >
                  Allow
                </button>
              )}
            </div>
          )}

          <div className="flex items-center justify-between gap-3 rounded-2xl bg-[#F5F4FC] border border-[#E9E8F8] px-3.5 py-3">
            <div className="flex items-center gap-3">
              <div className="h-9 w-9 rounded-xl bg-[#F5B69E]/35 text-[#9A3412] flex items-center justify-center shrink-0">
                <Volume2 className="w-4 h-4" />
              </div>
              <div>
                <p className="text-sm font-bold text-[#1C1B29]">Kitchen Bell Chime</p>
                <p className="text-[11px] text-[#7B7894]">Test bell &amp; Android notification</p>
              </div>
            </div>
            <button
              type="button"
              onClick={handleTestBellAndDrawer}
              className="text-[11px] font-bold px-3 py-1.5 rounded-full bg-white border border-[#E9E8F8] hover:bg-[#E9E8F8] text-[#1C1B29] transition active:scale-95 shrink-0 cursor-pointer"
            >
              {testedBell || localAudio ? 'Test Again' : 'Test Alert'}
            </button>
          </div>

          <div className="flex items-center justify-between gap-3 rounded-2xl bg-[#F5F4FC] border border-[#E9E8F8] px-3.5 py-3">
            <div className="flex items-center gap-3">
              <div className="h-9 w-9 rounded-xl bg-[#E9E8F8] text-[#4D4B63] flex items-center justify-center shrink-0">
                <Smartphone className="w-4 h-4" />
              </div>
              <div>
                <p className="text-sm font-bold text-[#1C1B29]">Haptic Vibration</p>
                <p className="text-[11px] text-[#7B7894]">Vibrates on every incoming order</p>
              </div>
            </div>
            <span className="text-[11px] font-bold px-2.5 py-1 rounded-full bg-emerald-100 text-emerald-800">
              Ready
            </span>
          </div>

          <label className="flex items-center justify-between rounded-2xl bg-white border border-[#E9E8F8] px-3.5 py-2.5 cursor-pointer">
            <span className="text-xs font-semibold text-[#4D4B63]">
              Repeat chime until ticket is acknowledged
            </span>
            <input
              type="checkbox"
              checked={repeatBell}
              onChange={(e) => setRepeatBell(e.target.checked)}
              className="h-4 w-4 accent-[#1C1B29] rounded"
            />
          </label>
        </div>

        {/* Action CTA */}
        <div className="px-5 pb-5 pt-1 flex flex-col gap-2">
          <button
            type="button"
            disabled={busy}
            onClick={handleEnableAll}
            className="w-full py-3.5 rounded-full bg-gradient-to-r from-[#1C1B29] to-[#34324A] text-white font-bold text-sm tracking-wide flex items-center justify-center gap-2 shadow-lg hover:shadow-xl active:scale-[0.98] transition disabled:opacity-60 cursor-pointer"
          >
            <CheckCircle2 className="w-4 h-4 text-emerald-400" />
            {busy ? 'Activating...' : 'Allow All & Start Kitchen Live'}
          </button>
          <div className="flex items-center justify-center gap-1.5 text-[11px] text-[#7B7894] pt-1">
            <ShieldCheck className="w-3.5 h-3.5 text-[#8DB9F0]" />
            <span>Chef Kitchen Only — Admin &amp; Billing are hidden</span>
          </div>
        </div>
      </div>
    </div>
  );
};
