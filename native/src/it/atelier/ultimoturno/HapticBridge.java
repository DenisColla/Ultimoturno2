package it.atelier.ultimoturno;

import android.app.Activity;
import android.content.Context;
import android.media.AudioAttributes;
import android.os.Build;
import android.os.SystemClock;
import android.os.VibrationAttributes;
import android.os.VibrationEffect;
import android.os.Vibrator;
import android.os.VibratorManager;
import android.view.HapticFeedbackConstants;
import android.webkit.JavascriptInterface;
import android.webkit.WebView;

/**
 * TurnoHaptics: the page names a vibration of HapticPatterns, this class plays it with the
 * best the motor offers (primitives, amplitudes, or plain pulses).
 */
final class HapticBridge {
    private static final long GAP = 24;
    private final Activity activity;
    private final WebView game;
    private final Vibrator vibrator;
    private final boolean amplitudes;
    private volatile boolean page;
    private volatile boolean background;
    private long last;

    HapticBridge(Activity activity, WebView game) {
        this.activity = activity;
        this.game = game;
        Vibrator motor = null;
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) {
            VibratorManager manager = (VibratorManager) activity.getSystemService(Context.VIBRATOR_MANAGER_SERVICE);
            if (manager != null) motor = manager.getDefaultVibrator();
        } else {
            motor = (Vibrator) activity.getSystemService(Context.VIBRATOR_SERVICE);
        }
        vibrator = motor != null && motor.hasVibrator() ? motor : null;
        amplitudes = vibrator != null && vibrator.hasAmplitudeControl();
    }

    void loaded(boolean ready) { page = ready; }

    void background(boolean away) {
        background = away;
        if (away && vibrator != null) vibrator.cancel();
    }

    /** 0: no motor, 1: plain pulses, 2: amplitudes, 3: primitives. */
    @JavascriptInterface public int level() {
        if (vibrator == null) return 0;
        return primitives(HapticPatterns.get("ak")) ? 3 : amplitudes ? 2 : 1;
    }

    /** Called from the JavaBridge thread; the system vibrator is safe to use from any thread. */
    @JavascriptInterface public synchronized boolean play(String id, int strength) {
        HapticPatterns.Pattern pattern = HapticPatterns.get(id);
        if (pattern == null || vibrator == null || !page || background || strength <= 0) return false;
        long now = SystemClock.uptimeMillis();
        if (now - last < GAP) return false;
        last = now;
        int power = Math.min(100, strength);
        VibrationEffect effect;
        if (primitives(pattern)) {
            VibrationEffect.Composition mix = VibrationEffect.startComposition();
            for (int[] row : pattern.primitives) mix.addPrimitive(row[0], row[1] * power / 10000f, row[2]);
            effect = mix.compose();
        } else if (amplitudes) {
            effect = VibrationEffect.createWaveform(pattern.timings, pattern.scaled(power), -1);
        } else {
            effect = VibrationEffect.createWaveform(pattern.timings, -1);
        }
        try {
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
                vibrator.vibrate(effect, VibrationAttributes.createForUsage(VibrationAttributes.USAGE_MEDIA));
            } else {
                vibrator.vibrate(effect, new AudioAttributes.Builder().setUsage(AudioAttributes.USAGE_GAME).build());
            }
            return true;
        } catch (RuntimeException refused) {
            // Some firmware rejects an effect it claims to support: the game goes on in silence.
            return false;
        }
    }

    private boolean primitives(HapticPatterns.Pattern pattern) {
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.S) return false;
        for (int[] row : pattern.primitives) if (!vibrator.areAllPrimitivesSupported(row[0])) return false;
        return true;
    }

    /** A single touch pulse that follows the system preference for touch feedback. */
    @JavascriptInterface public void waveReady() {
        activity.runOnUiThread(() -> {
            if (page && !background && game.hasWindowFocus() && AssetOrigin.ENTRY.equals(game.getUrl())) {
                game.performHapticFeedback(HapticFeedbackConstants.VIRTUAL_KEY);
            }
        });
    }
}
