package com.cafenirvana.chef;

import android.annotation.SuppressLint;
import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import android.content.IntentFilter;
import android.net.Uri;
import android.os.Build;
import android.os.PowerManager;
import android.provider.Settings;

import androidx.core.content.ContextCompat;

import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

@CapacitorPlugin(name = "KitchenBridge")
public class KitchenBridgePlugin extends Plugin {
    private BroadcastReceiver feedReceiver;

    @Override
    public void load() {
        super.load();
        feedReceiver = new BroadcastReceiver() {
            @Override
            public void onReceive(Context context, Intent intent) {
                try {
                    JSObject payload = JSObject.fromJSONObject(KitchenStore.buildFullState(getContext()));
                    notifyListeners("kitchenFeedUpdated", payload);
                } catch (Exception ignored) {}
            }
        };
        IntentFilter filter = new IntentFilter(KitchenMonitorService.BROADCAST_FEED_UPDATED);
        ContextCompat.registerReceiver(getContext(), feedReceiver, filter, ContextCompat.RECEIVER_NOT_EXPORTED);
    }

    @Override
    protected void handleOnDestroy() {
        if (feedReceiver != null) {
            try {
                getContext().unregisterReceiver(feedReceiver);
            } catch (Exception ignored) {}
            feedReceiver = null;
        }
        super.handleOnDestroy();
    }

    @PluginMethod
    public void startMonitor(PluginCall call) {
        KitchenMonitorService.ensureStarted(getContext());
        JSObject ret = new JSObject();
        ret.put("started", true);
        call.resolve(ret);
    }

    @PluginMethod
    public void getCachedSnapshot(PluginCall call) {
        try {
            JSObject payload = JSObject.fromJSONObject(KitchenStore.buildFullState(getContext()));
            payload.put("monitorRunning", KitchenMonitorService.isRunning);
            payload.put("batteryOptimizationIgnored", isBatteryIgnoredInternal());
            call.resolve(payload);
        } catch (Exception e) {
            JSObject fallback = new JSObject();
            fallback.put("monitorRunning", KitchenMonitorService.isRunning);
            fallback.put("batteryOptimizationIgnored", isBatteryIgnoredInternal());
            call.resolve(fallback);
        }
    }

    @PluginMethod
    public void markTicketDone(PluginCall call) {
        String id = call.getString("id", "");
        String kind = call.getString("kind", "order");
        if (id != null && !id.isEmpty()) {
            KitchenStore.markDoneId(getContext(), id);
            KitchenStore.addNotifiedId(getContext(), id);
            KitchenBellPlayer.stop();
            KitchenNotifier.cancelNotification(getContext(), KitchenNotifier.notifIdFor(kind + ":" + id));
        }
        call.resolve();
    }

    @PluginMethod
    public void setMuted(PluginCall call) {
        boolean muted = Boolean.TRUE.equals(call.getBoolean("muted", false));
        KitchenStore.setMuted(getContext(), muted);
        if (muted) KitchenBellPlayer.stop();
        call.resolve();
    }

    @PluginMethod
    public void testNativeAlert(PluginCall call) {
        String id = "test-" + System.currentTimeMillis();
        KitchenStore.addNotifiedId(getContext(), id);
        KitchenNotifier.showAlert(
            getContext(),
            id,
            "order",
            5,
            "Dine-In",
            "2x Double Cheese Pizza (Cheese Burst) • 1x Cold Coffee",
            "Sample Lockscreen & Drawer Card • Tap ✓ Mark Prepared to test",
            ""
        );
        call.resolve();
    }

    @PluginMethod
    public void getSystemPermissionsStatus(PluginCall call) {
        JSObject ret = new JSObject();
        ret.put("batteryOptimizationIgnored", isBatteryIgnoredInternal());
        ret.put("monitorRunning", KitchenMonitorService.isRunning);
        call.resolve(ret);
    }

    @SuppressLint("BatteryLife")
    @PluginMethod
    public void requestIgnoreBatteryOptimization(PluginCall call) {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M && !isBatteryIgnoredInternal()) {
            try {
                Intent intent = new Intent(Settings.ACTION_REQUEST_IGNORE_BATTERY_OPTIMIZATIONS);
                intent.setData(Uri.parse("package:" + getContext().getPackageName()));
                intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
                getContext().startActivity(intent);
            } catch (Exception ignored) {}
        }
        JSObject ret = new JSObject();
        ret.put("requested", true);
        call.resolve(ret);
    }

    private boolean isBatteryIgnoredInternal() {
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.M) return true;
        PowerManager pm = (PowerManager) getContext().getSystemService(Context.POWER_SERVICE);
        return pm != null && pm.isIgnoringBatteryOptimizations(getContext().getPackageName());
    }
}
