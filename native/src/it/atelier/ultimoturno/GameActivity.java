package it.atelier.ultimoturno;

import android.app.Activity;
import android.app.AlertDialog;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.graphics.Bitmap;
import android.graphics.Color;
import android.graphics.Insets;
import android.content.res.AssetManager;
import android.os.Build;
import android.os.Bundle;
import android.view.DisplayCutout;
import android.view.HapticFeedbackConstants;
import android.view.View;
import android.view.WindowInsets;
import android.view.WindowInsetsController;
import android.view.WindowManager;
import android.webkit.JavascriptInterface;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.RenderProcessGoneDetail;
import java.io.ByteArrayInputStream;
import java.io.InputStream;
import java.io.IOException;
import java.util.Collections;
import java.util.HashMap;
import java.util.Map;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;

public final class GameActivity extends Activity {
    private WebView game;
    private LanBridge lan;
    private SaveBridge saves;
    private boolean ready;
    private boolean inBackground;
    private final int[] safe = new int[4];

    @Override public void onCreate(Bundle state) {
        super.onCreate(state);
        getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
        getWindow().setNavigationBarContrastEnforced(false);
        getWindow().setStatusBarContrastEnforced(false);
        try {
            game = new WebView(this);
        } catch (RuntimeException unavailable) {
            showWebViewHelp();
            return;
        }
        game.setBackgroundColor(Color.rgb(15, 27, 28));
        game.setVerticalScrollBarEnabled(false);
        game.setHorizontalScrollBarEnabled(false);
        game.setOverScrollMode(View.OVER_SCROLL_NEVER);
        WebSettings settings = game.getSettings();
        settings.setJavaScriptEnabled(true);
        settings.setDomStorageEnabled(true);
        // Only local assets are served. Let Web Audio follow the flag reveal
        // without waiting for a touch. The intro video remains muted.
        settings.setMediaPlaybackRequiresUserGesture(false);
        settings.setAllowContentAccess(false);
        settings.setAllowFileAccess(false);
        final boolean coop = "it.atelier.ultimoturno.samurai".equals(getPackageName())
                || "it.atelier.ultimoturno.online".equals(getPackageName());
        final String relay = coop ? configured("RELAY") : "";
        settings.setBlockNetworkLoads(relay.isEmpty());
        final Map<String, String> pageHeaders = new HashMap<>();
        pageHeaders.put("Cache-Control", "no-store");
        if (coop) {
            // HTTP(S) resources are still served exclusively from assets below. The
            // optional WebSocket is pinned to one build-time endpoint by the page CSP.
            pageHeaders.put("Content-Security-Policy", "default-src 'none'; script-src 'self' 'wasm-unsafe-eval'; "
                + "style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; media-src 'self' blob:; "
                + "font-src 'self'; base-uri 'none'; frame-src 'none'; object-src 'none'; form-action 'none'; "
                + "connect-src https://appassets.androidplatform.net blob:" + (relay.isEmpty() ? "" : " " + relay));
            lan = new LanBridge(game, relay);
            game.addJavascriptInterface(lan, "TurnoLAN");
        }
        settings.setMixedContentMode(WebSettings.MIXED_CONTENT_NEVER_ALLOW);
        saves = new SaveBridge(this, game, configured("SITE"), coop);
        game.addJavascriptInterface(saves, "TurnoSave");
        // A single, system-controlled touch pulse. No waveform or duration is
        // accepted from the WebView, and no vibration permission is needed.
        game.addJavascriptInterface(new Object() {
            @JavascriptInterface public void waveReady() {
                runOnUiThread(() -> {
                    if (ready && !inBackground && game != null && game.hasWindowFocus()
                            && AssetOrigin.ENTRY.equals(game.getUrl())) {
                        game.performHapticFeedback(HapticFeedbackConstants.VIRTUAL_KEY);
                    }
                });
            }
        }, "TurnoHaptics");
        settings.setTextZoom(100);
        settings.setSupportZoom(false);
        game.setWebViewClient(new WebViewClient() {
            @Override public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest request) {
                return !request.isForMainFrame() || !AssetOrigin.ENTRY.equals(request.getUrl().toString());
            }

            @Override public void onPageStarted(WebView view, String url, Bitmap icon) {
                if (lan != null) lan.loaded(false);
                if (saves != null) saves.loaded(false);
            }

            @Override public WebResourceResponse shouldInterceptRequest(WebView view, WebResourceRequest request) {
                String file = AssetOrigin.assetPath(request.getUrl().toString());
                if (file != null && "GET".equals(request.getMethod())) {
                    try {
                        InputStream bytes = getAssets().open(file, AssetManager.ACCESS_STREAMING);
                        String mime = AssetOrigin.mime(file);
                        String charset = mime.startsWith("text/") || mime.endsWith("javascript") || mime.endsWith("json")
                            ? "UTF-8" : null;
                        return new WebResourceResponse(mime, charset, 200, "OK",
                            "index.html".equals(file) ? pageHeaders
                                : Collections.singletonMap("Cache-Control", "no-store"), bytes);
                    } catch (IOException missing) {
                        // Return a local response for missing assets as well. Never fall through to a network load.
                    }
                }
                return new WebResourceResponse("text/plain", "UTF-8", 404, "Not Found",
                    Collections.<String,String>emptyMap(), new ByteArrayInputStream(new byte[0]));
            }

            @Override public void onPageFinished(WebView view, String url) {
                if (!url.equals(AssetOrigin.ENTRY)) return;
                // This probe must also run on an old provider that cannot parse the game scripts.
                view.evaluateJavascript("window.ArcGame ? 1 : (document.querySelector('[role=alert]') ? 2 : 0)", value -> {
                    if (view != game || isFinishing() || isDestroyed()) return;
                    if ("1".equals(value)) {
                        ready = true;
                        if (lan != null) lan.loaded(true);
                        if (saves != null) saves.loaded(true);
                        publishInsets();
                        if (inBackground) notifyBackground();
                    } else if (!"2".equals(value)) {
                        showWebViewHelp();
                    }
                });
            }

            @Override public boolean onRenderProcessGone(WebView view, RenderProcessGoneDetail detail) {
                if (view != game) return true;
                ready = false;
                if (lan != null) { lan.dispose(); lan = null; }
                if (saves != null) { saves.loaded(false); saves = null; }
                game = null;
                removeWebView(view);
                if (!isFinishing() && !isDestroyed()) {
                    new AlertDialog.Builder(GameActivity.this)
                        .setTitle("Il motore grafico si è fermato")
                        .setMessage("Puoi riaprire il gioco. I livelli già sbloccati restano disponibili.")
                        .setPositiveButton("Riapri gioco", (dialog, button) -> recreate())
                        .setNegativeButton("Esci", (dialog, button) -> finish())
                        .setOnCancelListener(dialog -> finish())
                        .show();
                }
                return true;
            }
        });
        game.setOnApplyWindowInsetsListener((view, insets) -> {
            Insets system = insets.getSystemGestureInsets();
            DisplayCutout cutout = insets.getDisplayCutout();
            float density = getResources().getDisplayMetrics().density;
            int[] next = {
                pixels(Math.max(system.left, cutout == null ? 0 : cutout.getSafeInsetLeft()), density),
                pixels(Math.max(system.top, cutout == null ? 0 : cutout.getSafeInsetTop()), density),
                pixels(Math.max(system.right, cutout == null ? 0 : cutout.getSafeInsetRight()), density),
                pixels(Math.max(system.bottom, cutout == null ? 0 : cutout.getSafeInsetBottom()), density)
            };
            if (!java.util.Arrays.equals(next, safe)) {
                System.arraycopy(next, 0, safe, 0, safe.length);
                if (ready) publishInsets();
            }
            return view.onApplyWindowInsets(insets);
        });
        setContentView(game);
        immersive();
        game.requestApplyInsets();
        game.loadUrl(AssetOrigin.ENTRY);
    }

    @Override protected void onActivityResult(int request, int outcome, Intent data) {
        super.onActivityResult(request, outcome, data);
        if (saves != null) saves.result(request, outcome, data);
    }

    private String configured(String name) {
        try {
            Bundle data = getPackageManager().getApplicationInfo(getPackageName(), PackageManager.GET_META_DATA).metaData;
            return data == null ? "" : data.getString("it.atelier.ultimoturno." + name, "");
        } catch (PackageManager.NameNotFoundException missing) {
            return "";
        }
    }

    private static int pixels(int nativePixels, float density) {
        return (int) Math.ceil(nativePixels / density);
    }

    private void showWebViewHelp() {
        new AlertDialog.Builder(this)
            .setTitle("Il gioco non riesce ad avviarsi")
            .setMessage("Aggiorna Android System WebView dal Play Store, poi riapri Ultimo Turno.")
            .setPositiveButton("Chiudi", (dialog, button) -> finish())
            .setOnCancelListener(dialog -> finish())
            .show();
    }

    private void publishInsets() {
        String[] edges = {"left", "top", "right", "bottom"};
        StringBuilder script = new StringBuilder("(()=>{const s=document.documentElement.style;");
        for (int i = 0; i < edges.length; i++) {
            script.append("s.setProperty('--native-safe-").append(edges[i])
                .append("','").append(safe[i]).append("px');");
        }
        game.evaluateJavascript(script.append("})()").toString(), null);
    }

    private void immersive() {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.R) {
            getWindow().setDecorFitsSystemWindows(false);
            WindowInsetsController c = getWindow().getDecorView().getWindowInsetsController();
            if (c != null) {
                c.setSystemBarsBehavior(WindowInsetsController.BEHAVIOR_SHOW_TRANSIENT_BARS_BY_SWIPE);
                c.hide(WindowInsets.Type.systemBars());
            }
        } else {
            getWindow().getDecorView().setSystemUiVisibility(
                View.SYSTEM_UI_FLAG_LAYOUT_STABLE | View.SYSTEM_UI_FLAG_LAYOUT_HIDE_NAVIGATION |
                View.SYSTEM_UI_FLAG_LAYOUT_FULLSCREEN | View.SYSTEM_UI_FLAG_HIDE_NAVIGATION |
                View.SYSTEM_UI_FLAG_FULLSCREEN | View.SYSTEM_UI_FLAG_IMMERSIVE_STICKY);
        }
    }

    @Override public void onWindowFocusChanged(boolean focused) {
        super.onWindowFocusChanged(focused);
        if (focused) immersive();
    }

    private void notifyBackground() {
        game.evaluateJavascript("window.ArcGame?.background?.()", null);
    }

    @Override protected void onPause() {
        inBackground = true;
        if (game != null) {
            if (ready) notifyBackground();
            game.onPause();
        }
        super.onPause();
    }

    @Override protected void onResume() {
        super.onResume();
        inBackground = false;
        if (game != null) {
            game.onResume();
            if (ready) game.evaluateJavascript("window.ArcGame?.foreground?.()", null);
        }
        immersive();
    }

    @Override public void onBackPressed() {
        if (!ready || game == null) {
            super.onBackPressed();
            return;
        }
        game.evaluateJavascript("window.ArcGame?.back?.() ?? false", value -> {
            if ("false".equals(value) && !isFinishing() && !isDestroyed()) finish();
        });
    }

    @Override protected void onDestroy() {
        ready = false;
        if (lan != null) { lan.dispose(); lan = null; }
        if (saves != null) { saves.loaded(false); saves = null; }
        if (game != null) {
            game.stopLoading();
            removeWebView(game);
            game = null;
        }
        super.onDestroy();
    }

    private static void removeWebView(WebView view) {
        if (view.getParent() instanceof android.view.ViewGroup) {
            ((android.view.ViewGroup) view.getParent()).removeView(view);
        }
        view.destroy();
    }
}
