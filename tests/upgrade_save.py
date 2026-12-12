"""Verify that replacing one APK's offline assets preserves an existing player's saves."""
import argparse
from pathlib import Path
from shutil import copytree
from tempfile import TemporaryDirectory
from zipfile import ZipFile

from game_harness import visit


def install_assets(source, destination):
    if source.is_dir():
        copytree(source, destination)
    else:
        with ZipFile(source) as apk:
            for name in apk.namelist():
                parts = Path(name).parts
                if len(parts) < 2 or parts[0] != 'assets' or '..' in parts or name.endswith('/'):
                    continue
                file = destination.joinpath(*parts[1:])
                file.parent.mkdir(parents=True, exist_ok=True)
                file.write_bytes(apk.read(name))
    assert (destination / 'index.html').is_file(), source


def check(previous, update, browser):
    with TemporaryDirectory() as tmp:
        root = Path(tmp)
        installed = root / 'installed'
        install_assets(previous, installed)
        install_assets(update, root / 'update')
        with visit(installed, 'tablet', browser) as (_, page, errors, remote):
            page.locator('#homeEditor').tap()
            page.locator('#profileName').fill('Nuvola')
            page.locator('#saveLook').tap()
            page.locator('#backBtn').tap()
            page.locator('#homeSettings').tap()
            page.locator('#southpaw').check()
            slider = page.locator('#sensitivity')
            slider.press('End')
            for _ in range(6):
                slider.press('ArrowLeft')
            page.locator('#backBtn').tap()

            # A pre-existing campaign fixture from the old progress format.
            progress = {'unlocked': 5, 'best': {'1': 1140, '2': 2210}, 'completed': False}
            page.evaluate("p => localStorage.setItem('ultimo-turno.progress.1', JSON.stringify(p))", progress)
            before = page.evaluate('() => ({profiles: ArcUI.profiles(), settings: ArcUI.settings})')
            assert any(p['name'] == 'Nuvola' for p in before['profiles'])
            assert before['settings']['leftHanded'] and abs(before['settings']['sensitivity']-1.6) < 1e-8

            # Preserve the WebView's origin and user profile during replacement.
            page.goto('about:blank')
            installed.rename(root / 'previous')
            (root / 'update').rename(installed)
            page.goto('https://appassets.androidplatform.net/assets/index.html', wait_until='domcontentloaded')
            page.wait_for_function('window.ArcGame?.getSnapshot && window.ArcUI')
            after = page.evaluate('() => ({profiles: ArcUI.profiles(), settings: ArcUI.settings})')
            assert after == before, after
            assert page.evaluate('ArcGame.getSnapshot().unlocked') == 5
            assert page.evaluate("JSON.parse(localStorage.getItem('ultimo-turno.progress.1'))") == progress
            page.locator('#homeArcade').tap()
            assert page.locator('[data-level="5"]').is_enabled() and not page.locator('[data-level="6"]').is_enabled()
            assert not errors and not remote, (errors, remote)
            print('Conservati profilo zombie, comandi mancini, sensibilità, punteggi e livello sbloccato.')


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('previous', type=Path)
    parser.add_argument('update', type=Path)
    parser.add_argument('--browser')
    args = parser.parse_args()
    check(args.previous, args.update, args.browser)
