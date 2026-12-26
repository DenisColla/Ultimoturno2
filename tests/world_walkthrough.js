kind => {
  const scene = new THREE.Scene();
  const world = ArcWorld.create(kind, scene);
  world.openSectorGate?.(true); // Training opens the second zone from the start.
  const feet = p => ({x:p.x, y:p.y, z:p.z});
  const distance = (a,b) => Math.hypot(a.x-b.x, a.z-b.z);
  const dt = 1/30;
  const failures = [];
  const routes = [];
  const stairs = [];
  let pos = feet(world.spawn);
  const point = p => [p.x,p.y,p.z].map(v=>Math.round(v*100)/100);
  const assert = (v,reason) => {if (!v) failures.push(reason)};
  function travel(dest) {
    const origin=feet(pos);
    let elapsed=0, stalled=0, retry=0, length=0, highestStep=0;
    let waypoints = world.route(pos,dest);
    const startCount = waypoints.length;
    let i=0;
    while ((distance(pos,dest)>.18 || Math.abs(pos.y-dest.y)>.26) && elapsed < 145) {
      if(i>=waypoints.length) {
        if(++retry>2) break;
        waypoints=world.route(pos,dest);i=0;
        if(!waypoints.length) break;
      }
      const target = waypoints[i];
      const dx=target.x-pos.x, dz=target.z-pos.z, horiz=Math.hypot(dx,dz);
      if(horiz<.10 && Math.abs(pos.y-target.y)<.42) {i++; continue;}
      world.update(dt,[pos]);
      const step=Math.min(2.2*dt,horiz);
      const next = world.move(pos,horiz?dx*step/horiz:0,horiz?dz*step/horiz:0,.28);
      if(![next.x,next.y,next.z].every(Number.isFinite)) {
        failures.push(dest.label+' returned nonfinite position'); break;
      }
      const moved=distance(pos,next);
      highestStep=Math.max(highestStep,Math.abs(next.y-pos.y));
      length+=moved;stalled=moved<.0005 ? stalled+1 : 0;
      pos=feet(next);elapsed+=dt;
      if(stalled>75){
        if(++retry>2)break;
        waypoints=world.route(pos,dest);i=0;stalled=0;
      }
    }
    const arrived=distance(pos,dest)<.20 && Math.abs(pos.y-dest.y)<.27;
    routes.push({label:dest.label,from:point(origin),dest:point(dest),arrival:point(pos),
      arrived,waypoints:startCount,walked:+length.toFixed(1),heightChange:+highestStep.toFixed(3)});
    assert(arrived,'unreachable '+dest.label);
    assert(highestStep<.36,'teleported vertically to '+dest.label);
    return arrived;
  }
  try {
    let places=(world.landmarks||[]).filter(p=>[p.x,p.y,p.z].every(Number.isFinite));
    assert(places.length>0 || kind==='empty','missing places');
    for (const mark of places) {
      // The office storeys are joined by the lift alone: step out on the right one.
      const storey=world.lift?world.floorIndexAt(mark.y):0;
      if(world.lift&&storey!==world.floorIndexAt(pos.y))pos=feet(world.lift.stops[storey].call);
      if(!travel(mark)) pos=feet(world.spawn);
    }
    for (const st of world.stairs||[]) {
      const start=st.start,end=st.end;
      const footYs=[];
      const groundYs=[];
      for(let j=0;j<=48;j++){
        const t=j/48, x=start.x+(end.x-start.x)*t,z=start.z+(end.z-start.z)*t, y=start.y+(end.y-start.y)*t;
        groundYs.push(world.support(x,z,y));
        footYs.push(world.footHeight(x,z,y));
      }
      const levels=new Set(footYs.map(v=>Math.round(v*100)));
      const rise=groundYs[48]-groundYs[0];
      stairs.push({rise:+rise.toFixed(2),uniqueTreads:levels.size});
      assert(rise>1 && levels.size>=5,'missing stair rise or treads');
    }
    const floors=new Set(places.map(p=>Math.round(p.y))).size;
    assert(floors>=({ship:2,office:3}[kind]||1),'missing upper level');
    if(places.length&&!world.lift) travel({...world.spawn,label:'Ritorno al punto di partenza'});
    return {kind,rooms:places.length,doors:world.doors?.length,stairs,routes,failures};
  } finally {world.dispose();}
}
