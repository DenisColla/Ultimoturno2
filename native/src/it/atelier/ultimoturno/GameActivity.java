package it.atelier.ultimoturno;

import android.app.Activity;
import android.app.AlertDialog;
import android.graphics.Color;
import android.graphics.Insets;
import android.content.res.AssetManager;
import android.os.Build;
import android.os.Bundle;
import android.view.DisplayCutout;
import android.view.View;
import android.view.WindowInsets;
import android.view.WindowInsetsController;
import android.view.WindowManager;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.RenderProcessGoneDetail;
import java.io.ByteArrayInputStream;
import java.io.InputStream;
import java.io.IOException;
import java.util.Collections;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;

public final class GameActivity extends Activity {
    private WebView game;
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
        settings.setAllowContentAccess(false);
        settings.setAllowFileAccess(false);
        settings.setBlockNetworkLoads(true);
        settings.setMixedContentMode(WebSettings.MIXED_CONTENT_NEVER_ALLOW);
        settings.setTextZoom(100);
        settings.setSupportZoom(false);
        game.setWebViewClient(new WebViewClient() {
            @Override public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest request) {
                return !"index.html".equals(AssetOrigin.assetPath(request.getUrl().toString()));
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
                            Collections.singletonMap("Cache-Control", "no-store"), bytes);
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
