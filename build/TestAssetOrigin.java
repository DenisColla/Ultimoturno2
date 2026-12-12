package it.atelier.ultimoturno;

public final class TestAssetOrigin {
    public static void main(String[] args) {
        String origin = "https://appassets.androidplatform.net";
        String[] blocked = {
            "file:///android_asset/index.html", "https://example.net/assets/a.js", "http://appassets.androidplatform.net/assets/a.js",
            "https://appassets.androidplatform.net.attacker.invalid/assets/a", "https://appassets.androidplatform.net@evil.invalid/assets/a",
            "https://user@appassets.androidplatform.net/assets/a", "https://appassets.androidplatform.net:8080/assets/a",
            origin + "/other/one.js", origin + "/assets/./entry", origin + "/assets/../file",
            origin + "/assets/%2e%2e/file", origin + "/assets/part%2Ffile", origin + "/assets/%252e%252e/file",
            origin + "/assets/%5cfile", origin + "/assets/%00a.js", origin + "/assets///x.js", origin + "/assets/"
        };
        for (String url : blocked) if (AssetOrigin.assetPath(url) != null) throw new AssertionError(url);
        String[] accepted = {"index.html", "actors.js", "world-media/pavimento.webp", "ui-fonts/condensed.ttf"};
        for (String name : accepted) {
            if (!name.equals(AssetOrigin.assetPath(origin + "/assets/" + name + "?v=1"))) throw new AssertionError(name);
        }
        if (!"font/ttf".equals(AssetOrigin.mime(accepted[3])) || !"image/webp".equals(AssetOrigin.mime(accepted[2]))
            || !"text/css".equals(AssetOrigin.mime("ui.css")) || !"application/javascript".equals(AssetOrigin.mime("actors.js")))
            throw new AssertionError("MIME");
        System.out.println("OK · 16 rejected URLs, four permitted paths, four MIME checks");
    }
}
