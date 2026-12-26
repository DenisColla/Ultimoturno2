package it.atelier.ultimoturno;

import java.net.URI;
import java.net.URISyntaxException;
import java.util.Locale;

final class AssetOrigin {
    static final String ENTRY = "https://appassets.androidplatform.net/assets/index.html";

    static String assetPath(String url) {
        try {
            URI uri = new URI(url);
            if (!"https".equals(uri.getScheme()) || !"appassets.androidplatform.net".equals(uri.getHost())
                || uri.getRawUserInfo() != null || uri.getPort() != -1) return null;
            String path = uri.getPath();
            if (path == null || !path.startsWith("/assets/") || path.indexOf('\\') >= 0) return null;
            String raw = uri.getRawPath().toLowerCase(Locale.ROOT);
            if (raw.contains("%2f") || raw.contains("%5c") || raw.contains("%25")) return null;
            String file = path.substring(8);
            for (int i = 0; i < file.length(); i++) {
                if (Character.isISOControl(file.charAt(i))) return null;
            }
            for (String part : file.split("/", -1)) {
                if (part.isEmpty() || ".".equals(part) || "..".equals(part)) return null;
            }
            return file;
        } catch (URISyntaxException badUrl) {
            return null;
        }
    }

    static String mime(String path) {
        String ext = path.substring(path.lastIndexOf('.') + 1).toLowerCase(Locale.ROOT);
        switch (ext) {
            case "html": return "text/html";
            case "css": return "text/css";
            case "js": case "mjs": return "application/javascript";
            case "json": return "application/json";
            case "webp": return "image/webp";
            case "jpg": case "jpeg": return "image/jpeg";
            case "png": return "image/png";
            case "svg": return "image/svg+xml";
            case "ttf": return "font/ttf";
            case "otf": return "font/otf";
            case "woff": return "font/woff";
            case "woff2": return "font/woff2";
            case "glb": return "model/gltf-binary";
            case "gltf": return "model/gltf+json";
            case "ogg": case "opus": return "audio/ogg";
            case "wav": return "audio/wav";
            default: return "application/octet-stream";
        }
    }
}
