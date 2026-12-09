import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Bell,
  BellRing,
  CheckCircle2,
  ChefHat,
  Droplets,
  RefreshCw,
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
  isWakeLockCurrentlyActive,
  pushSystemKitchenNotification,
  registerChefServiceWorker,
  releaseKitchenWakeLock,
  requestKitchenWakeLock,
  subscribeNativeNotificationActions,
} from './services/notificationService';
import {
  acknowledgeServiceAlertRemote,
  fetchChefLicenseState,
  fetchTodayKitchenFeed,
  getLocalDateKey,
  markIdLocallyDone,
} from './services/chefDataService';
import { PermissionsOnboardingModal } from './components/PermissionsOnboardingModal';
import { LiveAlertPopup } from './components/LiveAlertPopup';
import { TicketCard } from './components/TicketCard';

type FilterTab = 'all' | 'orders' | 'requests' | 'done';

const SETUP_STORAGE_KEY = 'nirvana_chef_permissions_setup_v1';

export function App() {
  const [tickets, setTickets] = useState<KitchenTicket[]>([]);
  const [alertQueue, setAlertQueue] = useState<KitchenTicket[]>([]);
  const [filter, setFilter] = useState<FilterTab>('all');
  const [loading, setLoading] = useState(true);
  const [syncError, setSyncError] = useState<string | null>(null);
  const [lastSyncedAt, setLastSyncedAt] = useState<string>('');
  const [muted, setMuted] = useState<boolean>(getBellMuted());
  const [license, setLicense] = useState<ChefLicenseState>({ status: 'active', message: '' });

  const [permissions, setPermissions] = useState<ChefPermissions>(() => {
    const setupDone = localStorage.getItem(SETUP_STORAGE_KEY) === 'true';
    return {
      notifications: getNotificationPermissionState(),
      audioUnlocked: false,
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

  // Unlock browser audio automatically on any user gesture after page reload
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

  // Register Service Worker / Native channel & sync notification permissions
  useEffect(() => {
    registerChefServiceWorker();
    checkNotificationPermissionAsync().then((notif) => {
      setPermissions((prev) => ({ ...prev, notifications: notif }));
    });
    const handleVisibility = async () => {
      if (document.visibilityState === 'visible' && permissions.wakeLockEnabled) {
        const active = await requestKitchenWakeLock();
        setPermissions((prev) => ({ ...prev, wakeLockActive: active }));
      }
    };
    document.addEventListener('visibilitychange', handleVisibility);
    return () => document.removeEventListener('visibilitychange', handleVisibility);
  }, [permissions.wakeLockEnabled]);

  // Listen for notification action button clicks from sw.js
  const handleMarkDone = useCallback(async (ticket: KitchenTicket) => {
    setTickets((prev) => prev.map((t) => (t.id === ticket.id ? { ...t, done: true } : t)));
    setAlertQueue((prev) => prev.filter((t) => t.id !== ticket.id));

    if (ticket.kind === 'order') {
      markIdLocallyDone('order', ticket.id);
    } else {
      await acknowledgeServiceAlertRemote(ticket.id);
    }
  }, []);

  const handleDismissPopup = useCallback((ticket: KitchenTicket) => {
    setAlertQueue((prev) => prev.filter((t) => t.id !== ticket.id));
  }, []);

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

  // Fetch today's feed & trigger bell + OS notification + popup card for new arrivals
  const syncFeed = useCallback(async () => {
    try {
      const todayKey = getLocalDateKey();
      if (currentDayKeyRef.current !== todayKey) {
        currentDayKeyRef.current = todayKey;
        knownTicketIdsRef.current = null;
        setAlertQueue([]);
      }

      const feed = await fetchTodayKitchenFeed();
      setTickets(feed);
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
      } else {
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

          // Ring the loudest / highest priority chime once for the burst & dispatch OS notifications
          const primary = freshArrivals[0];
          ringKitchenBell(primary.kind);
          for (const ticket of freshArrivals) {
            pushSystemKitchenNotification(ticket);
          }
        }
      }
    } catch (err) {
      setSyncError(err instanceof Error ? err.message : 'Unable to reach kitchen feed.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    syncFeed();
    const timer = window.setInterval(syncFeed, CHEF_CONFIG.pollIntervalMs);
    return () => window.clearInterval(timer);
  }, [syncFeed]);

  // Repeat bell reminder while alert popup remains unacknowledged
  useEffect(() => {
    if (alertQueue.length === 0 || muted || !permissions.repeatBellEnabled) return;
    const repeater = window.setInterval(() => {
      ringKitchenBell(alertQueue[0].kind);
    }, CHEF_CONFIG.reminderRepeatMs);
    return () => window.clearInterval(repeater);
  }, [alertQueue, muted, permissions.repeatBellEnabled]);

  // License check
  useEffect(() => {
    fetchChefLicenseState().then(setLicense);
  }, []);

  const handleToggleMute = async () => {
    const next = !muted;
    setMuted(next);
    setBellMuted(next);
    if (!next) {
      await unlockKitchenAudio();
      await ringKitchenBell('water');
      setPermissions((prev) => ({ ...prev, audioUnlocked: true }));
    }
  };

  const handleToggleWakeLock = async () => {
    if (permissions.wakeLockActive || isWakeLockCurrentlyActive()) {
      await releaseKitchenWakeLock();
      setPermissions((prev) => ({ ...prev, wakeLockEnabled: false, wakeLockActive: false }));
    } else {
      const active = await requestKitchenWakeLock();
      setPermissions((prev) => ({ ...prev, wakeLockEnabled: true, wakeLockActive: active }));
    }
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
    <div className="min-h-dvh pb-10">
      {/* High-impact Colorful Notification Popup */}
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

      {/* Top Sticky Chef Bar */}
      <header className="sticky top-0 z-30 bg-white/85 backdrop-blur-xl border-b border-slate-200/80">
        <div className="max-w-3xl mx-auto px-4 py-3 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="h-10 w-10 rounded-2xl bg-slate-900 p-1.5 flex items-center justify-center shrink-0 shadow-sm">
              <img src="/logo.png" alt="Cafe Nirvana" className="h-full w-full object-contain" />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <h1 className="text-base sm:text-lg font-extrabold text-slate-900 truncate">
                  {CHEF_CONFIG.cafeName}
                </h1>
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 text-[10px] font-extrabold uppercase tracking-wider shrink-0">
                  <span className="h-1.5 w-1.5 rounded-full bg-emerald-500 animate-ping" />
                  Chef Live
                </span>
              </div>
              <p className="text-[11px] font-medium text-slate-500 truncate">
                {lastSyncedAt ? `Synced ${lastSyncedAt}` : 'Connecting to kitchen feed...'}
              </p>
            </div>
          </div>

          {/* Chef Action Controls */}
          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={handleToggleMute}
              title={muted ? 'Unmute Kitchen Bell' : 'Mute Kitchen Bell'}
              className={`h-9 px-2.5 rounded-xl border text-xs font-bold inline-flex items-center gap-1.5 transition active:scale-95 ${
                muted
                  ? 'bg-rose-50 border-rose-200 text-rose-700'
                  : 'bg-amber-50 border-amber-200 text-amber-800'
              }`}
            >
              {muted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
              <span className="hidden sm:inline">{muted ? 'Muted' : 'Bell On'}</span>
            </button>

            <button
              type="button"
              onClick={handleToggleWakeLock}
              title="Keep Screen Awake"
              className={`h-9 w-9 rounded-xl border inline-flex items-center justify-center transition active:scale-95 ${
                permissions.wakeLockActive
                  ? 'bg-emerald-50 border-emerald-200 text-emerald-700'
                  : 'bg-slate-50 border-slate-200 text-slate-500'
              }`}
            >
              <Sun className="w-4 h-4" />
            </button>

            <button
              type="button"
              onClick={() => setShowOnboarding(true)}
              title="Permissions & Bell Setup"
              className="h-9 w-9 rounded-xl border border-slate-200 bg-white text-slate-700 hover:bg-slate-50 inline-flex items-center justify-center transition active:scale-95"
            >
              <SlidersHorizontal className="w-4 h-4" />
            </button>

            <button
              type="button"
              onClick={() => syncFeed()}
              title="Refresh Now"
              className="h-9 w-9 rounded-xl border border-slate-200 bg-slate-900 text-white hover:bg-slate-800 inline-flex items-center justify-center transition active:scale-95"
            >
              <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
            </button>
          </div>
        </div>
      </header>

      <main className="max-w-3xl mx-auto px-4 pt-4 space-y-4">
        {license.status === 'warning' && license.message && (
          <div className="rounded-2xl bg-amber-50 border border-amber-300 px-4 py-2.5 text-xs font-semibold text-amber-900">
            Notice: {license.message}
          </div>
        )}

        {/* Audio Tap Activation Reminder after Page Reload */}
        {!permissions.audioUnlocked && !muted && !showOnboarding && (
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
                  Mobile browsers require a tap on open before ringing automatically
                </p>
              </div>
            </div>
            <span className="shrink-0 px-3 py-1 rounded-xl bg-white text-indigo-700 text-xs font-extrabold">
              Arm Bell
            </span>
          </button>
        )}

        {syncError && (
          <div className="rounded-2xl bg-rose-50 border border-rose-200 px-4 py-3 text-xs font-semibold text-rose-800">
            {syncError} — retrying automatically every 5 seconds.
          </div>
        )}

        {/* Today's Kitchen Metrics */}
        <section className="grid grid-cols-3 gap-2.5 sm:gap-3">
          <div className="rounded-2xl bg-white/90 border border-indigo-200/80 p-3.5 shadow-sm">
            <div className="flex items-center justify-between text-indigo-600 mb-1">
              <span className="text-[11px] font-bold uppercase tracking-wider">Orders</span>
              <UtensilsCrossed className="w-4 h-4" />
            </div>
            <p className="text-2xl font-extrabold text-slate-900 tabular-nums">
              {pendingOrdersCount}
            </p>
            <p className="text-[11px] text-slate-500 font-medium">To Prepare</p>
          </div>

          <div className="rounded-2xl bg-white/90 border border-sky-200/80 p-3.5 shadow-sm">
            <div className="flex items-center justify-between text-sky-600 mb-1">
              <span className="text-[11px] font-bold uppercase tracking-wider">Service</span>
              <Droplets className="w-4 h-4" />
            </div>
            <p className="text-2xl font-extrabold text-slate-900 tabular-nums">
              {pendingServiceCount}
            </p>
            <p className="text-[11px] text-slate-500 font-medium">Water / Waiter</p>
          </div>

          <div className="rounded-2xl bg-white/90 border border-emerald-200/80 p-3.5 shadow-sm">
            <div className="flex items-center justify-between text-emerald-600 mb-1">
              <span className="text-[11px] font-bold uppercase tracking-wider">Done</span>
              <CheckCircle2 className="w-4 h-4" />
            </div>
            <p className="text-2xl font-extrabold text-slate-900 tabular-nums">{completedCount}</p>
            <p className="text-[11px] text-slate-500 font-medium">Served Today</p>
          </div>
        </section>

        {/* Filter Bar + Quick Bell Test */}
        <section className="flex items-center justify-between gap-2 flex-wrap">
          <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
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
                    ? 'bg-slate-900 text-white shadow-sm'
                    : 'bg-white/85 text-slate-600 border border-slate-200 hover:bg-white'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={async () => {
              await unlockKitchenAudio();
              await ringKitchenBell('order');
              setPermissions((prev) => ({ ...prev, audioUnlocked: true }));
            }}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-2xl bg-amber-100 hover:bg-amber-200 text-amber-900 text-xs font-extrabold transition active:scale-95"
          >
            <Bell className="w-3.5 h-3.5" />
            Test Ring Bell
          </button>
        </section>

        {/* Kitchen Tickets List */}
        <section className="space-y-3">
          {loading ? (
            <div className="rounded-3xl bg-white/80 border border-slate-200 p-10 text-center space-y-2">
              <RefreshCw className="w-7 h-7 text-sky-600 animate-spin mx-auto" />
              <p className="text-sm font-bold text-slate-700">Loading today&apos;s kitchen board...</p>
            </div>
          ) : visibleTickets.length === 0 ? (
            <div className="rounded-3xl bg-white/85 border border-slate-200/80 p-10 text-center space-y-2.5 shadow-sm">
              <div className="h-14 w-14 rounded-2xl bg-sky-50 border border-sky-100 text-sky-600 flex items-center justify-center mx-auto">
                <ChefHat className="w-7 h-7" />
              </div>
              <h2 className="text-base font-extrabold text-slate-900">
                All Clear in the Kitchen
              </h2>
              <p className="text-xs text-slate-500 max-w-xs mx-auto leading-relaxed">
                New customer dish orders, water alerts, and waiter calls for today will pop up and ring automatically right here.
              </p>
            </div>
          ) : (
            visibleTickets.map((ticket) => (
              <TicketCard key={`${ticket.kind}-${ticket.id}`} ticket={ticket} onMarkDone={handleMarkDone} />
            ))
          )}
        </section>
      </main>
    </div>
  );
}

export default App;
