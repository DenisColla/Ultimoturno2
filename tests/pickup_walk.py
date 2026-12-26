"""Walk from a real Training zombie encounter to health and an exclusive weapon.

Only ordinary menu controls, joypad input and the fire button change the scene.
The accelerated clock skips intermediate GPU draw calls. Run on assets or the APK.
"""
import argparse
from pathlib import Path
from game_harness import DEVICES, visit


WALK = """kind => replayGame(advance => {
  const snapshot = ArcGame.getSnapshot;
  const initial = snapshot();
  const distance = (a,b) => Math.hypot(a.x-b.x,a.z-b.z);
  const target = initial.pickups.filter(p => p.kind === kind)
    .sort((a,b) => distance(a,initial.player) - distance(b,initial.player))[0];
  if (!target) throw Error('Missing world pickup: ' + kind);
  let walked = 0, prior = initial.player;
  for (let frame=0; frame<3000; frame++) {
    const {player,yaw,combat} = snapshot();
    walked += distance(player,prior);
    prior = player;
    if (combat.pickupSerial > initial.combat.pickupSerial) {
      // Let the HUD receive the event on its normal update tick.
      ArcUI.resetInput();
      for (let i=0; i<5; i++) advance(1/30);
      return {walked, metersToPickup:distance(player,target), combat:snapshot().combat};
    }
    const dx = target.x-player.x, dz = target.z-player.z;
    const length = Math.max(.001,Math.hypot(dx,dz));
    const speed = Math.min(.95,.4 + length*.2);
    ArcUI.input.x = (-Math.cos(yaw)*dx + Math.sin(yaw)*dz)*speed/length;
    ArcUI.input.y = ( Math.sin(yaw)*dx + Math.cos(yaw)*dz)*speed/length;
    advance(1/30);
  }
  throw Error('Did not reach ' + kind + ': ' + JSON.stringify({target,player:snapshot().player}));
})"""


def run(source, device, binary):
    replay = Path(__file__).with_name('replay_clock.js').read_text()
    with visit(source, device, binary, init_script=replay) as (context,page,errors,remote):
        tap = lambda selector: page.locator(selector).tap()
        snap = lambda: page.evaluate('ArcGame.getSnapshot().combat')
        hp = lambda: int(page.locator('#healthMeter').get_attribute('aria-valuenow'))
        for control in ['#homeTraining','[data-world="empty"]','#startBtn','#armsBtn']:
            tap(control)
        assert page.locator('[data-equip="shotgun"]').count()==0
        assert page.locator('[data-equip="ak"]').is_disabled()  # Five pistol kills unlock it.
        tap('#closeArms')
        tap('#pauseBtn')
        tap('#addEnemies')
        wounds = page.evaluate("""() => replayGame(advance => {
          const values=[ArcGame.getSnapshot().combat.hp];
          for(let frame=0;frame<3000;frame++) {
            advance(1/30);
            const hp=ArcGame.getSnapshot().combat.hp;
            if(hp!==values[values.length-1]) values.push(hp);
            if(hp<=70) {
              document.getElementById('pauseBtn').click();
              return values;
            }
          }
          return values;
        })""")
        assert wounds==[100,90,80,70], wounds
        tap('#clearEnemies')
        page.wait_for_function("document.querySelector('#healthMeter').getAttribute('aria-valuenow')==='70'")
        assert snap()['alive']==0 and hp()==70
        kit = page.evaluate(WALK, 'health')
        assert kit['walked']>5 and kit['metersToPickup']<.86, kit
        food,gain=kit['combat']['pickupFood'],kit['combat']['pickupGain']
        assert food['tierPct'] in (.01,.02,.025,.035) and abs(gain-100*food['tierPct'])<.51, kit
        assert kit['combat']['lastPickup']=='health' and kit['combat']['hp']==70+gain and hp()==round(70+gain), kit
        assert page.locator('#pickupHealthIcon').is_visible()
        bonus = page.evaluate(WALK, 'shotgun')
        assert bonus['walked']>3 and bonus['metersToPickup']<.86, bonus
        assert bonus['combat']['specialAmmo']==3 and bonus['combat']['weapon']=='shotgun',bonus
        assert page.locator('#ammoValue').inner_text()=='3' and page.locator('#pickupWeaponIcon').is_visible()
        tap('#armsBtn')
        assert page.locator('[data-equip="shotgun"]').is_enabled()
        tap('[data-equip="shotgun"]')
        fire = page.locator('#fire').bounding_box()
        cdp = context.new_cdp_session(page)
        cdp.send('Input.dispatchTouchEvent',{'type':'touchStart','touchPoints':[
            {'id':1,'x':fire['x']+fire['width']/2,'y':fire['y']+fire['height']/2}
        ]})
        used = page.evaluate("""() => replayGame(advance => {
          const counts = [ArcGame.getSnapshot().combat.specialAmmo];
          for(let i=0;i<100;i++){
            advance(1/30);
            const remaining=ArcGame.getSnapshot().combat.specialAmmo;
            if(remaining!==counts[counts.length-1]) counts.push(remaining);
            if(remaining===0)break;
          }
          ArcUI.input.fire=false;
          for(let i=0;i<6;i++)advance(1/30);
          return counts;
        })""")
        cdp.send('Input.dispatchTouchEvent',{'type':'touchEnd','touchPoints':[]})
        assert used in ([3,2,1,0],[2,1,0]), used
        assert 'shotgun' not in snap()['weapons'] and snap()['weapon']=='pistol',snap()
        assert page.locator('#ammoValue').inner_text()=='12 / ∞' and page.locator('#weaponName').text_content()=='Pistola'
        tap('#armsBtn')
        assert page.locator('[data-equip="shotgun"]').count()==0
        assert not errors and not remote,(errors,remote)
        print(device,{'life':wounds+[kit['combat']['hp']],
            'metresWalked':[round(kit['walked'],1),round(bonus['walked'],1)],
            'shotgunCharges':[3,2,1,0],'equippedAfter':'pistola'},flush=True)


if __name__=='__main__':
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('source',type=Path)
    parser.add_argument('--browser')
    parser.add_argument('--device',choices=DEVICES,default='phone')
    opts=parser.parse_args()
    run(opts.source, opts.device, opts.browser)
