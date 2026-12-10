package com.cafenirvana.chef;

import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.content.ContentResolver;
import android.content.Context;
import android.content.Intent;
import android.graphics.Color;
import android.media.AudioAttributes;
import android.net.Uri;
import android.os.Build;
import android.os.PowerManager;
import android.widget.RemoteViews;

import androidx.core.app.NotificationCompat;

import java.text.SimpleDateFormat;
import java.util.Date;
import java.util.Locale;

public final class KitchenNotifier {
    public static final String CHANNEL_ALERTS = "cafe_nirvana_kitchen_v4";
    public static final String CHANNEL_MONITOR = "cafe_nirvana_monitor_quiet";
    public static final int MONITOR_NOTIFICATION_ID = 1001;

    private KitchenNotifier() {}

    public static void ensureChannels(Context ctx) {
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.O) return;
        NotificationManager nm = (NotificationManager) ctx.getSystemService(Context.NOTIFICATION_SERVICE);
        if (nm == null) return;

        // 1. High-Priority Kitchen Alert Channel (Heads-Up + Lockscreen + Soft Bell Chime)
        if (nm.getNotificationChannel(CHANNEL_ALERTS) == null) {
            Uri soundUri = Uri.parse(
                ContentResolver.SCHEME_ANDROID_RESOURCE + "://" + ctx.getPackageName() + "/" + R.raw.kitchen_bell
            );
            AudioAttributes audioAttrs = new AudioAttributes.Builder()
                .setUsage(AudioAttributes.USAGE_NOTIFICATION_EVENT)
                .setContentType(AudioAttributes.CONTENT_TYPE_SONIFICATION)
                .build();

            NotificationChannel alertChannel = new NotificationChannel(
                CHANNEL_ALERTS,
                "Kitchen Live Order & Service Bells",
                NotificationManager.IMPORTANCE_HIGH
            );
            alertChannel.setDescription("Instant colorful cards & soft bell alerts for orders, water, and waiter calls.");
            alertChannel.enableLights(true);
            alertChannel.setLightColor(Color.parseColor("#10B981"));
            alertChannel.enableVibration(true);
            alertChannel.setVibrationPattern(new long[]{0, 140, 85, 190});
            alertChannel.setLockscreenVisibility(Notification.VISIBILITY_PUBLIC);
            alertChannel.setBypassDnd(true);
            alertChannel.setSound(soundUri, audioAttrs);
            nm.createNotificationChannel(alertChannel);
        }

        // 2. Low-Priority Background Listener Channel (silent & unobtrusive)
        if (nm.getNotificationChannel(CHANNEL_MONITOR) == null) {
            NotificationChannel monitorChannel = new NotificationChannel(
                CHANNEL_MONITOR,
                "Kitchen Live Background Connection",
                NotificationManager.IMPORTANCE_LOW
            );
            monitorChannel.setDescription("Keeps Cafe Nirvana Chef synced even when the screen is off.");
            monitorChannel.setShowBadge(false);
            monitorChannel.enableVibration(false);
            monitorChannel.setSound(null, null);
            nm.createNotificationChannel(monitorChannel);
        }
    }

    public static Notification buildMonitorForegroundNotification(Context ctx) {
        ensureChannels(ctx);
        PendingIntent openApp = PendingIntent.getActivity(
            ctx,
            10,
            new Intent(ctx, MainActivity.class).addFlags(Intent.FLAG_ACTIVITY_SINGLE_TOP),
            pendingFlags()
        );

        return new NotificationCompat.Builder(ctx, CHANNEL_MONITOR)
            .setSmallIcon(R.drawable.ic_stat_icon_config_sample)
            .setContentTitle("Cafe Nirvana Chef • Live Listening")
            .setContentText("Connected — instant kitchen alerts active even when screen is off.")
            .setOngoing(true)
            .setSilent(true)
            .setContentIntent(openApp)
            .setPriority(NotificationCompat.PRIORITY_LOW)
            .build();
    }

    public static void showAlert(
        Context ctx,
        String ticketId,
        String kind,
        int tableNumber,
        String diningLabel,
        String dishSummary,
        String highlightText,
        String timeText
    ) {
        ensureChannels(ctx);
        wakeScreenBriefly(ctx);

        int notifId = notifIdFor(kind + ":" + ticketId);
        String headerLabel;
        int headerColor;
        String headline;
        String doneLabel;

        if ("water".equals(kind)) {
            headerLabel = "CAFE NIRVANA • WATER REQUEST";
            headerColor = Color.parseColor("#38BDF8");
            headline = String.format(Locale.US, "TABLE %02d • NEEDS WATER", tableNumber);
            doneLabel = "✓ MARK DONE";
        } else if ("waiter".equals(kind)) {
            headerLabel = "CAFE NIRVANA • CALL WAITER";
            headerColor = Color.parseColor("#FB923C");
            headline = String.format(Locale.US, "TABLE %02d • CALLING WAITER", tableNumber);
            doneLabel = "✓ MARK DONE";
        } else {
            headerLabel = "CAFE NIRVANA • NEW KITCHEN ORDER";
            headerColor = Color.parseColor("#34D399");
            headline = String.format(Locale.US, "TABLE %02d • %s", tableNumber, diningLabel.toUpperCase(Locale.US));
            doneLabel = "✓ MARK PREPARED";
        }

        String displayTime = (timeText != null && !timeText.isEmpty())
            ? timeText
            : new SimpleDateFormat("hh:mm a", Locale.US).format(new Date());

        PendingIntent openAppIntent = PendingIntent.getActivity(
            ctx,
            notifId + 1,
            new Intent(ctx, MainActivity.class)
                .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_CLEAR_TOP),
            pendingFlags()
        );

        Intent doneIntent = new Intent(ctx, KitchenActionReceiver.class);
        doneIntent.setAction(KitchenActionReceiver.ACTION_MARK_DONE);
        doneIntent.putExtra(KitchenActionReceiver.EXTRA_TICKET_ID, ticketId);
        doneIntent.putExtra(KitchenActionReceiver.EXTRA_KIND, kind);
        doneIntent.putExtra(KitchenActionReceiver.EXTRA_NOTIF_ID, notifId);
        PendingIntent donePi = PendingIntent.getBroadcast(ctx, notifId + 2, doneIntent, pendingFlags());

        Intent dismissIntent = new Intent(ctx, KitchenActionReceiver.class);
        dismissIntent.setAction(KitchenActionReceiver.ACTION_DISMISS);
        dismissIntent.putExtra(KitchenActionReceiver.EXTRA_TICKET_ID, ticketId);
        dismissIntent.putExtra(KitchenActionReceiver.EXTRA_KIND, kind);
        dismissIntent.putExtra(KitchenActionReceiver.EXTRA_NOTIF_ID, notifId);
        PendingIntent dismissPi = PendingIntent.getBroadcast(ctx, notifId + 3, dismissIntent, pendingFlags());

        // Build Expanded Dark-Navy Custom Notification Card
        RemoteViews expanded = new RemoteViews(ctx.getPackageName(), R.layout.notification_kitchen_expanded);
        expanded.setTextViewText(R.id.notif_header_label, headerLabel);
        expanded.setTextColor(R.id.notif_header_label, headerColor);
        expanded.setTextViewText(R.id.notif_time, displayTime);
        expanded.setTextViewText(R.id.notif_title, headline);
        expanded.setTextViewText(R.id.notif_body, dishSummary);
        expanded.setTextViewText(R.id.notif_highlight, highlightText);
        expanded.setTextViewText(R.id.notif_btn_done, doneLabel);
        expanded.setOnClickPendingIntent(R.id.notif_btn_done, donePi);
        expanded.setOnClickPendingIntent(R.id.notif_btn_dismiss, dismissPi);

        // Build Compact Dark-Navy Bar
        RemoteViews collapsed = new RemoteViews(ctx.getPackageName(), R.layout.notification_kitchen_collapsed);
        collapsed.setTextViewText(R.id.notif_compact_badge, headerLabel);
        collapsed.setTextColor(R.id.notif_compact_badge, headerColor);
        collapsed.setTextViewText(R.id.notif_compact_time, displayTime);
        collapsed.setTextViewText(R.id.notif_compact_title, headline);
        collapsed.setTextViewText(R.id.notif_compact_sub, dishSummary);

        NotificationCompat.Builder builder = new NotificationCompat.Builder(ctx, CHANNEL_ALERTS)
            .setSmallIcon(R.drawable.ic_stat_icon_config_sample)
            .setContentTitle(headline)
            .setContentText(dishSummary)
            .setCustomContentView(collapsed)
            .setCustomBigContentView(expanded)
            .setContentIntent(openAppIntent)
            .setFullScreenIntent(openAppIntent, true)
            .setAutoCancel(false)
            .setCategory(NotificationCompat.CATEGORY_ALARM)
            .setVisibility(NotificationCompat.VISIBILITY_PUBLIC)
            .setPriority(NotificationCompat.PRIORITY_MAX);

        NotificationManager nm = (NotificationManager) ctx.getSystemService(Context.NOTIFICATION_SERVICE);
        if (nm != null) {
            nm.notify(notifId, builder.build());
        }

        // Play ringing brass bell via Alarm AudioAttributes so it cuts through even locked screen
        KitchenBellPlayer.ring(ctx, "order".equals(kind) || "waiter".equals(kind));
    }

    public static void cancelNotification(Context ctx, int notifId) {
        NotificationManager nm = (NotificationManager) ctx.getSystemService(Context.NOTIFICATION_SERVICE);
        if (nm != null) {
            nm.cancel(notifId);
        }
    }

    public static int notifIdFor(String key) {
        int h = key.hashCode();
        int abs = h == Integer.MIN_VALUE ? 1 : Math.abs(h);
        return 2000 + (abs % 1000000);
    }

    private static int pendingFlags() {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M) {
            return PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE;
        }
        return PendingIntent.FLAG_UPDATE_CURRENT;
    }

    @SuppressWarnings("deprecation")
    private static void wakeScreenBriefly(Context ctx) {
        try {
            PowerManager pm = (PowerManager) ctx.getSystemService(Context.POWER_SERVICE);
            if (pm != null && !pm.isInteractive()) {
                PowerManager.WakeLock wl = pm.newWakeLock(
                    PowerManager.SCREEN_BRIGHT_WAKE_LOCK | PowerManager.ACQUIRE_CAUSES_WAKEUP,
                    "cafenirvana:KitchenOrderWakeup"
                );
                wl.acquire(4500L);
            }
        } catch (Exception ignored) {}
    }
}
