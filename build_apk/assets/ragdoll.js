/* Verlet ragdolls for the fallen. Thirteen point masses per body, distance links,
   knee/elbow/hip limits, floor and wall contact. A body that stops moving for 1.2 s
   sleeps and costs nothing until a shot or a blast wakes it again. */
(function(host){
  'use strict';
  const T=host.THREE;
  // Node order matches actors.js ragdollCapture/ragdollPose.
  const P=0,NK=1,HD=2,SL=3,EL=4,HL=5,SR=6,ER=7,HR=8,KL=9,FL=10,KR=11,FR=12,N=13;
  const RADIUS=new Float32Array([.15,.13,.11,.08,.06,.06,.08,.06,.06,.07,.07,.07,.07]);
  // In acqua il tronco galleggia per metà, braccia e gambe affondano: quota sul pelo dell'acqua.
  const FLOAT=new Float32Array([.01,.02,.03,.0,-.06,-.1,.0,-.06,-.1,-.05,-.1,-.05,-.1]);
  const MASS=[2.8,2.4,1.0,1.2,.7,.6,1.2,.7,.6,1.1,.8,1.1,.8];
  // [a,b,stiffness,kind,lo,hi]: kind 0 keeps the rest length, kind 1 only a minimum
  // (rest length times lo): limbs may fold, never cross or close fully; kind 2 a range
  // (lo..hi times rest): the head lolls on the neck within it.
  const LINKS=[
    [P,NK,1,0],[P,SL,1,0],[P,SR,1,0],[NK,SL,1,0],[NK,SR,1,0],[SL,SR,1,0],
    [NK,HD,1,0],[P,HD,.5,2,.86,1.01],[SL,HD,.3,2,.76,1.06],[SR,HD,.3,2,.76,1.06],
    [SL,EL,1,0],[EL,HL,1,0],[SR,ER,1,0],[ER,HR,1,0],
    [P,KL,1,0],[KL,FL,1,0],[P,KR,1,0],[KR,FR,1,0],
    [EL,ER,.55,1,.5],[KL,KR,.22,1,.62],[FL,FR,.22,1,.55],
    // Joint limits as minimum spans: elbow, knee and hip flexion stop short of folding flat.
    [SL,HL,1,1,.56],[SR,HR,1,1,.56],[P,FL,1,1,.55],[P,FR,1,1,.55],[NK,KL,1,1,.6],[NK,KR,1,1,.6]
  ];
  // Hinges: [upper joint, middle, end, sign]. Knees bend backwards (+1), elbows forward (-1).
  const HINGES=[[P,KL,FL,1],[P,KR,FR,1],[SL,EL,HL,-1],[SR,ER,HR,-1]];
  // Severable parts: [damage-look part, its nodes, the node it hangs from].
  const LIMBS=[['armL',[EL,HL],SL],['armR',[ER,HR],SR],['thighL',[KL,FL],P],['thighR',[KR,FR],P],['head',[HD],NK]];
  const TRUNK=[P,NK];
  // Muscle tone: for the first tenths of a second the body still tries to hold the pose
  // it died in. [group of LIMBS that owns it (-1 trunk), a, b, strength]
  const MUSCLES=[[0,SL,HL,.16],[1,SR,HR,.16],[2,P,FL,.30],[3,P,FR,.30],[2,NK,KL,.20],[3,NK,KR,.20],[4,P,HD,.24],[-1,KL,KR,.10]];
  const TONE_TIME=.46,CLUTCH_TIME=.85,CLUTCH=.055;
  const GRAVITY=17.2,AIR=.982,GROUND=.8,ITER=6,H=1/60,VMAX=13,SLEEP_SPEED=.16,SLEEP_TIME=1.2,MAX_AWAKE=10,MAX_AWAKE_TIME=9;
  // Shot impulse: the struck nodes take force*K/mass, the whole body a small share.
  const K_HIT=.32,K_BODY=.011,K_BLAST=.055;
  const ok=n=>n===n&&n!==Infinity&&n!==-Infinity;

  function createSystem(world,floorAt,onSplash=null){
    const list=[];let clock=0,nanCount=0,steps=0,tiltSeed=1729;
    const storey=(Number(world.storeyHeight)||3.5)-.45;
    const o={x:0,y:0,z:0},from={x:0,y:0,z:0};
    const f=new T.Vector3(),u=new T.Vector3(),t=new T.Vector3(),ft=new T.Vector3(),s=new T.Vector3(),tmp=new T.Vector3();

    function make(actor,opts={}){
      if(!actor?.ragdollCapture||!actor.ragdollPose)return null;
      const pos=new Float32Array(N*3),prev=new Float32Array(N*3),safe=new Float32Array(N*3);
      const inv=new Float32Array(N),off=new Uint8Array(N),floor=new Float32Array(N),fx=new Float32Array(N),fz=new Float32Array(N),ground=new Uint8Array(N);
      actor.ragdollCapture(pos);prev.set(pos);
      const rest=actor.ragdollRest,len=new Float32Array(LINKS.length),lenMax=new Float32Array(LINKS.length);
      for(let i=0;i<LINKS.length;i++){
        const [a,b,,kind,lo,hi]=LINKS[i];
        const d=Math.hypot(rest[a*3]-rest[b*3],rest[a*3+1]-rest[b*3+1],rest[a*3+2]-rest[b*3+2]);
        len[i]=kind?d*lo:d;lenMax[i]=kind===2?d*hi:kind===1?1e9:d;
      }
      const base=Number.isFinite(opts.floor)?opts.floor:pos[1]-.95;
      for(let i=0;i<N;i++){inv[i]=1/MASS[i];floor[i]=base;fx[i]=1e9;fz[i]=1e9}
      // The animated pose may poke a hand or foot through a wall: pull every node back
      // to the room side of the line from the trunk, so no node starts inside a wall.
      if(world.rayDistance){
        const a={x:pos[0],y:0,z:pos[2]},dir={x:0,y:0,z:0};
        for(let i=1;i<N;i++){
          const k=i*3,dx=pos[k]-a.x,dz=pos[k+2]-a.z,l=Math.hypot(dx,dz);if(l<1e-3)continue;
          a.y=pos[k+1];dir.x=dx/l;dir.z=dz/l;
          const hit=world.rayDistance(a,dir,l+RADIUS[i]);
          if(hit<l+RADIUS[i]-1e-3){const q=Math.max(0,hit-RADIUS[i])/l;pos[k]=prev[k]=a.x+dx*q;pos[k+2]=prev[k+2]=a.z+dz*q}
        }
      }
      // A little disorder: a perfectly balanced limb (a shin standing upright) would never tip.
      for(let i=0;i<N*3;i++)if(i%3!==1)prev[i]-=(((tiltSeed=tiltSeed*16807%2147483647)/2147483647)-.5)*.3*H;
      // `tone.limp` is the struck limb: it gives way at once, so the body folds toward it.
      // `tone.clutch` (0 pelvis .. 1 neck) is the wound the hands reach for.
      const held=opts.tone?new Float32Array(MUSCLES.length):null;
      if(held)for(let i=0;i<MUSCLES.length;i++){
        const a=MUSCLES[i][1]*3,b=MUSCLES[i][2]*3;
        held[i]=MUSCLES[i][0]===opts.tone.limp&&opts.tone.limp>=0?0:Math.hypot(pos[a]-pos[b],pos[a+1]-pos[b+1],pos[a+2]-pos[b+2]);
      }
      const r={actor,held,limp:opts.tone?opts.tone.limp:-1,clutch:opts.tone&&Number.isFinite(opts.tone.clutch)?opts.tone.clutch:-1,pos,prev,safe,inv,off,floor,fx,fz,ground,len,lenMax,pins:[],sleeping:false,still:0,awake:0,age:0,owner:opts.owner||null,
        where:opts.where||null,onSleep:opts.onSleep||null,removed:false,baseFloor:base,
        wake(){if(r.removed)return;if(r.sleeping){r.sleeping=false;r.still=0;r.awake=0;limitAwake(r)}r.still=0},
        impulseAt,blast,push,pin,unpin,pose,nodes:()=>Array.from(pos)};
      function nodeIndex(at){
        let a=-1,b=-1,da=Infinity,db=Infinity;
        for(let i=0;i<N;i++){
          if(off[i])continue;
          const d=Math.hypot(pos[i*3]-at.x,pos[i*3+1]-at.y,pos[i*3+2]-at.z);
          if(d<da){b=a;db=da;a=i;da=d}else if(d<db){b=i;db=d}
        }
        return [a,b,da,db];
      }
      function addVelocity(i,x,y,z){
        if(off[i]||inv[i]===0)return;
        // Verlet velocity lives in pos-prev; clamp what one blow can add.
        let vx=(pos[i*3]-prev[i*3])/H+x,vy=(pos[i*3+1]-prev[i*3+1])/H+y,vz=(pos[i*3+2]-prev[i*3+2])/H+z;
        const sp=Math.hypot(vx,vy,vz);if(sp>VMAX){const k=VMAX/sp;vx*=k;vy*=k;vz*=k}
        prev[i*3]=pos[i*3]-vx*H;prev[i*3+1]=pos[i*3+1]-vy*H;prev[i*3+2]=pos[i*3+2]-vz*H;
      }
      // A round strikes near `at` along `dir` (unit). The two closest nodes take the blow.
      function impulseAt(at,dir,force){
        if(!at||!dir||!(force>0))return;
        r.wake();
        const [a,b,da,db]=nodeIndex(at);if(a<0)return;
        const wa=b<0?1:db/(da+db+1e-6),wb=1-wa;
        for(const [i,w] of [[a,wa],[b,wb]]){
          if(i<0||w<=0)continue;const dv=force*K_HIT*w*inv[i];
          addVelocity(i,dir.x*dv,dir.y*dv,dir.z*dv);
        }
        push(dir,force*K_BODY);
      }
      // Same velocity to every node: the whole body is carried.
      function push(dir,speed){
        if(!(speed>0))return;r.wake();
        for(let i=0;i<N;i++)addVelocity(i,dir.x*speed,dir.y*speed,dir.z*speed);
      }
      // A blast throws each node away from the centre, with a lift, fading with range.
      function blast(at,force,radius){
        r.wake();
        for(let i=0;i<N;i++){
          let dx=pos[i*3]-at.x,dy=pos[i*3+1]-at.y,dz=pos[i*3+2]-at.z;const d=Math.hypot(dx,dy,dz);
          const fall=1-d/radius;if(fall<=0)continue;
          if(d>1e-4){dx/=d;dy/=d;dz/=d}else{dx=0;dy=1;dz=0}
          dy=Math.max(dy,0)+.55;const n=Math.hypot(dx,dy,dz),sp=force*K_BLAST*fall/n;
          addVelocity(i,dx*sp,dy*sp,dz*sp);
        }
      }
      // Impaled: the node holds its anchor (zero inverse mass).
      function pin(i,at){
        unpin(i);pos[i*3]=prev[i*3]=at.x;pos[i*3+1]=prev[i*3+1]=at.y;pos[i*3+2]=prev[i*3+2]=at.z;
        inv[i]=0;r.pins.push({i,x:at.x,y:at.y,z:at.z});r.wake();
      }
      function unpin(i){const k=r.pins.findIndex(p=>p.i===i);if(k>=0){r.pins.splice(k,1);inv[i]=1/MASS[i];r.wake()}}
      function pose(){
        const pf=floor[P];
        actor.ragdollPose(pos,pf);
        if(r.where){r.where.x=pos[0];r.where.z=pos[2];r.where.y=pf}
      }
      list.push(r);limitAwake(r);
      return r;
    }
    function limitAwake(keep){
      let n=0;for(const r of list)if(!r.sleeping)n++;
      while(n>MAX_AWAKE){
        let old=null;for(const r of list)if(!r.sleeping&&r!==keep&&(!old||r.awake>old.awake))old=r;
        if(!old)break;sleep(old);n--;
      }
    }
    function sleep(r){
      r.sleeping=true;r.still=0;r.prev.set(r.pos);r.pose();
      if(r.onSleep)r.onSleep(r);
    }
    function refreshMissing(r){
      const look=r.actor.damageLook;if(!look?.missing)return;
      for(let j=0;j<LIMBS.length;j++){
        const nodes=LIMBS[j][1];if(r.off[nodes[0]]||!look.missing(LIMBS[j][0]))continue;
        for(let q=0;q<nodes.length;q++)r.off[nodes[q]]=1;
      }
    }
    function sampleFloor(r,i,x,y,z){
      if(Math.abs(x-r.fx[i])+Math.abs(z-r.fz[i])<.06)return r.floor[i];
      const probe=y+.05,h=floorAt(x,z,probe);
      // footHeight answers the query height itself where no floor exists: keep the last one.
      if(Number.isFinite(h)&&h!==probe&&h<=y+.3){r.floor[i]=h;r.fx[i]=x;r.fz[i]=z}
      return r.floor[i];
    }
    function stepOne(r){
      const pos=r.pos,prev=r.prev,inv=r.inv,off=r.off,len=r.len,lenMax=r.lenMax;
      r.safe.set(pos);r.age+=H;r.awake+=H;
      refreshMissing(r);
      // Integrate.
      const g=GRAVITY*H*H,vmax=VMAX*H;
      for(let i=0;i<N;i++){
        if(off[i]||inv[i]===0)continue;
        const k=i*3;let vx=(pos[k]-prev[k])*AIR,vy=(pos[k+1]-prev[k+1])*AIR,vz=(pos[k+2]-prev[k+2])*AIR;
        const sp=Math.hypot(vx,vy,vz);if(sp>vmax){const q=vmax/sp;vx*=q;vy*=q;vz*=q}
        prev[k]=pos[k];prev[k+1]=pos[k+1];prev[k+2]=pos[k+2];
        pos[k]+=vx;pos[k+1]+=vy-g;pos[k+2]+=vz;
      }
      if(r.held)flex(r);
      for(let it=0;it<ITER;it++){
        for(let l=0;l<LINKS.length;l++){
          const L=LINKS[l],a=L[0],b=L[1];
          if(off[a]||off[b])continue;
          const ka=a*3,kb=b*3,dx=pos[kb]-pos[ka],dy=pos[kb+1]-pos[ka+1],dz=pos[kb+2]-pos[ka+2];
          const d=Math.sqrt(dx*dx+dy*dy+dz*dz)||1e-6;
          const target=d<len[l]?len[l]:d>lenMax[l]?lenMax[l]:-1;
          if(target<0)continue;
          const wa=inv[a],wb=inv[b],w=wa+wb;if(w<=0)continue;
          const c=(d-target)/d*L[2]/w;
          pos[ka]+=dx*c*wa;pos[ka+1]+=dy*c*wa;pos[ka+2]+=dz*c*wa;
          pos[kb]-=dx*c*wb;pos[kb+1]-=dy*c*wb;pos[kb+2]-=dz*c*wb;
        }
        hinges(r);
        for(const p of r.pins){const k=p.i*3;pos[k]=p.x;pos[k+1]=p.y;pos[k+2]=p.z}
        // Floor contact inside the loop keeps links from dragging nodes under it.
        for(let i=0;i<N;i++){
          if(off[i])continue;const k=i*3,fl=Math.max(sampleFloor(r,i,pos[k],pos[k+1],pos[k+2])+RADIUS[i],r.wet?r.level+FLOAT[i]:-1e9);
          if(pos[k+1]<fl){pos[k+1]=fl;r.ground[i]=1}
          // The ceiling: a body thrown up never reaches the floor above.
          else if(pos[k+1]>fl+storey){pos[k+1]=fl+storey;if(prev[k+1]<pos[k+1])prev[k+1]=pos[k+1]}
        }
      }
      // Walls, furniture and doors, once per step against the last valid position.
      if(world.pushOut)for(let i=0;i<N;i++){
        if(off[i]||inv[i]===0)continue;const k=i*3;
        o.x=pos[k];o.y=pos[k+1];o.z=pos[k+2];from.x=r.safe[k];from.y=r.safe[k+1];from.z=r.safe[k+2];
        if(world.pushOut(o,from,RADIUS[i],r.floor[i])){pos[k]=o.x;pos[k+2]=o.z;prev[k]=pos[k]-(pos[k]-prev[k])*.3;prev[k+2]=pos[k+2]-(pos[k+2]-prev[k+2])*.3}
      }
      // Ground friction and settling.
      let fastest=0;
      for(let i=0;i<N;i++){
        if(off[i])continue;const k=i*3;
        if(r.ground[i]&&pos[k+1]<=Math.max(r.floor[i]+RADIUS[i],r.wet?r.level+FLOAT[i]:-1e9)+.004){
          prev[k]=pos[k]-(pos[k]-prev[k])*GROUND;prev[k+2]=pos[k+2]-(pos[k+2]-prev[k+2])*GROUND;
          if(pos[k+1]-prev[k+1]<0)prev[k+1]=pos[k+1];
        }else r.ground[i]=0;
        const sp=Math.hypot(pos[k]-prev[k],pos[k+1]-prev[k+1],pos[k+2]-prev[k+2])/H;
        if(sp>fastest)fastest=sp;
      }
      // Un corpo che cade in acqua: un tonfo solo, poi l'acqua frena quel che resta sotto il pelo.
      if(world.basins?.length){
        const level=pos[1]<r.floor[0]+.75?world.waterAt(pos[0],pos[2],r.floor[0]):null;
        if(level!=null){
          if(!r.wet){r.wet=true;r.level=level;onSplash?.(pos[0],pos[2])}
          for(let i=0;i<N;i++){const k=i*3;if(!off[i]&&pos[k+1]<level+.05)for(let a=0;a<3;a++)prev[k+a]+=(pos[k+a]-prev[k+a])*.12}
        }
      }
      // Severed limbs ride along with their stump so the hidden bones stay put.
      for(let j=0;j<LIMBS.length;j++){
        const nodes=LIMBS[j][1],a=LIMBS[j][2]*3;if(!off[nodes[0]])continue;
        for(let q=0;q<nodes.length;q++){const k=nodes[q]*3;pos[k]=prev[k]=pos[a];pos[k+1]=prev[k+1]=pos[a+1];pos[k+2]=prev[k+2]=pos[a+2]}
      }
      // Numerical guard: any NaN or runaway restores the last valid step and sleeps.
      let sane=true;
      for(let i=0;i<N*3;i++)if(!ok(pos[i])||Math.abs(pos[i]-r.safe[i])>1.5){sane=false;break}
      if(!sane){nanCount++;r.pos.set(r.safe);r.prev.set(r.safe);sleep(r);return}
      r.still=fastest<SLEEP_SPEED?r.still+H:0;
      if(r.still>=SLEEP_TIME||r.awake>=MAX_AWAKE_TIME)sleep(r);
    }
    // One gentle pull per step toward the held spans, fading to a dead weight.
    function flex(r){
      const pos=r.pos,inv=r.inv,off=r.off,tone=1-r.age/TONE_TIME;
      if(tone>0)for(let i=0;i<MUSCLES.length;i++){
        const M=MUSCLES[i],a=M[1],b=M[2],want=r.held[i];if(!(want>0)||off[a]||off[b])continue;
        const ka=a*3,kb=b*3,dx=pos[kb]-pos[ka],dy=pos[kb+1]-pos[ka+1],dz=pos[kb+2]-pos[ka+2],w=inv[a]+inv[b];if(w<=0)continue;
        const d=Math.sqrt(dx*dx+dy*dy+dz*dz)||1e-6,c=(d-want)/d*M[3]*tone/w;
        pos[ka]+=dx*c*inv[a];pos[ka+1]+=dy*c*inv[a];pos[ka+2]+=dz*c*inv[a];
        pos[kb]-=dx*c*inv[b];pos[kb+1]-=dy*c*inv[b];pos[kb+2]-=dz*c*inv[b];
      }
      const reach=1-r.age/CLUTCH_TIME;
      if(r.clutch>=0&&reach>0){
        const u=r.clutch,x=pos[0]+(pos[3]-pos[0])*u,y=pos[1]+(pos[4]-pos[1])*u,z=pos[2]+(pos[5]-pos[2])*u,pull=CLUTCH*Math.min(1,r.age*9)*reach;
        for(let i=HL;i<=HR;i+=HR-HL){
          if(off[i]||inv[i]===0||r.limp===(i===HL?0:1))continue;
          const k=i*3;pos[k]+=(x-pos[k])*pull;pos[k+1]+=(y-pos[k+1])*pull;pos[k+2]+=(z-pos[k+2])*pull;
        }
      }
      if(tone<=0&&(r.clutch<0||reach<=0))r.held=null;
    }
    // Knees bend only backwards and elbows only forwards, relative to the limb's
    // own frame (the trunk frame turned with the upper bone).
    function hinges(r){
      const pos=r.pos,off=r.off,inv=r.inv;
      u.set(pos[0]-pos[3],pos[1]-pos[4],pos[2]-pos[5]);if(u.lengthSq()<1e-8)return;u.normalize();
      tmp.set(pos[SL*3]-pos[SR*3],pos[SL*3+1]-pos[SR*3+1],pos[SL*3+2]-pos[SR*3+2]);
      f.crossVectors(tmp,u).negate();if(f.lengthSq()<1e-8)return;f.normalize();
      // The head lolls forwards and sideways, but stops short of folding back behind the neck.
      if(!off[HD]){
        s.set(pos[HD*3]-pos[NK*3],pos[HD*3+1]-pos[NK*3+1],pos[HD*3+2]-pos[NK*3+2]);
        const back=-s.dot(f)-.035;
        if(back>0&&inv[HD]>0){pos[HD*3]+=f.x*back;pos[HD*3+1]+=f.y*back;pos[HD*3+2]+=f.z*back}
      }
      for(const [a,m,e,sign] of HINGES){
        if(off[m]||off[e])continue;
        t.set(pos[m*3]-pos[a*3],pos[m*3+1]-pos[a*3+1],pos[m*3+2]-pos[a*3+2]);if(t.lengthSq()<1e-8)continue;t.normalize();
        ft.copy(f).multiplyScalar(u.dot(t)).addScaledVector(u,-f.dot(t));
        const fl=ft.length();if(fl<.3)continue;ft.multiplyScalar(1/fl);
        s.set(pos[e*3]-pos[m*3],pos[e*3+1]-pos[m*3+1],pos[e*3+2]-pos[m*3+2]);
        // Knee: the shin may not swing ahead of the thigh's front. Elbow: the forearm may not swing behind.
        const wrong=s.dot(ft)*sign;if(wrong<=.01)continue;
        const wm=inv[m],we=inv[e],w=wm+we;if(w<=0)continue;
        const c=(wrong-.01)*sign/w;
        pos[e*3]-=ft.x*c*we;pos[e*3+1]-=ft.y*c*we;pos[e*3+2]-=ft.z*c*we;
        pos[m*3]+=ft.x*c*wm;pos[m*3+1]+=ft.y*c*wm;pos[m*3+2]+=ft.z*c*wm;
      }
    }
    // Trunks of nearby bodies do not sink into each other (sleeping ones are static).
    function separate(r){
      const pa=r.pos;
      for(const q of list){
        if(q===r)continue;const pb=q.pos;
        if(Math.abs(pa[0]-pb[0])>2.2||Math.abs(pa[2]-pb[2])>2.2||Math.abs(pa[1]-pb[1])>1.6)continue;
        for(const i of TRUNK)for(const j of TRUNK){
          if(r.off[i]||q.off[j])continue;
          const ki=i*3,kj=j*3,dx=pa[ki]-pb[kj],dy=pa[ki+1]-pb[kj+1],dz=pa[ki+2]-pb[kj+2];
          const d=Math.sqrt(dx*dx+dy*dy+dz*dz),need=RADIUS[i]+RADIUS[j];
          if(d>=need)continue;
          const share=q.sleeping||q.inv[j]===0?1:.5,c=(need-d)/(d||1e-4)*share;
          let nx=dx,ny=dy,nz=dz;if(d<1e-4){nx=0;ny=1;nz=0}
          if(r.inv[i]>0){pa[ki]+=nx*c;pa[ki+1]+=ny*c;pa[ki+2]+=nz*c}
          if(share<1&&q.inv[j]>0){pb[kj]-=nx*c;pb[kj+1]-=ny*c;pb[kj+2]-=nz*c}
        }
      }
    }
    function update(dt){
      if(!(dt>0))return;
      clock=Math.min(clock+dt,H*4);
      const n=Math.floor(clock/H+1e-6);if(!n)return;clock-=n*H;
      for(const r of list){
        if(r.sleeping||r.removed)continue;
        for(let k=0;k<n&&!r.sleeping;k++){stepOne(r);steps++;if(!r.sleeping)separate(r)}
        if(!r.sleeping)r.pose();
      }
    }
    // Run one body to rest at once (level props). 240 steps (4 s simulated) is enough for
    // a fall plus the damping; whatever still sways is put to sleep where it is.
    function settle(r,max=240){
      if(!r||r.removed)return;
      for(let i=0;i<max&&!r.sleeping;i++){stepOne(r);steps++}
      if(!r.sleeping)sleep(r);
    }
    function remove(r){
      if(!r||r.removed)return;r.removed=true;r.sleeping=true;
      const i=list.indexOf(r);if(i>=0)list.splice(i,1);
    }
    function stats(){
      let awake=0,bad=0;
      for(const r of list){if(!r.sleeping)awake++;for(let i=0;i<N*3;i++)if(!ok(r.pos[i])){bad++;break}}
      return {count:list.length,awake,sleeping:list.length-awake,nan:bad,recovered:nanCount,steps};
    }
    return {add:make,remove,update,settle,stats,list,dispose(){list.length=0}};
  }
  host.ArcRagdoll={createSystem,NODES:{pelvis:P,neck:NK,head:HD,shoulderL:SL,elbowL:EL,handL:HL,shoulderR:SR,elbowR:ER,handR:HR,kneeL:KL,footL:FL,kneeR:KR,footR:FR},
    IMPULSE:{pistol:22,ak:38,mp5:19,m870:68,shotgun:68,python:62,scar:52,barrett:125,m249:36,launcher:165,uzi:20,sawn:84,crossbow:70,flamer:4,minigun:30}};
})(typeof window==='undefined'?globalThis:window);
