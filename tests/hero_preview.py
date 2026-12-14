"""Offline menu and WebGL test for locked previews, gesture, one-shot and fallback."""
from pathlib import Path
import sys
from game_harness import visit

assets=Path(__file__).resolve().parents[1]/'build_apk'/'assets'
out=Path(sys.argv[1]) if len(sys.argv)>1 else None
if out:
    out.mkdir(exist_ok=True,parents=True)

init="""localStorage.setItem('turno.settings',JSON.stringify({quality:'medium',qualityVersion:2}));
 window.stats={open:0,peak:0,started:0,ended:0,created:[]};
 document.addEventListener('DOMContentLoaded',()=>{
  const make=ArcActors.create;
  ArcActors.create=function(look,...rest){
    const value=make(look,...rest);
    if(!['edo','aaron','skanderbeg','salo'].includes(look.id))return value;
    const step=value.update,drop=value.dispose;
    stats.created.push(look.id);
    stats.peak=Math.max(stats.peak,++stats.open);
    let active=false;
    value.update=function(dt,state){
      const on=state.slashProgress>=0;
      if(on&&!active)stats.started++;
      if(!on&&active)stats.ended++;
      active=on;
      return step(dt,state)
    };
    value.dispose=function(){stats.open--;return drop()};
    return value;
  };
 });"""
with visit(assets,'phone',None,init_script=init) as (_,p,errors,remote):
    p.wait_for_function("document.body.dataset.screen==='home'&&!document.getElementById('boot-curtain')",timeout=120000)
    def take(name):
        if out:
            p.wait_for_timeout(200)
            p.screenshot(path=str(out/(name+'.png')))
    def tap(id):
        p.locator('#'+id).tap()
    def card(hero):
        p.locator('#heroChoices [data-hero="'+hero+'"]').tap()
        assert p.locator('#heroPreview').get_attribute('data-hero')==hero
    def snapshot():
        return p.evaluate('JSON.stringify(localStorage)')
    p.evaluate('stats={open:0,peak:0,started:0,ended:0,created:[]}')
    tap('homeHeroes')
    before=snapshot()
    assert p.locator('#heroPreview').is_visible()
    assert p.locator('#heroStill').is_hidden()
    take('edo')
    card('salo')
    card('aaron')
    assert before==snapshot()
    assert p.locator('#heroName').text_content()=='Edo Ramo'
    turn=p.locator('#heroTurn')
    angle=turn.get_attribute('aria-valuenow')
    turn.press('ArrowRight')
    assert turn.get_attribute('aria-valuenow')!=angle
    card('skanderbeg')
    take('offer')
    assert p.locator('#buyHero').is_disabled()
    assert p.locator('#heroDemo').is_visible()
    tap('heroDemo')
    p.wait_for_function('stats.ended===1')
    assert p.evaluate('stats.started===1&&stats.peak===1&&stats.open===1')
    assert p.locator('#heroDemo').is_enabled()
    assert before==snapshot()
    tap('cancelHero')
    assert p.locator('#heroPreview').get_attribute('data-hero')=='edo'
    tap('heroesDone')
    assert p.evaluate('stats.open===0')
    assert p.locator('#heroPreview').is_hidden()
    tap('homeSettings')
    tap('qualityLow')
    tap('backBtn')
    tap('homeHeroes')
    for hero in ('edo','salo','aaron','skanderbeg'):
        card(hero)
        p.wait_for_function("document.getElementById('heroStill').naturalWidth===640||document.getElementById('heroPreview').dataset.frozen===document.getElementById('heroPreview').dataset.hero")
        assert p.locator('#heroDemo').is_hidden()
        assert p.evaluate("stats.open===0")
    take('still')
    tap('cancelHero')
    tap('heroesDone')
    assert p.locator('#homeView').is_visible()
    assert not errors and not remote,(errors,remote)
    print('Hero previews OK',p.evaluate('stats'))
