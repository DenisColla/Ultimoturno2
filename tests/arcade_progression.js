({kind,level,defeat}) => {
  const scene=new THREE.Scene();
  const world=ArcWorld.create(kind,scene);
  const player={...world.spawn,yaw:0};
  const outcomes=[];
  const fight=ArcCombat.create({scene,world,player,mode:'arcade',level,profiles:[],
    onFinish:(won,stats)=>outcomes.push({won,kills:stats.kills,hp:stats.hp})});
  const dt=1/30;
  let previousKills=0,lastKill=0,stuck=0,time=0;
  let path=[],shots=0,usedExit=false,darkTime=0,nextRoute=0;
  function walkToward(destination) {
    if(!path.length||stuck>30||time>=nextRoute){
      path=world.route(player,destination);stuck=0;nextRoute=time+3.0;
    }
    while(path.length&&Math.hypot(path[0].x-player.x,path[0].z-player.z)<.13&&Math.abs(path[0].y-player.y)<.38)path.shift();
    const q=path[0]||destination,dx=q.x-player.x,dz=q.z-player.z,d=Math.hypot(dx,dz);
    const ratio=Math.min(1,2.1*dt/Math.max(.0001,d));
    const next=world.move(player,dx*ratio,dz*ratio,.28);
    stuck=Math.hypot(next.x-player.x,next.z-player.z)<.002?stuck+1:0;
    Object.assign(player,next);
  }
  try {
    if(level>1)fight.equip('ak');
    for(let i=0;time<780&&!outcomes.length;i++){
      time=i*dt;
      let state=fight.state();
      if(state.kills!==previousKills){previousKills=state.kills;lastKill=time;}
      if(time-lastKill>225&&!defeat&&!state.exitRequired)break;
      const active=fight.actors();
      world.update(dt,[player,...active]);fight.update(dt);
      if(defeat)continue;
      if(state.exitRequired) {
        if(!usedExit){path=[];nextRoute=0;usedExit=true;}
        walkToward(state.destination);continue;
      }
      const origin=new THREE.Vector3(player.x,player.y+1.24,player.z);
      const visible=fight.actors().map(p=>new THREE.Vector3(p.x,p.y+1.08,p.z))
        .filter(p=>world.clearLine(origin,p)).sort((a,b)=>a.distanceToSquared(origin)-b.distanceToSquared(origin));
      if(!visible.length){
        darkTime+=dt;
        if(active.length&&darkTime>3){
          const nearest=active.slice().sort((a,b)=>Math.hypot(a.x-player.x,a.z-player.z,(a.y-player.y)*2)-Math.hypot(b.x-player.x,b.z-player.z,(b.y-player.y)*2))[0];
          walkToward(nearest);
        }
      } else {
        darkTime=0;path=[];
        const direction=visible[0].clone().sub(origin).normalize();
        player.yaw=Math.atan2(direction.x,direction.z);
        if(fight.fire(origin,direction))shots++;
      }
    }
    const result={kind,level,defeat,elapsed:+time.toFixed(1),outcomes,status:fight.state(),shots,usedExit};
    if(!outcomes.length)result.unreached=fight.actors().map(p=>({p,room:world.room(p),steps:world.route(p,player).length}));
    return result;
  }finally{fight.dispose();world.dispose();}
}
