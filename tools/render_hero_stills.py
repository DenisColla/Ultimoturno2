"""Rebake the four local character portraits using the menu studio, without loading a level."""
import base64
from pathlib import Path
import sys
from playwright.sync_api import sync_playwright

root = Path(__file__).resolve().parents[1]
assets = root / 'build_apk' / 'assets'
game = (assets/'main.js').read_text(encoding='utf-8')
looks = game.split('const HEROES = ',1)[1].split('];',1)[0]+']'
out = Path(sys.argv[1]) if len(sys.argv)>1 else assets/'ui-media'
out.mkdir(exist_ok=True,parents=True)
with sync_playwright() as pw:
    browser = pw.chromium.launch(args=['--use-angle=swiftshader','--enable-unsafe-swiftshader',
                                      '--allow-file-access-from-files','--disable-dev-shm-usage'])
    page = browser.new_page(viewport={'width': 640,'height': 640},offline=True)
    errors = []
    page.on('pageerror',lambda e: errors.append(str(e)))
    page.route('**/*',lambda r: r.abort() if r.request.url.endswith(('/main.js','/intro.mp4')) else r.continue_())
    page.goto((assets/'index.html').as_uri())
    page.evaluate("""() => {
      const T=THREE;
      window.render=new T.WebGLRenderer({antialias:true,alpha:true});
      render.outputColorSpace=T.SRGBColorSpace;
      render.toneMapping=T.ACESFilmicToneMapping;
      render.toneMappingExposure=1.03;
      render.setSize(640,640);
      window.studio=UTHeroPreview.studio(T);
      window.looks="""+looks+""";
      window.pending=0;
      T.DefaultLoadingManager.onStart=()=>pending++;
      T.DefaultLoadingManager.onLoad=()=>pending--;
      T.DefaultLoadingManager.onError=url=>{throw Error(url)};
    }""")
    for hero in page.evaluate("looks.map(h=>h.id)"):
        page.evaluate("id=>studio.select(looks.find(h=>h.id===id))",hero)
        page.wait_for_function('pending===0')
        url=page.evaluate("""() => {
          studio.frame(0,1,-1);
          render.render(studio.scene,studio.camera);
          return render.domElement.toDataURL('image/webp',.94);
        }""")
        assert url.startswith('data:image/webp;base64,') and not errors, errors
        path=out/('hero-'+hero+'.webp')
        path.write_bytes(base64.b64decode(url.split(',')[1]))
        print(path.name,path.stat().st_size,flush=True)
    page.evaluate('studio.release();render.dispose()')
    browser.close()
if out.resolve()==(assets/'ui-media').resolve():
    source=assets/'hero-preview.js'
    js=source.read_text(encoding='utf-8')
    source.write_text(js.replace('const preRendered=false;', 'const preRendered=true;'),encoding='utf-8')
