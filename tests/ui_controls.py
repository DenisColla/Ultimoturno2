"""Exercise the released touch UI with isolated callbacks on phone and tablet."""
import argparse
import json
from pathlib import Path
from tempfile import TemporaryDirectory
from playwright.sync_api import sync_playwright

parser=argparse.ArgumentParser(description=__doc__)
parser.add_argument('assets',type=Path)
parser.add_argument('--browser',required=True)
args=parser.parse_args()
assets=args.assets.resolve()
callbacks="""()=>{
 const note=(s)=>events.push(s);
 window.events=[];
 Object.assign(window,{previewed:[],session:null});
 ArcUI.init({start(p){window.session=p;note('start');ArcUI.showGame();ArcUI.updateHUD({room:'Cucina',hp:76,mode:p.mode,remaining:4,ammo:Infinity,weapon:'pistol',weapons:['pistol','ak','launcher']})},
  preview(p){if(p)previewed.push(p)}, previewWorld(){}, pause(){note('pause')},resume(){note('resume');ArcUI.showGame()},
  equip(v){note(v);ArcUI.updateHUD({weapon:v})},addEnemies(){note('enemies')},toggleTargets(){note('targets')},endTrainingEnemies(){note('clear')},
  menu(){note('menu')},settings(v){window.conf=v}});
}"""

def check_layout(page):
 bounds=page.locator('button:visible').evaluate_all("""bs=>bs.filter(b=>!b.disabled).map(b=>{
  const r=b.getBoundingClientRect();
  return {name:b.id||b.textContent.trim(),x:r.x,y:r.y,w:r.width,h:r.height}
 })""")
 assert all(r['w']>=43.8 and r['h']>=43.8 for r in bounds),bounds
 return bounds

def exercise(browser,index,width,height):
 ctx=browser.new_context(viewport={'width':width,'height':height},has_touch=True,is_mobile=True,offline=True)
 pg=ctx.new_page();pg.set_default_timeout(8000)
 # Only the game itself stays out: its last boot step, the reveal, is called here.
 pg.route('**/*',lambda route:route.abort() if route.request.url.endswith('/main.js') else route.continue_())
 def boot():
  pg.evaluate(callbacks);assert pg.evaluate('ArcUI.screen')=='boot' and pg.locator('#homeArcade').is_hidden()
  pg.evaluate('ArcUI.openMenu()');pg.evaluate("document.getElementById('intro').remove();ArcUI.revealMenu()")
 pg.goto(index.as_uri());boot()
 check_layout(pg);pg.locator('#homeArcade').tap();assert not pg.locator('[data-level="2"]').is_enabled()
 pg.locator('[data-world="ship"]').tap();assert not pg.locator('#startBtn').is_enabled()
 pg.locator('#backBtn').tap();pg.locator('#homeTraining').tap();pg.locator('[data-world="empty"]').tap()
 pg.locator('#startBtn').tap()
 assert pg.evaluate("session.world==='empty' && ArcUI.screen==='play'")
 check_layout(pg)
 # A glance at the HUD should distinguish lost health, healing and a rare pickup.
 pg.evaluate("ArcUI.updateHUD({hp:90})")
 meter=pg.locator('#healthMeter')
 assert meter.get_attribute('aria-valuenow')=='90' and not meter.inner_text().strip()
 pg.evaluate("ArcUI.updateHUD({hp:30})")
 assert meter.get_attribute('data-condition')=='critico'
 assert pg.locator('#hpBar').evaluate("e => e.style.transform")=='scaleX(0.3)'
 assert pg.locator('#damageEdge').evaluate("e => e.getAnimations().length")>0
 pg.evaluate("ArcUI.updateHUD({hp:60,lastPickup:'health',pickupSerial:1,pickupGain:3.5,maxHp:100,pickupFood:{label:'Byrek'}})")
 assert pg.locator('#pickupHealthIcon').is_visible() and pg.locator('#pickupText').inner_text()=='BYREK +3,5% VITA'
 pg.locator('#armsBtn').tap()
 assert pg.locator('[data-equip="shotgun"]').count()==0
 pg.evaluate("ArcUI.updateHUD({lastPickup:'shotgun',pickupSerial:2,specialAmmo:3,weapon:'shotgun',weapons:['pistol','ak','launcher','shotgun']})")
 assert pg.locator('[data-equip="shotgun"]').is_visible()
 assert pg.locator('#pickupWeaponIcon').is_visible() and pg.locator('#ammoValue').inner_text()=='3'
 def overlaps(a,b):
  return min(a['x']+a['width'],b['x']+b['width'])>max(a['x'],b['x']) and min(a['y']+a['height'],b['y']+b['height'])>max(a['y'],b['y'])
 dimensions=lambda sel:pg.locator(sel).bounding_box()
 rail=dimensions('#healthMeter .hpRail')
 assert rail['width']>=80 and rail['height']>=10,rail
 for selector in ('#joy','#fire','#armsBtn','#reticle','#vitals','#objective'):
  assert not overlaps(dimensions('#pickupMessage'),dimensions(selector)),selector
 assert not overlaps(dimensions('#weaponPanel'),dimensions('#objective'))
 pg.evaluate("ArcUI.updateHUD({specialAmmo:1})")
 assert pg.locator('[data-equip="shotgun"] small').inner_text()=='1 carica'
 pg.evaluate("ArcUI.updateHUD({specialAmmo:0,weapons:['pistol','ak','launcher'],weapon:'pistol',ammo:Infinity})")
 assert pg.locator('[data-equip="shotgun"]').count()==0 and pg.locator('#ammoValue').inner_text()=='∞'
 pg.locator('#closeArms').tap()
 pg.evaluate("ArcUI.updateHUD({mode:'arcade',exitRequired:true,exitBearing:Math.PI/2,exitFloorHint:'Sali',exitDistance:12.3})")
 assert pg.locator('#exitArrow').is_visible() and pg.locator('#countIcon').is_hidden()
 assert pg.locator('#exitArrow').evaluate("el=>el.style.transform")== 'rotate(90deg)'
 assert pg.locator('#exitFloor').inner_text()=='Sali' and pg.locator('#countValue').inner_text()=='13 m'
 pg.evaluate("ArcUI.updateHUD({exitRequired:true,exitBearing:-Math.PI/2,exitFloorHint:'Scendi'})")
 assert pg.locator('#exitArrow').evaluate("el=>el.style.transform")== 'rotate(-90deg)' and pg.locator('#exitFloor').inner_text()=='Scendi'
 pg.evaluate("ArcUI.updateHUD({exitRequired:true,exitBearing:0,exitDistance:2})")
 assert pg.locator('#exitFloor').is_hidden()
 pg.evaluate("ArcUI.updateHUD({mode:'training',exitRequired:false})")
 assert pg.locator('#exitArrow').is_hidden() and pg.locator('#countIcon').is_visible()
 def center(selector):
  b=pg.locator(selector).bounding_box();return (b['x']+b['width']/2,b['y']+b['height']/2)
 jx,jy=center('#joy');fx,fy=center('#fire')
 cdp=ctx.new_cdp_session(pg)
 def touch(kind,coords):
  cdp.send('Input.dispatchTouchEvent',{'type':kind,'touchPoints':[{'id':i,'x':x,'y':y} for i,x,y in coords]})
 touch('touchStart',[(1,jx,jy)])
 touch('touchMove',[(1,jx,jy-33)])
 touch('touchStart',[(1,jx,jy-33),(2,fx,fy)])
 touch('touchMove',[(1,jx,jy-33),(2,fx-20,fy-12)])
 # Touch moves reach the page with the next frame.
 values=pg.evaluate('()=>new Promise(done=>requestAnimationFrame(()=>requestAnimationFrame(()=>done({...ArcUI.input}))))')
 assert values['fire'] and values['y']>.3 and values['lookX']<-8 and values['lookY']<-5,values
 touch('touchCancel',[]);assert pg.evaluate('ArcUI.input.y===0&&!ArcUI.input.fire')
 pg.locator('#armsBtn').tap();pg.locator('[data-equip="ak"]').tap();assert pg.locator('#weaponName').text_content()=='AK-47'
 pg.locator('#pauseBtn').tap();pg.locator('#toggleTargets').tap();assert pg.evaluate("events.includes('targets')")
 pg.locator('#pauseBtn').tap();pg.locator('#pauseSettings').tap();pg.locator('#southpaw').check();pg.locator('#backBtn').tap();pg.locator('#resumeBtn').tap()
 assert center('#joy')[0]>center('#fire')[0]
 pg.locator('#pauseBtn').tap();pg.locator('#leaveBtn').tap()
 # The hero list replaced the zombie editor of the 1.x releases.
 pg.locator('#homeHeroes').tap();assert pg.evaluate("ArcUI.screen")=='heroes'
 check_layout(pg);pg.locator('#backBtn').tap()
 pg.reload();boot();assert pg.evaluate('ArcUI.settings.leftHanded')
 ctx.close()
 print(f'{width}x{height}: progression, exit bearing and stairs, training, multitouch movement + fire + aim, cancel, weapon select, training targets, pause, heroes, handedness and reload passed',flush=True)

with sync_playwright() as pw:
 browser=pw.chromium.launch(executable_path=args.browser,args=['--no-sandbox','--disable-dev-shm-usage'])
 for w,h in [(915,412),(1280,800)]:exercise(browser,assets/'index.html',w,h)
 browser.close()
