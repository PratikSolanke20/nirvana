package com.cafenirvana.chef;

import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;

import org.json.JSONObject;

import java.io.OutputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.nio.charset.StandardCharsets;

public class KitchenActionReceiver extends BroadcastReceiver {
    public static final String ACTION_MARK_DONE = "com.cafenirvana.chef.ACTION_MARK_DONE";
    public static final String ACTION_DISMISS = "com.cafenirvana.chef.ACTION_DISMISS";
    public static final String EXTRA_TICKET_ID = "ticket_id";
    public static final String EXTRA_KIND = "ticket_kind";
    public static final String EXTRA_NOTIF_ID = "notif_id";

    @Override
    public void onReceive(Context context, Intent intent) {
        if (intent == null || intent.getAction() == null) return;
        String ticketId = intent.getStringExtra(EXTRA_TICKET_ID);
        String kind = intent.getStringExtra(EXTRA_KIND);
        int notifId = intent.getIntExtra(EXTRA_NOTIF_ID, -1);

        KitchenBellPlayer.stop();
        if (notifId > 0) {
            KitchenNotifier.cancelNotification(context, notifId);
        }

        if (ticketId == null || ticketId.isEmpty()) return;

        if (ACTION_MARK_DONE.equals(intent.getAction())) {
            KitchenStore.markDoneId(context, ticketId);

            // Sync water/waiter acknowledgment to Google Sheet in background even if app is closed
            if ("water".equals(kind) || "waiter".equals(kind)) {
                final PendingResult pending = goAsync();
                new Thread(() -> {
                    try {
                        URL url = new URL(KitchenMonitorService.CLIENT_APPS_SCRIPT_URL);
                        HttpURLConnection conn = (HttpURLConnection) url.openConnection();
                        conn.setRequestMethod("POST");
                        conn.setConnectTimeout(10000);
                        conn.setReadTimeout(10000);
                        conn.setDoOutput(true);
                        conn.setRequestProperty("Content-Type", "text/plain;charset=utf-8");

                        JSONObject body = new JSONObject();
                        body.put("action", "acknowledgeServiceRequest");
                        JSONObject payload = new JSONObject();
                        payload.put("id", ticketId);
                        body.put("payload", payload);

                        try (OutputStream os = conn.getOutputStream()) {
                            os.write(body.toString().getBytes(StandardCharsets.UTF_8));
                        }
                        conn.getResponseCode();
                        conn.disconnect();
                    } catch (Exception ignored) {
                    } finally {
                        pending.finish();
                    }
                }).start();
            }
        }

        // Notify WebView if currently open
        Intent uiUpdate = new Intent(KitchenMonitorService.BROADCAST_FEED_UPDATED);
        uiUpdate.setPackage(context.getPackageName());
        context.sendBroadcast(uiUpdate);
    }
}
