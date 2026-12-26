"""Simulate the production pursuit logic and actual world colliders, including upper floors."""
import argparse
from pathlib import Path
from game_harness import add_modules, visit

SPEC = """({kind,descending}) => {
  const scene=new THREE.Scene(),world=ArcWorld.create(kind,scene);
  for(let i=0;i<4;i++)world.openSectorGate?.(true);
  // Only the ship joins two floors with stairs; the office uses the lift.
  const all=world.stairs?.length?[...world.spawns,...world.landmarks]:world.spawns,highest=Math.max(...all.map(p=>p.y));
  const upstairs=all.filter(p=>Math.abs(p.y-highest)<.12), downstairs=all.filter(p=>p.y<.36);
  const [targets,starts]=descending?[downstairs,upstairs]:[upstairs,downstairs];
  // Start at chosen opposite-floor entrances; they remain real scene entrances.
  const pad=targets[Math.floor(targets.length/2)];
  const player={...pad,yaw:.7};
  const real=Object.create(world);
  real.spawns=starts.filter(p=>Math.hypot(p.x-pad.x,p.z-pad.z)>3.6);
  real.spawnSites=undefined;
  if(!real.spawns.length)throw Error('Missing entrances for '+kind);
  window.ArcActors={create(){return {root:new THREE.Group(),update(){},dispose(){}}}};
  let hits=0,steps=0,nearest=Infinity,largestHeight=0,first=null,climbed=false;
  const stairs=highest>2;
  const game=ArcCombat.create({scene,world:real,player,mode:'training',level:1,effect(k){if(k==='hurt')hits++}});
  game.addEnemies();
  for(;steps<4200 && (!hits||stairs&&!climbed);steps++){
    world.update(1/20,[player,...game.actors()]);game.update(1/20);
    const actors=game.actors();
    if(!first&&actors.length)first={...actors[0]};
    for(const p of actors){
      if(p.y>.5&&p.y<3)climbed=true;
      largestHeight=Math.max(largestHeight,p.y);
      nearest=Math.min(nearest,Math.hypot(p.x-pad.x,p.y-pad.y,p.z-pad.z));
    }
  }
  const last=game.actors().map(p=>({...p,room:world.room(p),stepsToTarget:world.route(p,player).length}));
  const row={kind,descending,otherFloor:highest>2,climbed,entrances:real.spawns.length,seconds:steps/20,hits,nearest,largestHeight,
    target:{...pad,room:world.room(pad)},first,last};
  game.dispose();world.dispose();return row;
}"""

if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('assets',type=Path)
    parser.add_argument('--browser')
    parser.add_argument('--worlds',nargs='+',default=['house','ship','office','empty'])
    args=parser.parse_args()
    with visit(args.assets,'tablet',args.browser,False) as (_,page,failures,_):
        add_modules(page)
        for name in args.worlds:
            for descending in ([False] if name=='empty' else [False, True]):
                result=page.evaluate(SPEC, {'kind': name, 'descending': descending})
                print(result,flush=True)
                assert result['hits'] and result['nearest'] < 1.15, result
                if name=='ship':assert result['otherFloor'] and result['climbed'],result
        assert not failures,failures
