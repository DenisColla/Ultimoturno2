"""Run offline browser tests on the web assets used by the actual game APK."""
from pathlib import Path
from zipfile import ZipFile
from tempfile import TemporaryDirectory
from contextlib import contextmanager
import os
import mimetypes
from urllib.parse import unquote, urlsplit

from playwright.sync_api import sync_playwright


DEVICES = {'phone': (915, 412), 'tablet': (1280, 800)}


# Each zombie archetype keeps its five maps once it has been met. Which ones turn
# up is drawn at random, so they are counted apart, against their own ceiling.
ARCHETYPE_MAPS = """()=>{
 const live=window.archetypeMaps=new Set(),proto=THREE.EventDispatcher.prototype,add=proto.addEventListener;
 proto.addEventListener=function(type,fn){
  if(type==='dispose'&&this.isTexture&&/(face|outfit)_z\\d/.test(this.image?.src||'')&&!live.has(this)){
   live.add(this);add.call(this,'dispose',()=>live.delete(this))
  }
  return add.call(this,type,fn)
 }
}"""


def add_modules(page, *stop):
    """Load the game modules as index.html does, without starting main.js."""
    names = page.evaluate("""async () => [...(await (await fetch('index.html')).text())
        .matchAll(/<script defer src="([^"]+)"/g)].map(row => row[1])""")
    loaded = page.evaluate("[...document.scripts].map(s => s.getAttribute('src')?.split('/').pop())")
    # UI modules need the markup of index.html; combat rules and rigs do not.
    skip = {'main.js', 'ui.js', 'touch-layout.js', 'graphics.js', *loaded, *stop}
    for name in names:
        if name not in skip:
            page.add_script_tag(url=name)


@contextmanager
def visit(source, device, binary, render=True, init_script=None, full_menu=True):
    with TemporaryDirectory() as tmp, sync_playwright() as pw:
        source = Path(source).resolve()
        if source.is_file():
            with ZipFile(source) as apk:
                for item in apk.infolist():
                    parts = Path(item.filename).parts
                    if parts and parts[0] == 'assets' and '..' not in parts:
                        apk.extract(item, tmp)
            assets = Path(tmp) / 'assets'
        else:
            assets = source
        if not (assets / 'index.html').is_file():
            raise ValueError(f'No game entry point inside {source}')
        browser = pw.chromium.launch(executable_path=binary or os.getenv('CHROME') or None,
            args=['--no-sandbox','--disable-dev-shm-usage','--use-angle=swiftshader','--enable-unsafe-swiftshader',
                  '--autoplay-policy=no-user-gesture-required'])
        width, height = DEVICES[device]
        context = browser.new_context(viewport={'width': width, 'height': height}, device_scale_factor=1,
            is_mobile=True, has_touch=True, offline=True)
        origin = 'https://appassets.androidplatform.net'
        base = origin + '/assets/'
        def local_asset(route):
            uri=urlsplit(route.request.url)
            if uri.netloc!='appassets.androidplatform.net' or not uri.path.startswith('/assets/'):
                route.abort()
                return
            candidate=(assets / unquote(uri.path[len('/assets/'):])).resolve()
            if assets.resolve() not in candidate.parents or not candidate.is_file():
                route.fulfill(status=404,content_type='text/plain',body='Missing asset');return
            route.fulfill(path=str(candidate),content_type=mimetypes.guess_type(candidate.name)[0] or 'application/octet-stream')
        context.route('https://appassets.androidplatform.net/**',local_asset)
        if init_script:
            context.add_init_script(script=init_script)
        if full_menu:  # il menu ridotto della prima partita lo prova languages.py
            context.add_init_script(script="try{localStorage.setItem('turno.menu','tutto')}catch(_){}")
        page = context.new_page()
        page.set_default_timeout(60000)
        failures, remote = [], []
        page.on('pageerror', lambda e: failures.append(str(e)))
        page.on('request', lambda r: remote.append(r.url) if r.url.startswith(('http://','https://')) and not r.url.startswith(base) else None)
        page.on('console', lambda m: failures.append(m.text) if m.type=='error' and any(flag in m.text for flag in ('Shader Error','SecurityError','CONTEXT_LOST_WEBGL')) else None)
        page.on('response', lambda r: failures.append(f'HTTP {r.status} {r.url}') if r.status>=400 and r.url.startswith(base) else None)
        if render:
            page.goto(base+'index.html',wait_until='domcontentloaded',timeout=90000)
            page.wait_for_function('window.ArcGame?.getSnapshot && window.ArcUI')
        else:
            # Load the same stage, materials, colliders and routing code in isolation.
            read = """<!doctype html><meta charset="utf-8"><base href="/assets/"><script src="three.js"></script><script src="stages.js"></script><script src="prop-kit.js"></script><script src="satire-props.js"></script><script src="satire-posters.js"></script><script src="worlds.js"></script>"""
            page.route(base+'world-qa.html',lambda r:r.fulfill(status=200,content_type='text/html',body=read))
            page.goto(base+'world-qa.html',wait_until='load')
        try:
            yield context, page, failures, remote
        finally:
            context.close()
            browser.close()
