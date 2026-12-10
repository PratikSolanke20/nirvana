package com.cafenirvana.chef;

import android.content.Context;
import android.media.AudioAttributes;
import android.media.MediaPlayer;
import android.net.Uri;
import android.os.Build;
import android.os.VibrationEffect;
import android.os.Vibrator;
import android.os.VibratorManager;

public final class KitchenBellPlayer {
    private static MediaPlayer activePlayer;

    private KitchenBellPlayer() {}

    public static synchronized void ring(Context ctx, boolean urgentTriple) {
        triggerVibration(ctx, urgentTriple);
        if (KitchenStore.isMuted(ctx)) return;

        stop();
        try {
            Uri soundUri = Uri.parse("android.resource://" + ctx.getPackageName() + "/" + R.raw.kitchen_bell);
            MediaPlayer mp = new MediaPlayer();
            mp.setAudioAttributes(
                new AudioAttributes.Builder()
                    .setUsage(AudioAttributes.USAGE_NOTIFICATION_EVENT)
                    .setContentType(AudioAttributes.CONTENT_TYPE_SONIFICATION)
                    .build()
            );
            mp.setDataSource(ctx.getApplicationContext(), soundUri);
            mp.setLooping(false);
            mp.setVolume(0.88f, 0.88f);
            mp.setOnCompletionListener(player -> {
                try {
                    player.release();
                } catch (Exception ignored) {}
                if (activePlayer == player) activePlayer = null;
            });
            mp.prepare();
            mp.start();
            activePlayer = mp;
        } catch (Exception ignored) {}
    }

    public static synchronized void stop() {
        if (activePlayer != null) {
            try {
                if (activePlayer.isPlaying()) activePlayer.stop();
                activePlayer.release();
            } catch (Exception ignored) {}
            activePlayer = null;
        }
    }

    public static void triggerVibration(Context ctx, boolean urgentTriple) {
        try {
            Vibrator vibrator = null;
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) {
                VibratorManager vm = (VibratorManager) ctx.getSystemService(Context.VIBRATOR_MANAGER_SERVICE);
                if (vm != null) vibrator = vm.getDefaultVibrator();
            } else {
                vibrator = (Vibrator) ctx.getSystemService(Context.VIBRATOR_SERVICE);
            }
            if (vibrator == null || !vibrator.hasVibrator()) return;

            long[] pattern = urgentTriple
                ? new long[]{0, 140, 85, 190}
                : new long[]{0, 110, 75, 130};

            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
                vibrator.vibrate(VibrationEffect.createWaveform(pattern, -1));
            } else {
                vibrator.vibrate(pattern, -1);
            }
        } catch (Exception ignored) {}
    }
}
