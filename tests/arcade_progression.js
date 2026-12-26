({level,defeat}) => {
  const kind=level<=3?'house':level<=6?'ship':level<=9?'office':'parliament',scene=new THREE.Scene();
  const world=ArcWorld.create(kind,scene,{level}),player={...world.spawn,vx:0,vy:0,vz:0,speed:0,yaw:0};
  const outcomes=[],dt=1/30,input={x:0,y:0,fire:false};
  const fight=ArcCombat.create({scene,world,player,mode:'arcade',level,ambushSeed:18,profiles:[],
    onFinish:(won,stats)=>outcomes.push({won,kills:stats.kills,hp:stats.hp})});
  const from=new THREE.Vector3(),to=new THREE.Vector3(),direction=new THREE.Vector3();
  let time=0,shots=0,unreachable=0,path=[],goal=null,routedAt=-9;
  try{
    world.prepareRoutes?.();fight.prepareStage();
    for(let i=0;time<900&&!outcomes.length;i++){
      time=i*dt;
      if(!defeat){
        player.hp=player.maxHp;
        const next=fight.state().destination;
        if(next){
          if(next!==goal||time-routedAt>.6){path=world.route(player,next);goal=next;routedAt=time;if(!path.length)unreachable++}
          while(path.length&&Math.hypot(path[0].x-player.x,path[0].z-player.z)<.25)path.shift();
          const q=path[0]||next,dx=q.x-player.x,dz=q.z-player.z,d=Math.hypot(dx,dz),step=Math.min(d,3.2*dt);
          if(d>.05){const moved=world.move(player,dx*step/d,dz*step/d,.28,true);if(moved)Object.assign(player,{x:moved.x,y:moved.y,z:moved.z})}
        }
        from.set(player.x,player.y+1.28,player.z);
        let best=null,nearest=Infinity;
        for(const e of fight._npcs){
          if(e.hp<=0||e.falling)continue;
          const d=Math.hypot(e.p.x-player.x,e.p.z-player.z)+Math.abs(e.p.y-player.y)*3;
          if(d<nearest&&world.clearLine(from,to.set(e.p.x,e.p.y+1.1,e.p.z))){best=e;nearest=d}
        }
        if(best){
          player.yaw=Math.atan2(best.p.x-player.x,best.p.z-player.z);
          to.set(best.p.x,best.p.y+(best.isBoss?1.9:1.05),best.p.z);
          if(fight.canFire()&&fight.fire(from,direction.subVectors(to,from).normalize()))shots++;
        }
      }
      fight.movePlayer(dt,input,player.yaw);
      world.update(dt,[player,...fight.actors()]);fight.update(dt);
    }
    return {kind,level,defeat,elapsed:+time.toFixed(1),outcomes,status:fight.state(),shots,unreachable};
  }finally{fight.dispose();world.dispose()}
}
