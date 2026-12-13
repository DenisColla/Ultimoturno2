package it.atelier.ultimoturno;

import android.webkit.JavascriptInterface;
import android.webkit.WebView;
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
