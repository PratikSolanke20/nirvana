package com.cafenirvana.chef;

import android.app.Service;
import android.content.Context;
import android.content.Intent;
import android.content.pm.ServiceInfo;
import android.net.wifi.WifiManager;
import android.os.Build;
import android.os.IBinder;
import android.os.PowerManager;

import androidx.annotation.Nullable;

import org.json.JSONArray;
import org.json.JSONObject;

import java.io.BufferedReader;
import java.io.InputStreamReader;
import java.net.HttpURLConnection;
import java.net.URL;
import java.nio.charset.StandardCharsets;
import java.text.SimpleDateFormat;
import java.util.Date;
import java.util.Locale;
import java.util.Set;
import java.util.TimeZone;
import java.util.concurrent.Executors;
import java.util.concurrent.ScheduledExecutorService;
import java.util.concurrent.TimeUnit;
import java.util.concurrent.atomic.AtomicBoolean;

public class KitchenMonitorService extends Service {
    public static final String CLIENT_APPS_SCRIPT_URL =
        "https://script.google.com/macros/s/AKfycbysDny2HirV5X9a6aFZdHFhQH-yLG-5xMJOnQ3RgAjuifL8M6P4WaeA44lZNN8JBS1VLg/exec";
    public static final String BROADCAST_FEED_UPDATED = "com.cafenirvana.chef.FEED_UPDATED";
    public static volatile boolean isRunning = false;

    private ScheduledExecutorService scheduler;
    private PowerManager.WakeLock wakeLock;
    private WifiManager.WifiLock wifiLock;
    private final AtomicBoolean pollInFlight = new AtomicBoolean(false);
    private volatile boolean useFastFeedEndpoint = true;

    public static void ensureStarted(Context ctx) {
        Intent intent = new Intent(ctx, KitchenMonitorService.class);
        try {
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
                ctx.startForegroundService(intent);
            } else {
                ctx.startService(intent);
            }
        } catch (Exception ignored) {}
    }

    @Override
    public void onCreate() {
        super.onCreate();
        isRunning = true;
        KitchenNotifier.ensureChannels(this);

        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
            startForeground(
                KitchenNotifier.MONITOR_NOTIFICATION_ID,
                KitchenNotifier.buildMonitorForegroundNotification(this),
                ServiceInfo.FOREGROUND_SERVICE_TYPE_DATA_SYNC
            );
        } else {
            startForeground(
                KitchenNotifier.MONITOR_NOTIFICATION_ID,
                KitchenNotifier.buildMonitorForegroundNotification(this)
            );
        }

        acquireLocks();
        startPollingLoop();
    }

    @Override
    public int onStartCommand(Intent intent, int flags, int startId) {
        isRunning = true;
        return START_STICKY;
    }

    @Override
    public void onDestroy() {
        isRunning = false;
        if (scheduler != null) {
            scheduler.shutdownNow();
            scheduler = null;
        }
        releaseLocks();
        super.onDestroy();
    }

    @Nullable
    @Override
    public IBinder onBind(Intent intent) {
        return null;
    }

    private void acquireLocks() {
        try {
            PowerManager pm = (PowerManager) getSystemService(Context.POWER_SERVICE);
            if (pm != null) {
                wakeLock = pm.newWakeLock(PowerManager.PARTIAL_WAKE_LOCK, "cafenirvana:KitchenMonitorCpuLock");
                wakeLock.setReferenceCounted(false);
                wakeLock.acquire();
            }
        } catch (Exception ignored) {}

        try {
            WifiManager wm = (WifiManager) getApplicationContext().getSystemService(Context.WIFI_SERVICE);
            if (wm != null) {
                wifiLock = wm.createWifiLock(WifiManager.WIFI_MODE_FULL_HIGH_PERF, "cafenirvana:KitchenMonitorWifiLock");
                wifiLock.setReferenceCounted(false);
                wifiLock.acquire();
            }
        } catch (Exception ignored) {}
    }

    private void releaseLocks() {
        try {
            if (wakeLock != null && wakeLock.isHeld()) wakeLock.release();
        } catch (Exception ignored) {}
        try {
            if (wifiLock != null && wifiLock.isHeld()) wifiLock.release();
        } catch (Exception ignored) {}
    }

    private void startPollingLoop() {
        if (scheduler != null) scheduler.shutdownNow();
        scheduler = Executors.newSingleThreadScheduledExecutor();
        scheduler.scheduleWithFixedDelay(() -> {
            if (!pollInFlight.compareAndSet(false, true)) return;
            try {
                pollOnce();
            } catch (Exception ignored) {
            } finally {
                pollInFlight.set(false);
            }
        }, 0, 2500, TimeUnit.MILLISECONDS);
    }

    public void pollOnceNowAsync() {
        if (scheduler != null) {
            scheduler.execute(() -> {
                if (!pollInFlight.compareAndSet(false, true)) return;
                try {
                    pollOnce();
                } catch (Exception ignored) {
                } finally {
                    pollInFlight.set(false);
                }
            });
        }
    }

    private void pollOnce() throws Exception {
        String action = useFastFeedEndpoint ? "getKitchenFeed" : "getSnapshot";
        String body = httpGet(CLIENT_APPS_SCRIPT_URL + "?action=" + action + "&t=" + System.currentTimeMillis());
        if (body == null || body.isEmpty()) return;

        JSONObject root = new JSONObject(body);
        if (!root.optBoolean("ok", false)) return;

        // If older Apps Script deployment lacks getKitchenFeed, fall back to getSnapshot automatically
        if (useFastFeedEndpoint && !root.has("orders")) {
            useFastFeedEndpoint = false;
            body = httpGet(CLIENT_APPS_SCRIPT_URL + "?action=getSnapshot&t=" + System.currentTimeMillis());
            if (body == null || body.isEmpty()) return;
            root = new JSONObject(body);
            if (!root.optBoolean("ok", false)) return;
        }

        // Save compact feed JSON (orders + serviceRequests) for instant UI hydration
        JSONObject compact = new JSONObject();
        compact.put("ok", true);
        compact.put("orders", root.optJSONArray("orders") != null ? root.optJSONArray("orders") : new JSONArray());
        compact.put("serviceRequests", root.optJSONArray("serviceRequests") != null ? root.optJSONArray("serviceRequests") : new JSONArray());
        KitchenStore.saveFeedJson(this, compact.toString());

        processAlerts(compact);

        Intent broadcast = new Intent(BROADCAST_FEED_UPDATED);
        broadcast.setPackage(getPackageName());
        sendBroadcast(broadcast);
    }

    private void processAlerts(JSONObject feed) {
        String todayKey = KitchenStore.todayDateKey();
        boolean firstSeedToday = !KitchenStore.isSeededToday(this);
        Set<String> notifiedIds = KitchenStore.getNotifiedIds(this);
        Set<String> doneIds = KitchenStore.getDoneIds(this);

        // 1. Check Service Requests (Water & Call Waiter)
        JSONArray reqs = feed.optJSONArray("serviceRequests");
        if (reqs != null) {
            for (int i = 0; i < reqs.length(); i++) {
                JSONObject r = reqs.optJSONObject(i);
                if (r == null) continue;
                String id = r.optString("id", "");
                if (id.isEmpty()) continue;

                String createdAt = r.optString("createdAt", "");
                if (!todayKey.equals(normalizeDateKey("", createdAt))) continue;

                boolean acknowledged = parseBool(r.opt("acknowledged")) || doneIds.contains(id);
                if (acknowledged) {
                    KitchenStore.addNotifiedId(this, id);
                    continue;
                }

                if (firstSeedToday) {
                    KitchenStore.addNotifiedId(this, id);
                    continue;
                }

                if (!notifiedIds.contains(id)) {
                    KitchenStore.addNotifiedId(this, id);
                    notifiedIds.add(id);

                    String kind = "water".equalsIgnoreCase(r.optString("type")) ? "water" : "waiter";
                    int tableNum = parseIntSafe(r.opt("tableNumber"), 1);
                    String timeStr = formatTime(createdAt);

                    String summary = "water".equals(kind)
                        ? "Customer on Table " + tableNum + " needs fresh drinking water immediately."
                        : "Customer on Table " + tableNum + " is calling a waiter to their seat.";

                    KitchenNotifier.showAlert(
                        this,
                        id,
                        kind,
                        tableNum,
                        "SERVICE",
                        summary,
                        "Live Table Request • Tap ✓ Mark Done once served",
                        timeStr
                    );
                }
            }
        }

        // 2. Check Customer & POS Orders
        JSONArray orders = feed.optJSONArray("orders");
        if (orders != null) {
            for (int i = 0; i < orders.length(); i++) {
                JSONObject o = orders.optJSONObject(i);
                if (o == null) continue;
                String id = o.optString("id", "");
                if (id.isEmpty()) continue;

                String createdAt = o.optString("createdAt", "");
                String dk = normalizeDateKey(o.optString("dateKey", ""), createdAt);
                if (!todayKey.equals(dk)) continue;

                String status = o.optString("status", "").toLowerCase(Locale.US);
                boolean isDone = "completed".equals(status) || doneIds.contains(id);
                if (isDone) {
                    KitchenStore.addNotifiedId(this, id);
                    continue;
                }

                if (firstSeedToday) {
                    KitchenStore.addNotifiedId(this, id);
                    continue;
                }

                if (!notifiedIds.contains(id)) {
                    KitchenStore.addNotifiedId(this, id);
                    notifiedIds.add(id);

                    int tableNum = parseIntSafe(o.opt("tableNumber"), 1);
                    String diningType = "takeaway".equalsIgnoreCase(o.optString("diningType")) ? "Takeaway" : "Dine-In";
                    boolean isAddOn = parseBool(o.opt("isAddOn"));
                    String prefix = isAddOn ? "ADD-ON • " : "";
                    String summary = summarizeItems(o.opt("items"));
                    String timeStr = formatTime(createdAt);

                    KitchenNotifier.showAlert(
                        this,
                        id,
                        "order",
                        tableNum,
                        prefix + diningType,
                        summary,
                        "Fresh Kitchen Order • Tap ✓ Mark Prepared when ready",
                        timeStr
                    );
                }
            }
        }

        if (firstSeedToday) {
            KitchenStore.markSeededToday(this);
        }
    }

    private static String summarizeItems(Object rawItems) {
        try {
            JSONArray arr = null;
            if (rawItems instanceof JSONArray) {
                arr = (JSONArray) rawItems;
            } else if (rawItems instanceof String && ((String) rawItems).trim().startsWith("[")) {
                arr = new JSONArray((String) rawItems);
            }
            if (arr == null || arr.length() == 0) return "New customer food order";

            StringBuilder sb = new StringBuilder();
            for (int i = 0; i < arr.length(); i++) {
                JSONObject item = arr.optJSONObject(i);
                if (item == null) continue;
                if (sb.length() > 0) sb.append(" • ");
                int qty = parseIntSafe(item.opt("quantity"), 1);
                String name = item.optString("name", "Dish");
                String variant = item.optString("selectedVariant", "").trim();
                sb.append(qty).append("x ").append(name);
                if (!variant.isEmpty()) {
                    sb.append(" (").append(variant).append(")");
                }
            }
            return sb.length() > 0 ? sb.toString() : "New customer food order";
        } catch (Exception e) {
            return "New customer food order";
        }
    }

    private static String normalizeDateKey(String rawDateKey, String createdAt) {
        if (rawDateKey != null && rawDateKey.trim().matches("^\\d{4}-\\d{2}-\\d{2}$")) {
            return rawDateKey.trim();
        }
        String src = (createdAt != null && !createdAt.trim().isEmpty()) ? createdAt.trim() : (rawDateKey != null ? rawDateKey.trim() : "");
        Date parsed = parseIsoDate(src);
        if (parsed != null) {
            return new SimpleDateFormat("yyyy-MM-dd", Locale.US).format(parsed);
        }
        return KitchenStore.todayDateKey();
    }

    private static String formatTime(String createdAt) {
        Date parsed = parseIsoDate(createdAt);
        Date d = parsed != null ? parsed : new Date();
        return new SimpleDateFormat("hh:mm a", Locale.US).format(d);
    }

    private static Date parseIsoDate(String iso) {
        if (iso == null || iso.isEmpty()) return null;
        String[] patterns = new String[]{
            "yyyy-MM-dd'T'HH:mm:ss.SSS'Z'",
            "yyyy-MM-dd'T'HH:mm:ss'Z'",
            "yyyy-MM-dd'T'HH:mm:ss.SSSXXX",
            "yyyy-MM-dd'T'HH:mm:ssXXX"
        };
        for (String p : patterns) {
            try {
                SimpleDateFormat sdf = new SimpleDateFormat(p, Locale.US);
                if (p.endsWith("'Z'")) {
                    sdf.setTimeZone(TimeZone.getTimeZone("UTC"));
                }
                return sdf.parse(iso);
            } catch (Exception ignored) {}
        }
        return null;
    }

    private static boolean parseBool(Object val) {
        if (val instanceof Boolean) return (Boolean) val;
        if (val instanceof String) return "true".equalsIgnoreCase(((String) val).trim());
        return false;
    }

    private static int parseIntSafe(Object val, int fallback) {
        if (val instanceof Number) return ((Number) val).intValue();
        try {
            return Integer.parseInt(String.valueOf(val).trim());
        } catch (Exception e) {
            return fallback;
        }
    }

    private static String httpGet(String urlStr) throws Exception {
        HttpURLConnection conn = (HttpURLConnection) new URL(urlStr).openConnection();
        conn.setRequestMethod("GET");
        conn.setConnectTimeout(12000);
        conn.setReadTimeout(15000);
        conn.setInstanceFollowRedirects(true);
        conn.setUseCaches(false);
        int code = conn.getResponseCode();
        if (code < 200 || code >= 300) {
            conn.disconnect();
            return null;
        }
        try (BufferedReader br = new BufferedReader(new InputStreamReader(conn.getInputStream(), StandardCharsets.UTF_8))) {
            StringBuilder sb = new StringBuilder();
            String line;
            while ((line = br.readLine()) != null) {
                sb.append(line);
            }
            return sb.toString();
        } finally {
            conn.disconnect();
        }
    }
}
