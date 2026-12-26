"""Play from the home screen with a (simulated) controller only, then the controls panel and the gyroscope."""
import argparse
import math
from pathlib import Path

from game_harness import visit

parser = argparse.ArgumentParser(description=__doc__)
parser.add_argument('source', type=Path)
parser.add_argument('--browser')
parser.add_argument('--shots', type=Path)
args = parser.parse_args()

SETUP = """(() => {
  const rumble=[], phone=[];
  const pad={index:0,connected:false,mapping:'standard',id:'Xbox Wireless Controller (STANDARD GAMEPAD Vendor: 045e Product: 0b13)',
    axes:[0,0,0,0],buttons:Array.from({length:17},()=>({pressed:false,value:0})),
    vibrationActuator:{playEffect:(kind,o)=>{rumble.push(o);return Promise.resolve('complete')}}};
  navigator.getGamepads=()=>[pad.connected?pad:null];
  window.TurnoHaptics={play:(id,strength)=>{phone.push([id,strength]);return true}};
  const plug=on=>{pad.connected=on;const e=new Event(on?'gamepadconnected':'gamepaddisconnected');e.gamepad=pad;dispatchEvent(e)};
  const frames=n=>new Promise(r=>{const f=()=>n--?requestAnimationFrame(f):r();f()});
  const hold=(b,on)=>{pad.buttons[b]={pressed:on,value:+on}};
  const tap=async b=>{hold(b,true);await frames(3);hold(b,false);await frames(3)};
  window.fake={pad,rumble,phone,plug,frames,hold,tap};
})()"""


def shot(page, name):
    if args.shots:
        args.shots.mkdir(parents=True, exist_ok=True)
        page.screenshot(path=args.shots / f'{name}.jpg', type='jpeg', quality=80)


def tap(page, button):
    page.evaluate('b=>fake.tap(b)', button)


def reach(page, selector, limit=40):
    """Move the focus with the directional pad until the wanted control has it."""
    for _ in range(limit):
        where = page.evaluate("""s=>{const f=document.querySelector('.padFocus'),t=document.querySelector(s);if(!t)return 'manca';
          if(f===t)return '';if(!f)return 13;const a=f.getBoundingClientRect(),b=t.getBoundingClientRect();
          const dx=b.left+b.width/2-a.left-a.width/2,dy=b.top+b.height/2-a.top-a.height/2;
          const v=b.top>=a.bottom-4||b.bottom<=a.top+4;return v?(dy>0?13:12):(dx>0?15:14)}""", selector)
        if where == '':
            return
        assert where != 'manca', selector
        tap(page, where)
    raise AssertionError(f'{selector} non raggiungibile: ' + str(page.evaluate("document.querySelector('.padFocus')?.outerHTML.slice(0,200)")))


with visit(args.source, 'phone', args.browser, init_script=SETUP) as (_, page, errors, remote):
    assert page.locator('.padFocus').count() == 0
    page.evaluate('fake.plug(true)')
    for selector in ('#homeTraining', '[data-world="house"]', '#startBtn'):
        tap(page, 13) if page.locator('.padFocus').count() == 0 else None
        reach(page, selector)
        shot(page, 'menu-' + selector.strip('#[]').split('=')[0])
        tap(page, 0)
    page.wait_for_function("ArcGame.getSnapshot().screen==='playing'||ArcUI.screen==='play'")
    page.evaluate('fake.frames(30)')
    assert page.evaluate("document.body.dataset.pad") == 'xbox'
    keys = page.evaluate("Object.fromEntries([...document.querySelectorAll('#hud .padKey')].map(n=>[n.parentElement.id,n.textContent]))")
    assert keys['fire'] == 'RT' and keys['rollBtn'] == 'B' and keys['reloadBtn'] == 'X' and keys['pauseBtn'] == '☰', keys
    shot(page, 'gioco')
    loose = page.evaluate("""[...document.querySelectorAll('#hud .padKey')].filter(n=>{const a=n.getBoundingClientRect(),b=n.parentElement.getBoundingClientRect();
      return a.width&&b.width&&(a.left>b.right||a.right<b.left||a.top>b.bottom||a.bottom<b.top||a.left<0||a.top<0||a.right>innerWidth)}).map(n=>n.parentElement.id)""")
    assert not loose, loose

    # Move, look, aim and fire: the real match must answer.
    before = page.evaluate('ArcGame.getSnapshot()')
    page.evaluate('fake.pad.axes=[0,-1,.8,0];fake.frames(40)')
    after = page.evaluate('ArcGame.getSnapshot()')
    assert abs(math.remainder(after['yaw'] - before['yaw'], math.tau)) > .1, (before['yaw'], after['yaw'])
    assert page.evaluate('ArcUI.input.y') > .9
    page.evaluate('fake.pad.axes=[0,0,0,0];fake.hold(6,true);fake.hold(7,true);fake.frames(20)')
    assert page.evaluate('ArcUI.input.aim&&ArcUI.input.fire')
    shot(page, 'mira')
    page.evaluate('fake.hold(6,false);fake.hold(7,false);fake.frames(4)')
    assert page.evaluate('fake.rumble.length') >= 1 and page.evaluate('fake.phone.length') == 0
    tap(page, 9)
    assert page.evaluate('ArcUI.screen') == 'pause'
    tap(page, 1)
    assert page.evaluate('ArcUI.screen') == 'play'

    # Unplugging pauses; touch then takes the controls back and the phone vibrates again.
    page.evaluate('fake.plug(false);fake.frames(3)')
    assert page.evaluate('ArcUI.screen') == 'pause' and page.locator('.padKey').count() == 0
    page.evaluate('fake.plug(true)')
    page.locator('#settingsPause, #pauseSettings, button:has-text("Impostazioni")').first.tap()
    page.locator('#controlsBtn').tap()
    shot(page, 'comandi')
    assert page.evaluate('document.documentElement.scrollWidth<=innerWidth')
    page.locator('#pad-reload').tap()
    page.evaluate('fake.frames(3)')
    tap(page, 1)
    assert page.evaluate('UTPad.prefs.map.reload===1&&UTPad.prefs.map.roll===2')
    assert page.locator('#pad-reload .padKey').inner_text() == 'B'
    assert page.evaluate('ArcUI.screen') == 'controls', 'il tasto assegnato non deve chiudere il pannello'
    page.locator('#pad-reload').scroll_into_view_if_needed()
    shot(page, 'tasti')
    page.locator('#padReset').tap()
    assert page.evaluate('UTPad.prefs.map.reload') == 2
    page.locator('#haptics-soft').tap()
    assert page.evaluate('fake.phone.at(-1)') == ['ak', 55]
    page.locator('#gyro-always').tap()
    page.wait_for_function('UTGyro.listening')
    assert page.locator('#gyroGain').is_visible()
    page.locator('#controlsDone').tap()
    page.evaluate('ArcUI.back();fake.frames(3)')
    if page.evaluate('ArcUI.screen') == 'pause':
        page.evaluate('ArcUI.back();fake.frames(3)')
    assert page.evaluate('ArcUI.screen') == 'play'

    # The phone turns: the view follows, in a real devicemotion event.
    yaw = page.evaluate('ArcGame.getSnapshot().yaw')
    page.evaluate("""async()=>{const t=screen.orientation.angle*Math.PI/180;
      for(let i=0;i<20;i++){dispatchEvent(new DeviceMotionEvent('devicemotion',{interval:16,
        accelerationIncludingGravity:{x:9.8*Math.sin(t),y:9.8*Math.cos(t),z:0},
        rotationRate:{alpha:40*Math.sin(t),beta:40*Math.cos(t),gamma:0}}));await fake.frames(1)}await fake.frames(2)}""")
    turned = math.remainder(page.evaluate('ArcGame.getSnapshot().yaw') - yaw, math.tau)
    assert turned > .05, turned
    assert not errors and not remote, (errors, remote)
    print({'keys': keys, 'gyro': round(turned, 3)})
