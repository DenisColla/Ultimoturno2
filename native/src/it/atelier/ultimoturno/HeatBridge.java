package it.atelier.ultimoturno;

import android.app.Activity;
import android.content.Context;
import android.os.Build;
import android.os.PowerManager;
import android.webkit.JavascriptInterface;

/** TurnoHeat: how hot the phone says it is, so the page can lighten the picture before Android throttles. */
final class HeatBridge {
    private final PowerManager power;

    HeatBridge(Activity activity) {
        power = (PowerManager) activity.getSystemService(Context.POWER_SERVICE);
    }

    /** 0: normal, 1: light, 2: moderate, 3 and above: severe. -1: unknown. */
    @JavascriptInterface public int level() {
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.Q || power == null) return -1;
        try {
            return power.getCurrentThermalStatus();
        } catch (RuntimeException unavailable) {
            return -1;
        }
    }
}
