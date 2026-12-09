import { Capacitor, PluginListenerHandle, registerPlugin } from '@capacitor/core';

interface RawNativeState {
  feedJson?: string;
  doneIds?: string[];
  muted?: boolean;
  lastSyncMs?: number;
  monitorRunning?: boolean;
  batteryOptimizationIgnored?: boolean;
}

interface KitchenBridgeInterface {
  startMonitor(): Promise<{ started: boolean }>;
  getCachedSnapshot(): Promise<RawNativeState>;
  markTicketDone(options: { id: string; kind: string }): Promise<void>;
  setMuted(options: { muted: boolean }): Promise<void>;
  testNativeAlert(): Promise<void>;
  getSystemPermissionsStatus(): Promise<{
    batteryOptimizationIgnored: boolean;
    monitorRunning: boolean;
  }>;
  requestIgnoreBatteryOptimization(): Promise<{ requested: boolean }>;
  addListener(
    eventName: 'kitchenFeedUpdated',
    listenerFunc: (state: RawNativeState) => void
  ): Promise<PluginListenerHandle>;
}

const KitchenBridge = registerPlugin<KitchenBridgeInterface>('KitchenBridge');

export function isNativeAndroid(): boolean {
  return Capacitor.isNativePlatform() && Capacitor.getPlatform() === 'android';
}

export async function startNativeBackgroundMonitor(): Promise<boolean> {
  if (!isNativeAndroid()) return false;
  try {
    const res = await KitchenBridge.startMonitor();
    return Boolean(res?.started);
  } catch {
    return false;
  }
}

export async function getNativeCachedState(): Promise<RawNativeState | null> {
  if (!isNativeAndroid()) return null;
  try {
    return await KitchenBridge.getCachedSnapshot();
  } catch {
    return null;
  }
}

export async function markNativeTicketDone(id: string, kind: string): Promise<void> {
  if (!isNativeAndroid()) return;
  try {
    await KitchenBridge.markTicketDone({ id, kind });
  } catch {
    // Ignore native bridge fallback errors
  }
}

export async function setNativeBellMuted(muted: boolean): Promise<void> {
  if (!isNativeAndroid()) return;
  try {
    await KitchenBridge.setMuted({ muted });
  } catch {
    // Ignore
  }
}

export async function triggerTestNativeAndroidNotification(): Promise<void> {
  if (!isNativeAndroid()) return;
  try {
    await KitchenBridge.testNativeAlert();
  } catch {
    // Ignore
  }
}

export async function getNativeBackgroundStatus(): Promise<{
  batteryOptimizationIgnored: boolean;
  monitorRunning: boolean;
}> {
  if (!isNativeAndroid()) {
    return { batteryOptimizationIgnored: true, monitorRunning: false };
  }
  try {
    return await KitchenBridge.getSystemPermissionsStatus();
  } catch {
    return { batteryOptimizationIgnored: false, monitorRunning: false };
  }
}

export async function requestIgnoreBatteryOptimization(): Promise<void> {
  if (!isNativeAndroid()) return;
  try {
    await KitchenBridge.requestIgnoreBatteryOptimization();
  } catch {
    // Ignore
  }
}

export async function subscribeNativeFeedUpdates(
  onUpdate: (state: RawNativeState) => void
): Promise<() => void> {
  if (!isNativeAndroid()) return () => {};
  try {
    const handle = await KitchenBridge.addListener('kitchenFeedUpdated', onUpdate);
    return () => {
      handle.remove();
    };
  } catch {
    return () => {};
  }
}
