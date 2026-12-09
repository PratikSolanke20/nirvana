import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Bell,
  BellRing,
  CheckCircle2,
  Droplets,
  Moon,
  Radio,
  ShieldAlert,
  SlidersHorizontal,
  Sun,
  UtensilsCrossed,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { CHEF_CONFIG } from './config';
import { ChefLicenseState, ChefPermissions, KitchenTicket } from './types';
import {
  getBellMuted,
  ringKitchenBell,
  setBellMuted,
  unlockKitchenAudio,
} from './services/bellAudio';
import {
  checkNotificationPermissionAsync,
  getNotificationPermissionState,
  pushSystemKitchenNotification,
  registerChefServiceWorker,
  requestKitchenWakeLock,
  subscribeNativeNotificationActions,
} from './services/notificationService';
import {
  acknowledgeServiceAlertRemote,
  fetchChefLicenseState,
  fetchTodayKitchenFeed,
  getLocalDateKey,
  loadCachedTicketsToday,
  markIdLocallyDone,
  parseSnapshotPayloadToTickets,
  saveCachedTicketsToday,
} from './services/chefDataService';
import {
  getNativeCachedState,
  isNativeAndroid,
  markNativeTicketDone,
  setNativeBellMuted,
  startNativeBackgroundMonitor,
  subscribeNativeFeedUpdates,
  triggerTestNativeAndroidNotification,
} from './services/nativeKitchenBridge';
import { PermissionsOnboardingModal } from './components/PermissionsOnboardingModal';
import { LiveAlertPopup } from './components/LiveAlertPopup';
import { TicketCard } from './components/TicketCard';

type FilterTab = 'all' | 'orders' | 'requests' | 'done';
type ThemeMode = 'dark' | 'light';

const SETUP_STORAGE_KEY = 'nirvana_chef_permissions_setup_v2';
const THEME_STORAGE_KEY = 'nirvana_chef_theme_v1';

export function App() {
  const [theme, setTheme] = useState<ThemeMode>(() => {
    const saved = localStorage.getItem(THEME_STORAGE_KEY);
    return saved === 'light' ? 'light' : 'dark';
  });
  const isDark = theme === 'dark';

  // Instant zero-flicker initial state from localStorage cache
  const [tickets, setTickets] = useState<KitchenTicket[]>(() => loadCachedTicketsToday());
  const [alertQueue, setAlertQueue] = useState<KitchenTicket[]>([]);
  const [filter, setFilter] = useState<FilterTab>('all');
  const [syncError, setSyncError] = useState<string | null>(null);
  const [lastSyncedAt, setLastSyncedAt] = useState<string>('');
  const [muted, setMuted] = useState<boolean>(getBellMuted());
  const [license, setLicense] = useState<ChefLicenseState>({ status: 'active', message: '' });
  const [nativeMonitorActive, setNativeMonitorActive] = useState<boolean>(isNativeAndroid());

  const [permissions, setPermissions] = useState<ChefPermissions>(() => {
    const setupDone = localStorage.getItem(SETUP_STORAGE_KEY) === 'true';
    return {
      notifications: getNotificationPermissionState(),
      audioUnlocked: isNativeAndroid(),
      vibrationSupported: typeof navigator !== 'undefined' && 'vibrate' in navigator,
      wakeLockEnabled: true,
      wakeLockActive: false,
      repeatBellEnabled: true,
      setupCompleted: setupDone,
    };
  });

  const [showOnboarding, setShowOnboarding] = useState<boolean>(
    () => localStorage.getItem(SETUP_STORAGE_KEY) !== 'true'
  );

  const knownTicketIdsRef = useRef<Set<string> | null>(null);
  const currentDayKeyRef = useRef<string>(getLocalDateKey());

  // Apply theme class directly on body for smooth full-viewport contrast
  useEffect(() => {
    document.body.classList.remove('theme-dark', 'theme-light');
    document.body.classList.add(isDark ? 'theme-dark' : 'theme-light');
    localStorage.setItem(THEME_STORAGE_KEY, theme);
  }, [theme, isDark]);

  // Seed initial known IDs from cached tickets so opening the app never triggers duplicate alerts
  useEffect(() => {
    if (tickets.length > 0 && knownTicketIdsRef.current === null) {
      knownTicketIdsRef.current = new Set(tickets.map((t) => t.id));
    }
  }, [tickets]);

  // Unlock browser audio cleanly on first gesture
  useEffect(() => {
    const handleFirstTap = async () => {
      if (permissions.audioUnlocked) return;
      const unlocked = await unlockKitchenAudio();
      let wakeOk = permissions.wakeLockActive;
      if (permissions.wakeLockEnabled && !wakeOk) {
        wakeOk = await requestKitchenWakeLock();
      }
      if (unlocked || wakeOk) {
        setPermissions((prev) => ({
          ...prev,
          audioUnlocked: unlocked || prev.audioUnlocked,
          wakeLockActive: wakeOk,
        }));
      }
    };
    window.addEventListener('pointerdown', handleFirstTap, { passive: true });
    return () => window.removeEventListener('pointerdown', handleFirstTap);
  }, [permissions.audioUnlocked, permissions.wakeLockEnabled, permissions.wakeLockActive]);

  const applyIncomingFeed = useCallback((feed: KitchenTicket[], triggerEffects: boolean) => {
    setTickets(feed);
    saveCachedTicketsToday(feed);
    setSyncError(null);
    setLastSyncedAt(
      new Date().toLocaleTimeString('en-IN', {
        hour: '2-digit',
        minute: '2-digit',
        second: '2-digit',
      })
    );

    if (knownTicketIdsRef.current === null) {
      knownTicketIdsRef.current = new Set(feed.map((item) => item.id));
      return;
    }

    const freshArrivals = feed.filter(
      (item) => !item.done && !knownTicketIdsRef.current!.has(item.id)
    );
    feed.forEach((item) => knownTicketIdsRef.current!.add(item.id));

    if (freshArrivals.length > 0) {
      setAlertQueue((prev) => {
        const existing = new Set(prev.map((x) => x.id));
        const uniqueNew = freshArrivals.filter((x) => !existing.has(x.id));
        return [...uniqueNew, ...prev];
      });

      if (triggerEffects) {
        const primary = freshArrivals[0];
        ringKitchenBell(primary.kind);
        // On Native Android APK, KitchenMonitorService handles the rich dark-navy system drawer notification
        if (!isNativeAndroid()) {
          for (const ticket of freshArrivals) {
            pushSystemKitchenNotification(ticket);
          }
        }
      }
    }
  }, []);

  // Hydrate immediately from Native Android Service cache & listen for 24/7 background updates
  useEffect(() => {
    registerChefServiceWorker();
    checkNotificationPermissionAsync().then((notif) => {
      setPermissions((prev) => ({ ...prev, notifications: notif }));
    });

    if (isNativeAndroid()) {
      startNativeBackgroundMonitor().then(setNativeMonitorActive);
      getNativeCachedState().then((nativeState) => {
        if (!nativeState) return;
        if (typeof nativeState.muted === 'boolean') {
          setMuted(nativeState.muted);
          setBellMuted(nativeState.muted);
        }
        setNativeMonitorActive(Boolean(nativeState.monitorRunning));
        if (nativeState.feedJson) {
          try {
            const parsed = JSON.parse(nativeState.feedJson);
            const list = parseSnapshotPayloadToTickets(parsed, nativeState.doneIds || []);
            if (list.length > 0) {
              applyIncomingFeed(list, false);
            }
          } catch {
            // Ignore malformed native cache
          }
        }
      });
    }

    let cleanupNativeUpdates: (() => void) | undefined;
    subscribeNativeFeedUpdates((nativeState) => {
      if (nativeState?.feedJson) {
        try {
          const parsed = JSON.parse(nativeState.feedJson);
          const list = parseSnapshotPayloadToTickets(parsed, nativeState.doneIds || []);
          applyIncomingFeed(list, true);
        } catch {
          // Ignore malformed payload
        }
      }
    }).then((fn) => {
      cleanupNativeUpdates = fn;
    });

    const handleVisibility = async () => {
      if (document.visibilityState === 'visible') {
        if (permissions.wakeLockEnabled) {
          const active = await requestKitchenWakeLock();
          setPermissions((prev) => ({ ...prev, wakeLockActive: active }));
        }
      }
    };
    document.addEventListener('visibilitychange', handleVisibility);
    return () => {
      cleanupNativeUpdates?.();
      document.removeEventListener('visibilitychange', handleVisibility);
    };
  }, [permissions.wakeLockEnabled, applyIncomingFeed]);

  const handleMarkDone = useCallback(async (ticket: KitchenTicket) => {
    setTickets((prev) => {
      const updated = prev.map((t) => (t.id === ticket.id ? { ...t, done: true } : t));
      saveCachedTicketsToday(updated);
      return updated;
    });
    setAlertQueue((prev) => prev.filter((t) => t.id !== ticket.id));

    await markNativeTicketDone(ticket.id, ticket.kind);

    if (ticket.kind === 'order') {
      markIdLocallyDone('order', ticket.id);
    } else {
      await acknowledgeServiceAlertRemote(ticket.id);
    }
  }, []);

  const handleDismissPopup = useCallback((ticket: KitchenTicket) => {
    setAlertQueue((prev) => prev.filter((t) => t.id !== ticket.id));
  }, []);

  // Notification button listeners (both Native LocalNotifications & PWA Service Worker)
  useEffect(() => {
    let cleanupNative: (() => void) | undefined;
    subscribeNativeNotificationActions((actionId, ticketId) => {
      const matched = tickets.find((t) => t.id === ticketId);
      if (!matched) return;
      if (actionId === 'mark-done') {
        handleMarkDone(matched);
      } else if (actionId === 'dismiss') {
        handleDismissPopup(matched);
      }
    }).then((fn) => {
      cleanupNative = fn;
    });

    if (!('serviceWorker' in navigator)) {
      return () => cleanupNative?.();
    }
    const onSwMessage = (event: MessageEvent) => {
      const msg = event.data as {
        type?: string;
        action?: string;
        payload?: { ticketId?: string };
      };
      if (msg?.type !== 'CHEF_NOTIFICATION_ACTION' || !msg.payload?.ticketId) return;
      const matched = tickets.find((t) => t.id === msg.payload?.ticketId);
      if (!matched) return;
      if (msg.action === 'mark-done') {
        handleMarkDone(matched);
      } else if (msg.action === 'dismiss') {
        handleDismissPopup(matched);
      }
    };
    navigator.serviceWorker.addEventListener('message', onSwMessage);
    return () => {
      cleanupNative?.();
      navigator.serviceWorker.removeEventListener('message', onSwMessage);
    };
  }, [tickets, handleMarkDone, handleDismissPopup]);

  // Continuous background network sync (silent, zero flicker)
  const syncFeed = useCallback(async () => {
    try {
      const todayKey = getLocalDateKey();
      if (currentDayKeyRef.current !== todayKey) {
        currentDayKeyRef.current = todayKey;
        knownTicketIdsRef.current = null;
        setAlertQueue([]);
      }

      const nativeState = await getNativeCachedState();
      const feed = await fetchTodayKitchenFeed(nativeState?.doneIds || []);
      applyIncomingFeed(feed, true);
    } catch (err) {
      setSyncError(err instanceof Error ? err.message : 'Unable to reach kitchen feed.');
    }
  }, [applyIncomingFeed]);

  useEffect(() => {
    syncFeed();
    const timer = window.setInterval(syncFeed, CHEF_CONFIG.pollIntervalMs);
    const onFocusOrVisible = () => {
      if (document.visibilityState === 'visible') syncFeed();
    };
    document.addEventListener('visibilitychange', onFocusOrVisible);
    window.addEventListener('focus', syncFeed);
    return () => {
      window.clearInterval(timer);
      document.removeEventListener('visibilitychange', onFocusOrVisible);
      window.removeEventListener('focus', syncFeed);
    };
  }, [syncFeed]);

  // Repeat bell reminder while alert popup stays unacknowledged
  useEffect(() => {
    if (alertQueue.length === 0 || muted || !permissions.repeatBellEnabled) return;
    const repeater = window.setInterval(() => {
      ringKitchenBell(alertQueue[0].kind);
    }, CHEF_CONFIG.reminderRepeatMs);
    return () => window.clearInterval(repeater);
  }, [alertQueue, muted, permissions.repeatBellEnabled]);

  useEffect(() => {
    fetchChefLicenseState().then(setLicense);
  }, []);

  const handleToggleMute = async () => {
    const next = !muted;
    setMuted(next);
    setBellMuted(next);
    await setNativeBellMuted(next);
    if (!next) {
      await unlockKitchenAudio();
      await ringKitchenBell('water');
      setPermissions((prev) => ({ ...prev, audioUnlocked: true }));
    }
  };

  const handleToggleTheme = () => {
    setTheme((prev) => (prev === 'dark' ? 'light' : 'dark'));
  };

  const handleOnboardingComplete = (updated: Partial<ChefPermissions>) => {
    localStorage.setItem(SETUP_STORAGE_KEY, 'true');
    setPermissions((prev) => ({ ...prev, ...updated, setupCompleted: true }));
    setShowOnboarding(false);
  };

  const pendingOrdersCount = useMemo(
    () => tickets.filter((t) => !t.done && t.kind === 'order').length,
    [tickets]
  );
  const pendingServiceCount = useMemo(
    () => tickets.filter((t) => !t.done && (t.kind === 'water' || t.kind === 'waiter')).length,
    [tickets]
  );
  const completedCount = useMemo(() => tickets.filter((t) => t.done).length, [tickets]);

  const visibleTickets = useMemo(() => {
    return tickets.filter((t) => {
      if (filter === 'orders') return t.kind === 'order' && !t.done;
      if (filter === 'requests') return (t.kind === 'water' || t.kind === 'waiter') && !t.done;
      if (filter === 'done') return t.done;
      return true;
    });
  }, [tickets, filter]);

  if (license.status === 'suspended') {
    return (
      <div className="min-h-dvh flex items-center justify-center p-5 bg-slate-950 text-white">
        <div className="max-w-md w-full rounded-3xl bg-slate-900 border border-rose-500/40 p-6 text-center space-y-3">
          <ShieldAlert className="w-12 h-12 text-rose-400 mx-auto" />
          <h1 className="text-xl font-extrabold">Kitchen Alerts Paused</h1>
          <p className="text-sm text-slate-300">
            {license.message || 'Cafe Nirvana software service is currently suspended.'}
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-dvh pb-12">
      {/* High-impact Colorful In-App Alert Popup */}
      <LiveAlertPopup
        queue={alertQueue}
        onMarkDone={handleMarkDone}
        onDismiss={handleDismissPopup}
        onSilenceBell={handleToggleMute}
        isMuted={muted}
      />

      {/* First-Launch Permission Wizard */}
      {showOnboarding && (
        <PermissionsOnboardingModal
          permissions={permissions}
          onComplete={handleOnboardingComplete}
          onClose={() => setShowOnboarding(false)}
          isRevisit={permissions.setupCompleted}
        />
      )}

      {/* Top Sticky Chef Bar with Real Dark / Light Mode Trigger */}
      <header
        className={`sticky top-0 z-30 backdrop-blur-xl border-b transition-colors ${
          isDark
            ? 'bg-[#070E1E]/88 border-white/10'
            : 'bg-white/85 border-slate-200/80'
        }`}
      >
        <div className="max-w-3xl mx-auto px-4 py-3 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="h-11 w-11 rounded-2xl bg-[#0B162C] border border-amber-300/30 p-0.5 flex items-center justify-center shrink-0 shadow-md overflow-hidden">
              <img src="/chef-3d.jpg" alt="Cafe Nirvana Chef" className="h-full w-full rounded-xl object-cover" />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <h1
                  className={`text-base sm:text-lg font-extrabold truncate ${
                    isDark ? 'text-white' : 'text-slate-900'
                  }`}
                >
                  {CHEF_CONFIG.cafeName}
                </h1>
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-500/20 border border-emerald-400/35 text-emerald-400 text-[10px] font-extrabold uppercase tracking-wider shrink-0">
                  <span className="h-1.5 w-1.5 rounded-full bg-emerald-400 animate-ping" />
                  Live
                </span>
              </div>
              <p className={`text-[11px] font-medium truncate ${isDark ? 'text-slate-400' : 'text-slate-500'}`}>
                {lastSyncedAt ? `Auto-synced ${lastSyncedAt}` : 'Connected in background'}
              </p>
            </div>
          </div>

          {/* Controls: Bell Mute | Dark/Light Theme Toggle | Setup Permissions */}
          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={handleToggleMute}
              title={muted ? 'Unmute Kitchen Bell' : 'Mute Kitchen Bell'}
              className={`h-9 px-2.5 rounded-xl border text-xs font-bold inline-flex items-center gap-1.5 transition active:scale-95 ${
                muted
                  ? 'bg-rose-500/15 border-rose-400/40 text-rose-400'
                  : isDark
                    ? 'bg-amber-500/20 border-amber-400/35 text-amber-300'
                    : 'bg-amber-50 border-amber-200 text-amber-800'
              }`}
            >
              {muted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
              <span className="hidden sm:inline">{muted ? 'Muted' : 'Bell On'}</span>
            </button>

            <button
              type="button"
              onClick={handleToggleTheme}
              aria-label="Toggle Dark or Light Mode"
              title={isDark ? 'Switch to Light Mode' : 'Switch to Dark Mode'}
              className={`h-9 px-2.5 rounded-xl border text-xs font-bold inline-flex items-center gap-1.5 transition active:scale-95 ${
                isDark
                  ? 'bg-indigo-500/20 border-indigo-400/40 text-sky-300 hover:bg-indigo-500/30'
                  : 'bg-slate-900 border-slate-800 text-amber-300 hover:bg-slate-800'
              }`}
            >
              {isDark ? <Sun className="w-4 h-4 text-amber-300" /> : <Moon className="w-4 h-4 text-sky-300" />}
              <span className="hidden sm:inline">{isDark ? 'Light' : 'Dark'}</span>
            </button>

            <button
              type="button"
              onClick={() => setShowOnboarding(true)}
              title="Background & Bell Permissions"
              className={`h-9 w-9 rounded-xl border inline-flex items-center justify-center transition active:scale-95 ${
                isDark
                  ? 'bg-slate-900 border-white/15 text-slate-200 hover:bg-slate-800'
                  : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-50'
              }`}
            >
              <SlidersHorizontal className="w-4 h-4" />
            </button>
          </div>
        </div>
      </header>

      <main className="max-w-3xl mx-auto px-4 pt-4 space-y-4">
        {license.status === 'warning' && license.message && (
          <div className="rounded-2xl bg-amber-500/15 border border-amber-400/40 px-4 py-2.5 text-xs font-semibold text-amber-300">
            Notice: {license.message}
          </div>
        )}

        {/* 3D Hero Status Banner */}
        <section
          className={`rounded-3xl border p-4 flex items-center justify-between gap-3 overflow-hidden relative ${
            isDark
              ? 'bg-gradient-to-r from-[#0E1C36] via-[#102347] to-[#172554] border-sky-400/25 shadow-xl shadow-slate-950/60'
              : 'bg-gradient-to-r from-[#0F172A] via-[#1E293B] to-[#1E3A5F] border-slate-800 text-white shadow-lg shadow-indigo-500/15'
          }`}
        >
          <div className="flex items-center gap-3.5 min-w-0">
            <img
              src="/chef-3d.jpg"
              alt="3D Kitchen Bell"
              className="h-14 w-14 rounded-2xl object-cover border border-amber-300/40 shadow-md shrink-0"
            />
            <div className="min-w-0">
              <div className="inline-flex items-center gap-1.5 text-[11px] font-extrabold uppercase tracking-wider text-emerald-300">
                <Radio className="w-3.5 h-3.5 animate-pulse" />
                {nativeMonitorActive
                  ? '24/7 Background Bell Engine Active'
                  : 'Real-Time Kitchen Auto-Sync'}
              </div>
              <h2 className="text-sm sm:text-base font-extrabold text-white leading-snug mt-0.5">
                Instant Table Order, Water &amp; Waiter Alerts
              </h2>
              <p className="text-[11px] text-slate-300 truncate">
                Auto-updates without pressing refresh — rings even away from counter
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={async () => {
              await unlockKitchenAudio();
              setPermissions((prev) => ({ ...prev, audioUnlocked: true }));
              if (isNativeAndroid()) {
                await triggerTestNativeAndroidNotification();
              } else {
                await ringKitchenBell('order');
              }
            }}
            className="shrink-0 px-3.5 py-2.5 rounded-2xl bg-gradient-to-r from-amber-400 to-orange-400 hover:brightness-105 text-slate-950 text-xs font-extrabold inline-flex items-center gap-1.5 shadow-lg shadow-amber-500/25 active:scale-95 transition"
          >
            <Bell className="w-4 h-4" />
            <span className="hidden sm:inline">Test Bell</span>
            <span className="sm:hidden">Ring</span>
          </button>
        </section>

        {/* Browser Audio Reminder on Web PWA only */}
        {!permissions.audioUnlocked && !muted && !showOnboarding && !isNativeAndroid() && (
          <button
            type="button"
            onClick={async () => {
              const ok = await unlockKitchenAudio();
              await ringKitchenBell('water');
              setPermissions((prev) => ({ ...prev, audioUnlocked: ok }));
            }}
            className="w-full rounded-2xl bg-gradient-to-r from-indigo-600 to-sky-600 text-white px-4 py-3 flex items-center justify-between gap-3 shadow-md shadow-sky-500/20 active:scale-[0.99] transition"
          >
            <div className="flex items-center gap-2.5 text-left">
              <BellRing className="w-5 h-5 shrink-0 animate-bell-swing" />
              <div>
                <p className="text-xs sm:text-sm font-extrabold">
                  Tap once to arm loud Kitchen Bell sound
                </p>
                <p className="text-[11px] text-sky-100">
                  Mobile browsers require one tap before automatic chimes
                </p>
              </div>
            </div>
            <span className="shrink-0 px-3 py-1 rounded-xl bg-white text-indigo-700 text-xs font-extrabold">
              Arm Bell
            </span>
          </button>
        )}

        {syncError && (
          <div className="rounded-2xl bg-rose-500/15 border border-rose-400/40 px-4 py-3 text-xs font-semibold text-rose-300">
            {syncError} — retrying automatically in background.
          </div>
        )}

        {/* Today's Kitchen Metrics */}
        <section className="grid grid-cols-3 gap-2.5 sm:gap-3">
          <div
            className={`rounded-2xl border p-3.5 shadow-sm ${
              isDark
                ? 'bg-[#0B162C]/90 border-indigo-500/35'
                : 'bg-white/95 border-indigo-200/80'
            }`}
          >
            <div className="flex items-center justify-between text-indigo-400 mb-1">
              <span className="text-[11px] font-bold uppercase tracking-wider">Orders</span>
              <UtensilsCrossed className="w-4 h-4" />
            </div>
            <p className={`text-2xl font-extrabold tabular-nums ${isDark ? 'text-white' : 'text-slate-900'}`}>
              {pendingOrdersCount}
            </p>
            <p className={`text-[11px] font-medium ${isDark ? 'text-slate-400' : 'text-slate-500'}`}>
              To Prepare
            </p>
          </div>

          <div
            className={`rounded-2xl border p-3.5 shadow-sm ${
              isDark
                ? 'bg-[#0B162C]/90 border-sky-500/35'
                : 'bg-white/95 border-sky-200/80'
            }`}
          >
            <div className="flex items-center justify-between text-sky-400 mb-1">
              <span className="text-[11px] font-bold uppercase tracking-wider">Service</span>
              <Droplets className="w-4 h-4" />
            </div>
            <p className={`text-2xl font-extrabold tabular-nums ${isDark ? 'text-white' : 'text-slate-900'}`}>
              {pendingServiceCount}
            </p>
            <p className={`text-[11px] font-medium ${isDark ? 'text-slate-400' : 'text-slate-500'}`}>
              Water / Waiter
            </p>
          </div>

          <div
            className={`rounded-2xl border p-3.5 shadow-sm ${
              isDark
                ? 'bg-[#0B162C]/90 border-emerald-500/35'
                : 'bg-white/95 border-emerald-200/80'
            }`}
          >
            <div className="flex items-center justify-between text-emerald-400 mb-1">
              <span className="text-[11px] font-bold uppercase tracking-wider">Done</span>
              <CheckCircle2 className="w-4 h-4" />
            </div>
            <p className={`text-2xl font-extrabold tabular-nums ${isDark ? 'text-white' : 'text-slate-900'}`}>
              {completedCount}
            </p>
            <p className={`text-[11px] font-medium ${isDark ? 'text-slate-400' : 'text-slate-500'}`}>
              Served Today
            </p>
          </div>
        </section>

        {/* Filter Bar */}
        <section className="flex items-center gap-1.5 overflow-x-auto pb-1">
          {(
            [
              { id: 'all', label: `All Today (${tickets.length})` },
              { id: 'orders', label: `Pending Orders (${pendingOrdersCount})` },
              { id: 'requests', label: `Water & Waiter (${pendingServiceCount})` },
              { id: 'done', label: `Completed (${completedCount})` },
            ] as const
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setFilter(tab.id)}
              className={`px-3.5 py-2 rounded-2xl text-xs font-extrabold whitespace-nowrap transition ${
                filter === tab.id
                  ? isDark
                    ? 'bg-sky-400 text-slate-950 shadow-md shadow-sky-500/25'
                    : 'bg-slate-900 text-white shadow-sm'
                  : isDark
                    ? 'bg-slate-900/90 text-slate-300 border border-white/10 hover:bg-slate-800'
                    : 'bg-white/90 text-slate-600 border border-slate-200 hover:bg-white'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </section>

        {/* Kitchen Tickets List (Never blanks out into a loading spinner!) */}
        <section className="space-y-3">
          {visibleTickets.length === 0 ? (
            <div
              className={`rounded-3xl border p-8 text-center space-y-3 shadow-sm ${
                isDark
                  ? 'bg-[#0B162C]/85 border-white/10'
                  : 'bg-white/90 border-slate-200/80'
              }`}
            >
              <img
                src="/chef-3d.jpg"
                alt="Cafe Nirvana Kitchen Ready"
                className="h-20 w-20 rounded-3xl object-cover mx-auto border border-amber-300/35 shadow-lg"
              />
              <h2 className={`text-base font-extrabold ${isDark ? 'text-white' : 'text-slate-900'}`}>
                All Clear in the Kitchen
              </h2>
              <p
                className={`text-xs max-w-xs mx-auto leading-relaxed ${
                  isDark ? 'text-slate-400' : 'text-slate-500'
                }`}
              >
                Live background monitor is active. New food orders, water calls, and waiter requests will ring and appear automatically right here.
              </p>
            </div>
          ) : (
            visibleTickets.map((ticket) => (
              <TicketCard
                key={`${ticket.kind}-${ticket.id}`}
                ticket={ticket}
                isDark={isDark}
                onMarkDone={handleMarkDone}
              />
            ))
          )}
        </section>
      </main>
    </div>
  );
}

export default App;
