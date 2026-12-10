import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Bell,
  BellRing,
  CheckCircle2,
  ChefHat,
  Droplets,
  Moon,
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
type ThemeMode = 'light' | 'dark';

const SETUP_STORAGE_KEY = 'nirvana_chef_permissions_setup_v2';
const THEME_STORAGE_KEY = 'nirvana_chef_theme_v2';

export function App() {
  const [theme, setTheme] = useState<ThemeMode>(() => {
    const saved = localStorage.getItem(THEME_STORAGE_KEY);
    return saved === 'dark' ? 'dark' : 'light';
  });
  const isDark = theme === 'dark';

  const [tickets, setTickets] = useState<KitchenTicket[]>(() => loadCachedTicketsToday());
  const [alertQueue, setAlertQueue] = useState<KitchenTicket[]>([]);
  const [filter, setFilter] = useState<FilterTab>('all');
  const [syncError, setSyncError] = useState<string | null>(null);
  const [lastSyncedAt, setLastSyncedAt] = useState<string>('');
  const [muted, setMuted] = useState<boolean>(getBellMuted());
  const [license, setLicense] = useState<ChefLicenseState>({ status: 'active', message: '' });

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

  useEffect(() => {
    document.body.classList.remove('theme-dark', 'theme-light');
    document.body.classList.add(isDark ? 'theme-dark' : 'theme-light');
    localStorage.setItem(THEME_STORAGE_KEY, theme);
  }, [theme, isDark]);

  useEffect(() => {
    if (tickets.length > 0 && knownTicketIdsRef.current === null) {
      knownTicketIdsRef.current = new Set(tickets.map((t) => t.id));
    }
  }, [tickets]);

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
        if (!isNativeAndroid()) {
          for (const ticket of freshArrivals) {
            pushSystemKitchenNotification(ticket);
          }
        }
      }
    }
  }, []);

  useEffect(() => {
    registerChefServiceWorker();
    checkNotificationPermissionAsync().then((notif) => {
      setPermissions((prev) => ({ ...prev, notifications: notif }));
    });

    if (isNativeAndroid()) {
      startNativeBackgroundMonitor();
      getNativeCachedState().then((nativeState) => {
        if (!nativeState) return;
        if (typeof nativeState.muted === 'boolean') {
          setMuted(nativeState.muted);
          setBellMuted(nativeState.muted);
        }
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
      if (document.visibilityState === 'visible' && permissions.wakeLockEnabled) {
        const active = await requestKitchenWakeLock();
        setPermissions((prev) => ({ ...prev, wakeLockActive: active }));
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
      <div className="min-h-dvh flex items-center justify-center p-5">
        <div className="glass-panel max-w-md w-full rounded-3xl p-7 text-center space-y-3">
          <ShieldAlert className="w-11 h-11 text-rose-500 mx-auto" />
          <h1 className="text-xl font-extrabold text-[#1C1B29]">Kitchen Alerts Paused</h1>
          <p className="text-sm text-[#4D4B63]">
            {license.message || 'Cafe Nirvana software service is currently suspended.'}
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-dvh pb-10">
      <LiveAlertPopup
        queue={alertQueue}
        onMarkDone={handleMarkDone}
        onDismiss={handleDismissPopup}
        onSilenceBell={handleToggleMute}
        isMuted={muted}
      />

      {showOnboarding && (
        <PermissionsOnboardingModal
          permissions={permissions}
          onComplete={handleOnboardingComplete}
          onClose={() => setShowOnboarding(false)}
          isRevisit={permissions.setupCompleted}
        />
      )}

      {/* Top Bar — Exact Admin Portal Floating Glass Pill Style */}
      <header className="sticky top-0 z-30 px-4 pt-3 pb-2">
        <div
          className={`max-w-3xl mx-auto rounded-full px-4 sm:px-5 py-2.5 flex items-center justify-between gap-2 ${
            isDark ? 'glass-pill-dark' : 'glass-pill'
          }`}
        >
          {/* Official Cafe Nirvana Brand Logo + Wordmark */}
          <div className="flex items-center gap-2.5 min-w-0">
            <img
              src="/logo.png"
              alt="Cafe Nirvana Logo"
              className="h-8 w-auto object-contain shrink-0"
            />
            <div className="min-w-0 leading-none">
              <div className="flex items-center gap-1.5">
                <span
                  className={`font-display font-extrabold tracking-tight text-sm sm:text-base truncate ${
                    isDark ? 'text-white' : 'text-[#1C1B29]'
                  }`}
                >
                  CAFE <span className="text-[#E07A4D]">NIRVANA</span>
                </span>
                <span
                  className={`hidden sm:inline-flex text-[10px] font-bold px-2 py-0.5 rounded-full ${
                    isDark ? 'bg-white/10 text-slate-300' : 'bg-[#E9E8F8] text-[#4D4B63]'
                  }`}
                >
                  Chef
                </span>
              </div>
              <p className={`text-[10px] font-medium mt-0.5 truncate ${isDark ? 'text-slate-400' : 'text-[#7B7894]'}`}>
                {lastSyncedAt ? `Synced ${lastSyncedAt}` : 'Live kitchen feed'}
              </p>
            </div>
          </div>

          {/* Right Pill Controls */}
          <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
            <span
              className={`inline-flex items-center gap-1.5 px-2.5 sm:px-3 py-1.5 rounded-full text-[11px] font-extrabold ${
                isDark
                  ? 'bg-emerald-500/20 text-emerald-300'
                  : 'bg-emerald-100 text-emerald-800'
              }`}
            >
              <span className="h-2 w-2 rounded-full bg-emerald-500 animate-pulse" />
              <span>Chef Live</span>
            </span>

            <button
              type="button"
              onClick={handleToggleMute}
              title={muted ? 'Unmute Kitchen Bell' : 'Mute Kitchen Bell'}
              className={`h-8 px-2.5 rounded-full text-xs font-bold inline-flex items-center gap-1 border transition cursor-pointer ${
                muted
                  ? 'bg-rose-50 border-rose-200 text-rose-700'
                  : isDark
                    ? 'bg-amber-500/20 border-amber-400/30 text-amber-300'
                    : 'bg-amber-50 border-amber-200 text-amber-800'
              }`}
            >
              {muted ? <VolumeX className="w-3.5 h-3.5" /> : <Volume2 className="w-3.5 h-3.5" />}
            </button>

            <button
              type="button"
              onClick={handleToggleTheme}
              aria-label="Toggle Dark or Light Mode"
              title={isDark ? 'Switch to Light Mode' : 'Switch to Dark Mode'}
              className={`h-8 w-8 rounded-full inline-flex items-center justify-center transition cursor-pointer ${
                isDark
                  ? 'bg-slate-800 text-amber-300 hover:bg-slate-700'
                  : 'bg-[#E9E8F8] text-[#1C1B29] hover:bg-[#8DB9F0]/35'
              }`}
            >
              {isDark ? <Sun className="w-3.5 h-3.5" /> : <Moon className="w-3.5 h-3.5" />}
            </button>

            <button
              type="button"
              onClick={() => setShowOnboarding(true)}
              title="Notifications & Permissions"
              className={`h-8 w-8 rounded-full inline-flex items-center justify-center transition cursor-pointer ${
                isDark
                  ? 'bg-slate-800 text-slate-300 hover:bg-slate-700'
                  : 'bg-[#E9E8F8] text-[#1C1B29] hover:bg-[#8DB9F0]/35'
              }`}
            >
              <SlidersHorizontal className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      </header>

      <main className="max-w-3xl mx-auto px-4 pt-3 space-y-4">
        {license.status === 'warning' && license.message && (
          <div className="rounded-2xl bg-amber-50 border border-amber-200 px-4 py-2.5 text-xs font-semibold text-amber-900">
            Notice: {license.message}
          </div>
        )}

        {/* Web PWA One-Tap Bell Arming (Hidden in Native Android APK) */}
        {!permissions.audioUnlocked && !muted && !showOnboarding && !isNativeAndroid() && (
          <button
            type="button"
            onClick={async () => {
              const ok = await unlockKitchenAudio();
              await ringKitchenBell('water');
              setPermissions((prev) => ({ ...prev, audioUnlocked: ok }));
            }}
            className="w-full rounded-2xl bg-[#1C1B29] text-white px-4 py-3 flex items-center justify-between gap-3 shadow-md active:scale-[0.99] transition cursor-pointer"
          >
            <div className="flex items-center gap-2.5 text-left">
              <BellRing className="w-4 h-4 text-[#F5B69E] shrink-0" />
              <span className="text-xs font-bold">Tap once to enable live bell audio</span>
            </div>
            <span className="shrink-0 px-3 py-1 rounded-full bg-white text-[#1C1B29] text-[11px] font-extrabold">
              Enable
            </span>
          </button>
        )}

        {syncError && (
          <div className="rounded-2xl bg-rose-50 border border-rose-200 px-4 py-2.5 text-xs font-semibold text-rose-800">
            {syncError} — retrying automatically.
          </div>
        )}

        {/* 3 Admin-Matched Clean Summary Cards */}
        <section className="grid grid-cols-3 gap-2.5 sm:gap-3">
          <div className={`rounded-3xl p-4 ${isDark ? 'glass-panel-dark' : 'glass-panel'}`}>
            <div className="flex items-center justify-between mb-2">
              <span className={`text-[11px] font-bold uppercase tracking-wider ${isDark ? 'text-slate-400' : 'text-[#7B7894]'}`}>
                Orders
              </span>
              <span className={`h-7 w-7 rounded-xl flex items-center justify-center ${isDark ? 'bg-indigo-500/20 text-indigo-300' : 'bg-[#E9E8F8] text-[#1C1B29]'}`}>
                <UtensilsCrossed className="w-3.5 h-3.5" />
              </span>
            </div>
            <p className="text-2xl font-extrabold font-mono-num">{pendingOrdersCount}</p>
            <p className={`text-[11px] font-medium mt-0.5 ${isDark ? 'text-slate-400' : 'text-[#7B7894]'}`}>
              To Prepare
            </p>
          </div>

          <div className={`rounded-3xl p-4 ${isDark ? 'glass-panel-dark' : 'glass-panel'}`}>
            <div className="flex items-center justify-between mb-2">
              <span className={`text-[11px] font-bold uppercase tracking-wider ${isDark ? 'text-slate-400' : 'text-[#7B7894]'}`}>
                Service
              </span>
              <span className={`h-7 w-7 rounded-xl flex items-center justify-center ${isDark ? 'bg-sky-500/20 text-sky-300' : 'bg-[#8DB9F0]/25 text-[#1E40AF]'}`}>
                <Droplets className="w-3.5 h-3.5" />
              </span>
            </div>
            <p className="text-2xl font-extrabold font-mono-num">{pendingServiceCount}</p>
            <p className={`text-[11px] font-medium mt-0.5 ${isDark ? 'text-slate-400' : 'text-[#7B7894]'}`}>
              Water / Waiter
            </p>
          </div>

          <div className={`rounded-3xl p-4 ${isDark ? 'glass-panel-dark' : 'glass-panel'}`}>
            <div className="flex items-center justify-between mb-2">
              <span className={`text-[11px] font-bold uppercase tracking-wider ${isDark ? 'text-slate-400' : 'text-[#7B7894]'}`}>
                Done
              </span>
              <span className={`h-7 w-7 rounded-xl flex items-center justify-center ${isDark ? 'bg-emerald-500/20 text-emerald-300' : 'bg-emerald-100 text-emerald-700'}`}>
                <CheckCircle2 className="w-3.5 h-3.5" />
              </span>
            </div>
            <p className="text-2xl font-extrabold font-mono-num">{completedCount}</p>
            <p className={`text-[11px] font-medium mt-0.5 ${isDark ? 'text-slate-400' : 'text-[#7B7894]'}`}>
              Served Today
            </p>
          </div>
        </section>

        {/* Clean Filter Row + Test Bell Pill */}
        <section className="flex items-center justify-between gap-2 flex-wrap">
          <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5">
            {(
              [
                { id: 'all', label: `All (${tickets.length})` },
                { id: 'orders', label: `Orders (${pendingOrdersCount})` },
                { id: 'requests', label: `Water & Waiter (${pendingServiceCount})` },
                { id: 'done', label: `Done (${completedCount})` },
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setFilter(tab.id)}
                className={`px-3.5 py-2 rounded-full text-xs font-bold whitespace-nowrap transition cursor-pointer ${
                  filter === tab.id
                    ? isDark
                      ? 'bg-white text-[#1C1B29] shadow-sm'
                      : 'bg-[#1C1B29] text-white shadow-sm'
                    : isDark
                      ? 'bg-slate-800/80 text-slate-300 hover:bg-slate-800'
                      : 'bg-white/80 text-[#4D4B63] border border-white hover:bg-white'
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
              setPermissions((prev) => ({ ...prev, audioUnlocked: true }));
              if (isNativeAndroid()) {
                await triggerTestNativeAndroidNotification();
              } else {
                await ringKitchenBell('order');
              }
            }}
            className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full text-xs font-bold transition active:scale-95 cursor-pointer ${
              isDark
                ? 'bg-amber-500/20 text-amber-300 border border-amber-400/30'
                : 'bg-white/85 text-[#1C1B29] border border-white shadow-sm hover:bg-white'
            }`}
          >
            <Bell className="w-3.5 h-3.5 text-[#E07A4D]" />
            <span>Test Bell</span>
          </button>
        </section>

        {/* Kitchen Tickets Feed */}
        <section className="space-y-3">
          {visibleTickets.length === 0 ? (
            <div className={`rounded-3xl p-10 text-center space-y-3 ${isDark ? 'glass-panel-dark' : 'glass-panel'}`}>
              <div
                className={`h-14 w-14 rounded-2xl mx-auto flex items-center justify-center ${
                  isDark ? 'bg-white/10 text-sky-300' : 'bg-[#E9E8F8] text-[#1C1B29]'
                }`}
              >
                <ChefHat className="w-7 h-7" />
              </div>
              <h2 className={`text-base font-extrabold ${isDark ? 'text-white' : 'text-[#1C1B29]'}`}>
                All Caught Up
              </h2>
              <p className={`text-xs max-w-xs mx-auto leading-relaxed ${isDark ? 'text-slate-400' : 'text-[#7B7894]'}`}>
                Listening quietly in the background. New orders, water calls, and waiter requests appear here automatically.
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
