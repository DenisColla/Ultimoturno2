"""Exercise the actual HUD and touch preference offline, without a GPU or a server."""
from pathlib import Path
import os
from playwright.sync_api import sync_playwright

assets = Path(__file__).resolve().parents[1] / "build_apk/assets"
url = "https://appassets.androidplatform.net/assets/"
with sync_playwright() as pw:
    browser = pw.chromium.launch(executable_path=os.getenv("CHROME") or None)
    page = browser.new_page(viewport={"width": 915, "height": 412}, is_mobile=True, has_touch=True, offline=True)
    errors = []
    page.on("pageerror", lambda e: errors.append(str(e)))
    def resource(route):
        path = route.request.url
        name = path.removeprefix(url)
        if path.startswith(url) and name in {
            "index.html", "ui.js", "wave-hud.js", "wave-hud.css", "ui.css", "sword-pose.js",
            "ui-fonts/BarlowCondensed-Bold.ttf",
        }:
            route.fulfill(path=assets / name)
        else:
            route.abort()
    page.route("**/*", resource)
    page.add_init_script("""window.ArcEconomy={format: n=>n.toLocaleString('it-IT')+' Lek'};
        window.pulses=0;window.TurnoHaptics={waveReady(){pulses++}};""")
    page.goto(url + "index.html")
    page.evaluate("ArcUI.init({});ArcUI.openMenu();document.getElementById('homeSettings').click()")
    toggle = page.locator("#waveHaptics")
    assert not toggle.is_checked()
    page.evaluate("document.getElementById('waveHaptics').click()")
    assert page.evaluate("localStorage.getItem('turno.waveHaptics')") == "1"
    page.reload()
    page.evaluate("ArcUI.init({});ArcUI.openMenu();document.getElementById('homeSettings').click()")
    assert toggle.is_checked()
    page.evaluate("ArcUI.openMenu();ArcUI.showGame()")
    ring = page.locator("#waveRing")
    cue = ring.locator(".ringCue")
    assert not ring.is_visible()
    for runs, (mode, w, h) in enumerate([("training", 915, 412), ("arcade", 640, 360), ("coop", 1280, 800)], 1):
        page.set_viewport_size({"width": w, "height": h})
        page.evaluate("""mode=>ArcUI.updateHUD({mode,hp:100,weapon:'sword',weapons:['sword'],overdrive:0,
          overdriveIn:41.5,flaming:false,slash:3,slashProgress:-1,points:7000000,armor:75})""", mode)
        assert ring.is_visible() and not cue.is_visible()
        assert page.locator("#swordCharge").inner_text().split() == ["Fuoco", "fra", "42", "s"]
        for strike in range(4):
            page.evaluate("slash=>ArcUI.updateHUD({slash,slashProgress:.5})", strike)
            assert ring.get_attribute("data-step") == str(strike)
            assert cue.is_visible() == (strike == 3)
            for phase in (.8, -1, -1):
                page.evaluate("p=>ArcUI.updateHUD({slashProgress:p})", phase)
                assert cue.is_visible() == (strike == 2)
                assert ring.get_attribute("data-step") == str((strike + 1) % 4)
            if strike == 2:
                page.evaluate("ArcUI.updateHUD({overdrive:7.5,flaming:true})")
                assert page.locator("#swordCharge").inner_text().split() == ["Fuoco", "per", "8", "s"]
                assert page.evaluate("pulses") == runs
        assert page.evaluate("pulses") == runs
        page.evaluate("ArcUI.updateHUD({weapon:'pistol',weapons:['pistol'],overdrive:0,flaming:false})")
        assert not ring.is_visible() and not page.locator("#swordCharge").is_visible()
    page.evaluate("""ArcUI.updateHUD({weapon:'sword',weapons:['sword'],hp:0,down:true,slash:2,slashProgress:-1});
        ArcUI.updateHUD({hp:100,down:false})""")
    assert page.evaluate("pulses") == 3
    page.evaluate("""ArcUI.openMenu();document.getElementById('homeSettings').click();
        document.getElementById('waveHaptics').click();ArcUI.openMenu();ArcUI.showGame();
        ArcUI.updateHUD({slash:1,slashProgress:-1});ArcUI.updateHUD({slash:2,slashProgress:-1})""")
    assert page.evaluate("pulses") == 3
    assert not errors, errors
    browser.close()
    print("OK wave ring, timer and one optional pulse per combo in Training, Arcade and co-op")
