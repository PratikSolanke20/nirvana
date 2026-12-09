package com.cafenirvana.chef;

import android.content.Context;
import android.content.SharedPreferences;

import org.json.JSONArray;
import org.json.JSONObject;

import java.text.SimpleDateFormat;
import java.util.Date;
import java.util.HashSet;
import java.util.Locale;
import java.util.Set;

public final class KitchenStore {
    private static final String PREFS = "nirvana_chef_native_v1";
    private static final String KEY_FEED_JSON = "latest_feed_json";
    private static final String KEY_LAST_SYNC = "latest_sync_ms";
    private static final String KEY_MUTED = "bell_muted";
    private static final String KEY_INITIAL_SEEDED_DAY = "initial_seeded_day";

    private KitchenStore() {}

    public static String todayDateKey() {
        return new SimpleDateFormat("yyyy-MM-dd", Locale.US).format(new Date());
    }

    private static SharedPreferences prefs(Context ctx) {
        return ctx.getApplicationContext().getSharedPreferences(PREFS, Context.MODE_PRIVATE);
    }

    public static synchronized void saveFeedJson(Context ctx, String json) {
        prefs(ctx).edit()
            .putString(KEY_FEED_JSON, json)
            .putLong(KEY_LAST_SYNC, System.currentTimeMillis())
            .apply();
    }

    public static synchronized String getFeedJson(Context ctx) {
        return prefs(ctx).getString(KEY_FEED_JSON, "{\"ok\":true,\"orders\":[],\"serviceRequests\":[]}");
    }

    public static synchronized long getLastSyncMs(Context ctx) {
        return prefs(ctx).getLong(KEY_LAST_SYNC, 0L);
    }

    public static synchronized boolean isMuted(Context ctx) {
        return prefs(ctx).getBoolean(KEY_MUTED, false);
    }

    public static synchronized void setMuted(Context ctx, boolean muted) {
        prefs(ctx).edit().putBoolean(KEY_MUTED, muted).apply();
    }

    public static synchronized boolean isSeededToday(Context ctx) {
        return todayDateKey().equals(prefs(ctx).getString(KEY_INITIAL_SEEDED_DAY, ""));
    }

    public static synchronized void markSeededToday(Context ctx) {
        prefs(ctx).edit().putString(KEY_INITIAL_SEEDED_DAY, todayDateKey()).apply();
    }

    public static synchronized Set<String> getNotifiedIds(Context ctx) {
        String key = "notified_" + todayDateKey();
        return new HashSet<>(prefs(ctx).getStringSet(key, new HashSet<>()));
    }

    public static synchronized void addNotifiedId(Context ctx, String id) {
        String key = "notified_" + todayDateKey();
        Set<String> set = new HashSet<>(prefs(ctx).getStringSet(key, new HashSet<>()));
        set.add(id);
        prefs(ctx).edit().putStringSet(key, set).apply();
    }

    public static synchronized Set<String> getDoneIds(Context ctx) {
        String key = "done_" + todayDateKey();
        return new HashSet<>(prefs(ctx).getStringSet(key, new HashSet<>()));
    }

    public static synchronized void markDoneId(Context ctx, String id) {
        String key = "done_" + todayDateKey();
        Set<String> set = new HashSet<>(prefs(ctx).getStringSet(key, new HashSet<>()));
        set.add(id);
        prefs(ctx).edit().putStringSet(key, set).apply();
    }

    public static synchronized JSONArray getDoneIdsJsonArray(Context ctx) {
        JSONArray arr = new JSONArray();
        for (String id : getDoneIds(ctx)) {
            arr.put(id);
        }
        return arr;
    }

    public static synchronized JSONObject buildFullState(Context ctx) {
        JSONObject obj = new JSONObject();
        try {
            obj.put("feedJson", getFeedJson(ctx));
            obj.put("doneIds", getDoneIdsJsonArray(ctx));
            obj.put("muted", isMuted(ctx));
            obj.put("lastSyncMs", getLastSyncMs(ctx));
        } catch (Exception ignored) {}
        return obj;
    }
}
