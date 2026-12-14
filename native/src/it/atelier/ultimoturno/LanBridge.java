package it.atelier.ultimoturno;

import android.content.ClipData;
import android.content.ClipboardManager;
import android.content.Context;
import android.content.Intent;
import android.os.Build;
import android.webkit.JavascriptInterface;
import android.webkit.WebView;
import android.widget.Toast;
import java.io.IOException;
import java.util.concurrent.atomic.AtomicBoolean;
import org.json.JSONArray;

/** JavaScript receives strings via a bounded queue. No peer data is evaluated as script. */
public final class LanBridge {
    private static final String PUMP =
        "(()=>{const b=window.TurnoLAN,c=window.UTCoop;if(!b||!c)return;" +
        "for(let i=0;i<16;i++){const raw=b.poll();if(!raw)break;" +
        "const e=JSON.parse(raw);c.receive(e[0],e[1])}})()";
    private final WebView view;
    private final String relay;
    private final AtomicBoolean scheduled = new AtomicBoolean();
    private final LanTransport lan = new LanTransport(this::signal);
    private volatile boolean active;

    LanBridge(WebView view, String relay) {
        this.view = view;
        this.relay = relay;
    }

    void loaded(boolean enabled) {
        active = enabled;
        if (!enabled) lan.close();
    }

    void dispose() {
        active = false;
        lan.dispose();
    }

    private void signal() {
        if (!active || !scheduled.compareAndSet(false, true)) return;
        view.post(() -> {
            if (!active || !AssetOrigin.ENTRY.equals(view.getUrl())) {
                scheduled.set(false);
                return;
            }
            view.evaluateJavascript(PUMP, ignored -> {
                scheduled.set(false);
                if (active && lan.hasEvents()) signal();
            });
        });
    }

    @JavascriptInterface public String relayUrl() { return relay; }
    // Expose only a structured room invitation. No arbitrary share payloads,
    // direct recipients, clipboard reads or additional Android permissions.
    @JavascriptInterface public boolean invite(String code, String ip, boolean share) {
        if (!active || code == null || !code.matches("[0-9]{8}") || ip == null) return false;
        if (!ip.isEmpty()) {
            try { LanTransport.privateIP(ip); }
            catch (IOException invalid) { return false; }
        }
        final String ticket = code.substring(0, 4) + " " + code.substring(4)
                + (ip.isEmpty() ? "" : "\nIP " + ip);
        final String title = "Ultimo Turno · " + (ip.isEmpty() ? "Internet" : "Wi-Fi");
        return view.post(() -> {
            if (!active || !AssetOrigin.ENTRY.equals(view.getUrl())) return;
            Context context = view.getContext();
            try {
                if (share) {
                    Intent send = new Intent(Intent.ACTION_SEND).setType("text/plain")
                            .putExtra(Intent.EXTRA_TEXT, title + "\nCodice " + ticket);
                    context.startActivity(Intent.createChooser(send, "Condividi l’invito"));
                } else {
                    ClipboardManager clipboard = context.getSystemService(ClipboardManager.class);
                    clipboard.setPrimaryClip(ClipData.newPlainText(title, ticket));
                    if (Build.VERSION.SDK_INT < 33)
                        Toast.makeText(context, ip.isEmpty() ? "Codice copiato" : "Codice e IP copiati",
                                Toast.LENGTH_SHORT).show();
                }
            } catch (RuntimeException unavailable) {
                Toast.makeText(context, share ? "Condivisione non disponibile" : "Copia non disponibile",
                        Toast.LENGTH_SHORT).show();
            }
        });
    }
    @JavascriptInterface public boolean host() { return active && lan.start(true, null, null); }
    @JavascriptInterface public boolean join(String ip, String code) {
        return active && lan.start(false, ip, code);
    }
    @JavascriptInterface public boolean send(String text) { return active && lan.send(text); }
    @JavascriptInterface public void close() { lan.close(); }
    @JavascriptInterface public String poll() {
        LanTransport.Event event = active ? lan.poll() : null;
        return event == null ? "" : new JSONArray().put(event.kind).put(event.text).toString();
    }
}
