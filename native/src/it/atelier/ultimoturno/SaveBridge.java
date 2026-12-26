package it.atelier.ultimoturno;

import android.app.Activity;
import android.content.ActivityNotFoundException;
import android.content.Intent;
import android.net.Uri;
import android.webkit.JavascriptInterface;
import android.webkit.WebView;
import android.widget.Toast;
import java.io.File;
import java.io.FileInputStream;
import java.io.FileOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.nio.charset.StandardCharsets;
import org.json.JSONException;
import org.json.JSONObject;

/**
 * Internal copy of the save, files chosen by the player through the system
 * picker, and the optional check on the official site. The page never picks a
 * path or an address, and no storage permission is needed.
 */
public final class SaveBridge {
    static final int EXPORT = 41, IMPORT = 42;
    private final Activity activity;
    private final WebView view;
    private final SaveFiles files;
    private final File outgoing;
    private final String site;
    private final boolean online;
    private volatile boolean active, checking;

    SaveBridge(Activity activity, WebView view, String site, boolean online) {
        this.activity = activity;
        this.view = view;
        this.site = site;
        this.online = online;
        files = new SaveFiles(activity.getFilesDir());
        outgoing = new File(activity.getCacheDir(), "esportazione.json");
    }

    void loaded(boolean enabled) { active = enabled; }

    @JavascriptInterface public boolean store(String text) { return files.store(text); }

    @JavascriptInterface public String load() { return files.load(); }

    /** 0: no site in this build. 1: it can only be opened. 2: it can also be read. */
    @JavascriptInterface public int site() { return site.isEmpty() ? 0 : online ? 2 : 1; }

    @JavascriptInterface public String version() {
        try {
            android.content.pm.PackageInfo info = activity.getPackageManager()
                    .getPackageInfo(activity.getPackageName(), 0);
            return new JSONObject().put("versionCode", info.getLongVersionCode())
                    .put("versionName", info.versionName).toString();
        } catch (android.content.pm.PackageManager.NameNotFoundException | JSONException missing) {
            return "{}";
        }
    }

    @JavascriptInterface public boolean exportFile(String name, String text) {
        if (!active || name == null || !name.matches("[a-z0-9-]{1,60}\\.json") || text == null) return false;
        byte[] body = text.getBytes(StandardCharsets.UTF_8);
        if (body.length > SaveFiles.LIMIT) return false;
        // On disk, because Android may stop the game while the picker is open.
        try (FileOutputStream out = new FileOutputStream(outgoing)) {
            out.write(body);
        } catch (IOException full) {
            return false;
        }
        return pick(new Intent(Intent.ACTION_CREATE_DOCUMENT).addCategory(Intent.CATEGORY_OPENABLE)
                .setType("application/json").putExtra(Intent.EXTRA_TITLE, name), EXPORT);
    }

    @JavascriptInterface public boolean importFile() {
        // Several file managers give .json files a generic type.
        return active && pick(new Intent(Intent.ACTION_OPEN_DOCUMENT).addCategory(Intent.CATEGORY_OPENABLE)
                .setType("*/*").putExtra(Intent.EXTRA_MIME_TYPES,
                        new String[]{"application/json", "text/plain", "application/octet-stream"}), IMPORT);
    }

    @JavascriptInterface public boolean openSite() {
        if (!active || site.isEmpty()) return false;
        return activity.getWindow().getDecorView().post(() -> {
            try {
                activity.startActivity(new Intent(Intent.ACTION_VIEW, Uri.parse(site)));
            } catch (ActivityNotFoundException none) {
                notice("Nessun browser disponibile");
            }
        });
    }

    /** Reads versione.json from the fixed site; the answer reaches UTSave.version. */
    @JavascriptInterface public boolean checkUpdate() {
        if (!active || site() != 2 || checking) return false;
        checking = true;
        Thread request = new Thread(() -> {
            String answer = "";
            HttpURLConnection link = null;
            try {
                link = (HttpURLConnection) new URL(site + "versione.json").openConnection();
                link.setConnectTimeout(6000);
                link.setReadTimeout(6000);
                link.setInstanceFollowRedirects(false);
                link.setUseCaches(false);
                if (link.getResponseCode() == 200) {
                    try (InputStream in = link.getInputStream()) {
                        JSONObject found = new JSONObject(
                                new String(SaveFiles.bytes(in, 4096), StandardCharsets.UTF_8));
                        answer = new JSONObject().put("versionCode", found.getInt("versionCode"))
                                .put("versionName", found.getString("versionName")).toString();
                    }
                }
            } catch (IOException | JSONException | RuntimeException unavailable) {
                answer = "";
            } finally {
                if (link != null) link.disconnect();
                checking = false;
            }
            tell("version", JSONObject.quote(answer));
        }, "turno-versione");
        request.setDaemon(true);
        request.start();
        return true;
    }

    private boolean pick(Intent intent, int request) {
        return view.post(() -> {
            try {
                activity.startActivityForResult(intent, request);
            } catch (ActivityNotFoundException none) {
                notice("Selettore dei file non disponibile");
            }
        });
    }

    void result(int request, int outcome, Intent data) {
        Uri file = outcome == Activity.RESULT_OK && data != null ? data.getData() : null;
        if (request == EXPORT) {
            boolean written = file != null && copyOut(file);
            outgoing.delete();
            if (file != null) notice(written ? "File salvato" : "Salvataggio del file non riuscito");
            tell("exported", String.valueOf(written));
        } else if (request == IMPORT && file != null) {
            String text = "";
            try (InputStream in = activity.getContentResolver().openInputStream(file)) {
                if (in != null) text = new String(SaveFiles.bytes(in, SaveFiles.LIMIT), StandardCharsets.UTF_8);
            } catch (IOException | RuntimeException unreadable) {
                text = "";
            }
            tell("imported", JSONObject.quote(text));
        }
    }

    private boolean copyOut(Uri file) {
        try (InputStream in = new FileInputStream(outgoing);
             OutputStream out = activity.getContentResolver().openOutputStream(file, "wt")) {
            if (out == null) return false;
            out.write(SaveFiles.bytes(in, SaveFiles.LIMIT));
            return true;
        } catch (IOException | RuntimeException refused) {
            return false;
        }
    }

    /** The argument is always a JSON literal: file contents never run as script. */
    private void tell(String event, String literal) {
        final String safe = literal.replace("\u2028", "\\u2028").replace("\u2029", "\\u2029");
        view.post(() -> {
            if (active && AssetOrigin.ENTRY.equals(view.getUrl()))
                view.evaluateJavascript("window.UTSave?." + event + "?.(" + safe + ")", null);
        });
    }

    private void notice(String text) {
        activity.runOnUiThread(() -> Toast.makeText(activity, text, Toast.LENGTH_SHORT).show());
    }
}
