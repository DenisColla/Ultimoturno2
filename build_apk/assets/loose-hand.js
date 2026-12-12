/* Detached zombie costume and skinned figure parts, frozen at the current pose. */
(function(host){
  'use strict';
  const T=host.THREE,cut=.52,topologies=new WeakMap(),down=new T.Vector3(0,-1,0);
  const names={armL:'Braccio sinistro',armR:'Braccio destro',thighL:'Gamba sinistra',thighR:'Gamba destra',head:'Testa'};
  const axis=new T.Vector3(),probe=new T.Vector3(),next=new T.Vector3(),rotation=new T.Matrix4();
  const localHit=new T.Vector3(),color=new T.Color(),capTint=new T.Color(.48,.025,.042);
  // Detachment is synchronous. Scratch values never escape into a mesh or a live slot.
  const posed=new T.Vector3(),other=new T.Vector3(),incoming=new T.Vector3(),at=new T.Vector3();
  const capCenter=new T.Vector3(),capX=new T.Vector3(),capY=new T.Vector3(),radial=new T.Vector3();
  const inverse=new T.Matrix4(),anchor=new T.Vector3(),center=new T.Vector3(),extent=new T.Vector3(),box=new T.Box3();
  const shardPoint=new T.Vector3(),shardDir=new T.Vector3(),shardOrigin=new T.Vector3(0,.075,.025),shardCenter=new T.Vector3();

  function topology(mesh,part){
    const geometry=mesh.geometry;
    let cache=topologies.get(geometry);
    if(!cache){cache=new Map();topologies.set(geometry,cache)}
    if(cache.has(part))return cache.get(part);
    const indices=geometry.index.array,vertices=geometry.attributes.position.count;
    const {attribute,channel}=host.ArcDamageLook.partWeights(mesh,part);
    const weights=new Float32Array(vertices);
    for(let i=0;i<vertices;i++)weights[i]=attribute.getComponent(i,channel);
    const refs=[],triangles=[],groups=[],seam=new Set(),memo=new Map();
    const sources=[],slots=new Int32Array(vertices).fill(-1);
    function source(i){
      if(slots[i]===-1){slots[i]=sources.length;sources.push(i)}
      return slots[i];
    }
    function keep(a,b=a,t=0){
      if(a>b){const swap=a;a=b;b=swap;t=1-t}
      const key=a*vertices+b;
      if(!memo.has(key)){memo.set(key,refs.length);refs.push({a:source(a),b:source(b),t,seam:false})}
      return memo.get(key);
    }
    const ranges=geometry.groups.length?geometry.groups:[{start:0,count:indices.length,materialIndex:0}];
    for(const range of ranges){
      const start=triangles.length;
      for(let i=range.start;i<range.start+range.count;i+=3){
        if(weights[indices[i]]<cut&&weights[indices[i+1]]<cut&&weights[indices[i+2]]<cut)continue;
        const polygon=[];
        for(let j=0;j<3;j++){
          const a=indices[i+j],b=indices[i+(j+1)%3],wa=weights[a],wb=weights[b];
          if(wa>=cut)polygon.push(keep(a));
          if((wa>=cut)!==(wb>=cut)){
            const edge=keep(a,b,(cut-wa)/(wb-wa));polygon.push(edge);seam.add(edge);
          }
        }
        for(let j=1;j+1<polygon.length;j++)triangles.push(polygon[0],polygon[j],polygon[j+1]);
      }
      if(start!==triangles.length)groups.push({start,count:triangles.length-start,slot:range.materialIndex});
    }
    for(const i of seam)refs[i].seam=true;
    const entry={refs,triangles,groups,sources,points:new Float32Array(sources.length*3),
      ring:Uint32Array.from(seam),order:new Uint32Array(seam.size),angles:new Float64Array(seam.size)};
    cache.set(part,entry);return entry;
  }

  function capGeometry({shell,topo}){
    const {ring,angles,order}=topo,attr=shell.geometry.attributes.position,n=ring.length;
    capCenter.set(0,0,0);capX.set(0,0,0);capY.set(0,0,0);
    for(let i=0;i<n;i++)capCenter.add(radial.fromBufferAttribute(attr,ring[i]));
    capCenter.divideScalar(n);
    for(let i=0;i<n;i++){
      radial.fromBufferAttribute(attr,ring[i]).sub(capCenter);
      if(radial.lengthSq()>capX.lengthSq())capX.copy(radial);
    }
    capX.normalize();
    for(let i=0;i<n;i++){
      radial.fromBufferAttribute(attr,ring[i]).sub(capCenter);
      radial.addScaledVector(capX,-radial.dot(capX));
      if(radial.lengthSq()>capY.lengthSq())capY.copy(radial);
    }
    capY.normalize();
    for(let i=0;i<n;i++){
      radial.fromBufferAttribute(attr,ring[i]).sub(capCenter);
      angles[i]=Math.atan2(capY.dot(radial),capX.dot(radial));order[i]=i;
    }
    order.sort((a,b)=>angles[a]-angles[b]);
    const positions=new Float32Array(3*(n+1)),index=[];
    capCenter.toArray(positions);
    for(let i=0;i<n;i++){
      radial.fromBufferAttribute(attr,ring[order[i]]).toArray(positions,3*(i+1));
      index.push(0,1+i,1+(i+1)%n);
    }
    const g=new T.BufferGeometry();g.setAttribute('position',new T.BufferAttribute(positions,3));
    g.setIndex(index);g.computeVertexNormals();return g;
  }
  function shellMaterial(base){
    return new T.MeshStandardMaterial({color:base.color,map:base.map,roughness:base.roughness,metalness:base.metalness,
      vertexColors:true,side:T.DoubleSide});
  }
  function freeze(mesh,part,impact,owned,materials){
    const g=mesh.geometry,uv=g.attributes.uv,topo=topology(mesh,part);
    if(!topo.triangles.length)return null;
    const {points,sources,refs}=topo,n=refs.length;
    for(let i=0;i<sources.length;i++){
      mesh.getVertexPosition(sources[i],posed).applyMatrix4(mesh.matrixWorld).toArray(points,i*3);
    }
    // Only the finished mesh owns these arrays. The pose cache stays with the topology.
    const positions=new Float32Array(3*n),colors=new Float32Array(3*n),texcoords=uv?new Float32Array(2*n):null;
    for(let i=0;i<n;i++){
      const {a,b,t,seam}=refs[i];
      posed.fromArray(points,a*3);
      if(a!==b)posed.lerp(other.fromArray(points,b*3),t);
      posed.toArray(positions,i*3);
      if(uv){
        const u=uv.getX(sources[a]),v=uv.getY(sources[a]);
        texcoords[2*i]=u+(uv.getX(sources[b])-u)*t;
        texcoords[2*i+1]=v+(uv.getY(sources[b])-v)*t;
      }
      const dist=impact?posed.distanceTo(impact):1;
      color.setRGB(1,1,1).lerp(capTint,seam?.74:Math.max(0,1-dist/.17)*.9);
      color.toArray(colors,3*i);
    }
    const output=new T.BufferGeometry();
    output.setAttribute('position',new T.BufferAttribute(positions,3));
    output.setAttribute('color',new T.BufferAttribute(colors,3));
    if(uv)output.setAttribute('uv',new T.BufferAttribute(texcoords,2));
    output.setIndex(topo.triangles);
    for(const r of topo.groups)output.addGroup(r.start,r.count,r.slot);
    output.computeVertexNormals();owned.push(output);
    const base=Array.isArray(mesh.material)?mesh.material:[mesh.material];
    const mats=base.map(m=>{const mat=shellMaterial(m);materials.push(mat);return mat});
    const shell=new T.Mesh(output,Array.isArray(mesh.material)?mats:mats[0]);shell.name=mesh.name;
    return {shell,topo};
  }
  // Divide the original skin and hair shells into five angular sections. Each
  // open shell gets a dark inner fan so the pieces stay readable as they turn.
  const sections=[[-.8,.4,.7],[.8,.5,.5],[.1,.6,-.9],[-.7,-.65,-.25],[.64,-.75,.2]].map(a=>new T.Vector3(...a).normalize());
  function shardMeshes(mesh,slots,capMaterial){
    const g=mesh.geometry,attr=g.attributes.position,uv=g.attributes.uv,vc=g.attributes.color;
    const index=g.index?.array||null,parts=sections.map(()=>({map:new Map(),indices:[],positions:[],colors:[],uv:[],edges:new Map()}));
    const pos=shardPoint,dir=shardDir;
    function keep(group,id){
      if(group.map.has(id))return group.map.get(id);
      const k=group.map.size;group.map.set(id,k);
      pos.fromBufferAttribute(attr,id);group.positions.push(pos.x,pos.y,pos.z);
      if(uv)group.uv.push(uv.getX(id),uv.getY(id));
      if(vc)group.colors.push(vc.getX(id),vc.getY(id),vc.getZ(id));
      return k;
    }
    for(let i=0,count=index?index.length:attr.count;i<count;i+=3){
      const ia=index?index[i]:i,ib=index?index[i+1]:i+1,ic=index?index[i+2]:i+2;
      dir.fromBufferAttribute(attr,ia).add(pos.fromBufferAttribute(attr,ib)).add(pos.fromBufferAttribute(attr,ic));
      dir.divideScalar(3).applyMatrix4(inverse).sub(shardOrigin);
      let nearest=0,best=-Infinity;
      for(let j=0;j<sections.length;j++){const v=dir.dot(sections[j]);if(v>best){best=v;nearest=j}}
      const group=parts[nearest],a=keep(group,ia),b=keep(group,ib),c=keep(group,ic);
      group.indices.push(a,b,c);
      if(mesh.name!=='body')continue;
      for(const [x,y] of [[a,b],[b,c],[c,a]]){
        const key=Math.min(x,y)*attr.count+Math.max(x,y);
        if(group.edges.has(key))group.edges.delete(key);else group.edges.set(key,[x,y]);
      }
    }
    for(let j=0;j<parts.length;j++){
      const group=parts[j];if(!group.indices.length)continue;
      const out=new T.BufferGeometry(),idx=group.indices;
      const shellCount=idx.length,c=group.positions.length/3;
      if(group.edges.size){
        group.positions.push(shardCenter.x,shardCenter.y,shardCenter.z);
        if(vc)group.colors.push(.45,.03,.045);
        if(uv)group.uv.push(0,0);
        for(const [a,b] of group.edges.values())idx.push(c,b,a);
      }
      out.setAttribute('position',new T.Float32BufferAttribute(group.positions,3));
      if(uv)out.setAttribute('uv',new T.Float32BufferAttribute(group.uv,2));
      if(vc)out.setAttribute('color',new T.Float32BufferAttribute(group.colors,3));
      out.setIndex(idx);out.addGroup(0,shellCount,0);
      if(idx.length>shellCount)out.addGroup(shellCount,idx.length-shellCount,1);
      out.computeVertexNormals();
      const shellMat=Array.isArray(mesh.material)?mesh.material[0]:mesh.material;
      const m=new T.Mesh(out,[shellMat,capMaterial]);m.name=mesh.name;slots[j].add(m);
    }
  }

  function create(scene,world,onRest){
    const seams=new Map(),capMat=new T.MeshStandardMaterial({color:0x50202b,roughness:.47,side:T.DoubleSide});
    const pieces=Array.from({length:44},()=>({root:null,batch:null,geometries:[],
      velocity:new T.Vector3(),spin:new T.Vector3(),supports:new Float32Array(3*supportDirections.length)}));
    const maxima=new Float64Array(supportDirections.length);
    let cursor=0,count=0,seed=0x16bd32a7,revision=world.floorRevision;
    function random(){seed^=seed<<13;seed^=seed>>>17;seed^=seed<<5;return (seed>>>0)/4294967296}
    function clearActor(actor){
      const list=seams.get(actor);if(!list)return;
      for(const cap of list){cap.removeFromParent();cap.geometry.dispose()}
      seams.delete(actor);
    }
    function remove(p){
      p.root.removeFromParent();
      for(const g of p.geometries)g.dispose();
      if(--p.batch.remaining===0)for(const m of p.batch.materials)m.dispose();
      p.root=p.batch=null;p.geometries.length=0;
    }
    function choose(actor,hit){
      const part=hit.zone;
      // A body that bursts leaves nothing to sever. Limb zones only come off once
      // the combat rules say their accumulated damage crossed the threshold.
      if(hit.burst)return [];
      if(part==='head')return hit.sever===false?[]:['head'];
      const m=/^(arm|fore|hand|thigh|shin|foot)([LR])$/.exec(part);
      if(m)return hit.sever===false?[]:[(/^(arm|fore|hand)$/.test(m[1])?'arm':'thigh')+m[2]];
      if(!hit.heavy&&!hit.lethal)return [];
      if(!['torso','pelvis','shoulders','neck'].includes(part))return [];
      if(hit.at)localHit.copy(hit.at);else actor.root.getWorldPosition(localHit);
      actor.root.worldToLocal(localHit);
      const side=Math.abs(localHit.x)>.025?(localHit.x>0?'L':'R'):((hit.targetId||0)%2?'L':'R');
      const other=side==='L'?'R':'L',low=part==='pelvis';
      if(!hit.lethal)return ['arm'+side,'arm'+other].filter(key=>!actor.damageLook.missing(key)).slice(0,1);
      const options=low?['thigh'+side,'arm'+other,'thigh'+other,'arm'+side]:['arm'+side,'thigh'+other,'arm'+other,'thigh'+side];
      return options.filter(key=>!actor.damageLook.missing(key)).slice(0,hit.heavy&&hit.lethal?2:1);
    }
    function release(actor,part,hit,floor){
      const body=actor.root.getObjectByName('body'),bone=body?.skeleton?.getBoneByName(part);
      if(!bone||actor.damageLook.missing(part))return false;
      incoming.copy(hit.direction);bone.getWorldPosition(anchor);
      at.copy(hit.at||anchor);
      const temp=[],materials=[],a=freeze(body,part,at,temp,materials);
      if(!a)return false;
      const cloth=actor.root.getObjectByName('cloth'),c=cloth&&freeze(cloth,part,at,temp,materials);
      const source=c?.topo.ring.length>=6?c:a;
      inverse.copy(bone.matrixWorld).invert();
      const container=new T.Group();container.add(a.shell);if(c)container.add(c.shell);
      const accessoryBone=part==='head'?bone:/^thigh/.test(part)?body.skeleton.getBoneByName('foot'+part.slice(-1)):null;
      if(accessoryBone)for(const child of accessoryBone.children){
        if(!child.isMesh||child.userData.arcSeam||!child.visible)continue;
        if(part==='head'&&child.geometry.type==='SphereGeometry')continue;
        const base=child.material,mat=new T.MeshStandardMaterial({map:base.map,color:base.color,vertexColors:base.vertexColors,
          roughness:base.roughness,alphaTest:base.alphaTest,side:base.side});materials.push(mat);
        const g=new T.BufferGeometry().copy(child.geometry).applyMatrix4(child.matrixWorld);temp.push(g);
        const m=new T.Mesh(g,mat);m.name=part==='head'?'capelli':'scarpa';container.add(m);
      }
      const end=source.topo.ring.length>=3?new T.Mesh(capGeometry(source),capMat):null;
      if(end){temp.push(end.geometry);container.add(end)}
      if(!actor.damageLook.removePart(part)){for(const g of temp)g.dispose();for(const m of materials)m.dispose();return false}
      if(end){
        const cap=new T.Mesh(new T.BufferGeometry().copy(end.geometry).applyMatrix4(inverse),capMat);
        cap.userData.arcSeam=true;cap.name='Chiusura '+part;bone.add(cap);
        if(!seams.has(actor))seams.set(actor,[]);seams.get(actor).push(cap);
      }
      let chunks=[container];
      if(part==='head'){
        const groups=sections.map(()=>new T.Group());
        shardCenter.copy(shardOrigin).applyMatrix4(bone.matrixWorld);
        for(const m of container.children){if(m!==end)shardMeshes(m,groups,capMat)}
        chunks=groups.filter(g=>g.children.length);for(const g of temp)g.dispose();
      }
      if(!chunks.length){for(const m of materials)m.dispose();return true}
      const batch={remaining:chunks.length,materials};
      const sign=part.endsWith('L')?1:-1;
      for(let j=0;j<chunks.length;j++){
        const root=chunks[j];root.name='Parte del modello';root.userData.part=part;
        const p=pieces[cursor];cursor=(cursor+1)%pieces.length;
        if(p.root)remove(p);else count++;
        p.root=root;p.batch=batch;p.floor=floor;p.age=0;p.rest=p.pooled=false;
        box.makeEmpty();
        for(const child of root.children){
          const a=child.geometry.attributes.position;
          for(let k=0;k<a.count;k++)box.expandByPoint(posed.fromBufferAttribute(a,k));
        }
        box.getCenter(center);box.getSize(extent);
        p.radius=Math.min(.115,Math.max(.035,extent.length()*.15));
        const {supports,geometries,velocity:v,spin}=p;
        maxima.fill(-Infinity);
        for(const mesh of root.children){
          mesh.geometry.translate(-center.x,-center.y,-center.z);geometries.push(mesh.geometry);
          const a=mesh.geometry.attributes.position;
          // One extreme per direction over the entire piece, including clothing.
          for(let k=0;k<a.count;k++){
            posed.fromBufferAttribute(a,k);
            for(let j=0;j<supportDirections.length;j++){
              const distance=posed.dot(supportDirections[j]);
              if(distance>maxima[j]){maxima[j]=distance;posed.toArray(supports,3*j)}
            }
          }
        }
        root.position.copy(center);scene.add(root);
        if(part==='head')v.copy(sections[j]).transformDirection(bone.matrixWorld).multiplyScalar(3.1);
        else v.copy(center).sub(anchor).setY(0).normalize().multiplyScalar(.8);
        v.addScaledVector(incoming,part==='head'?2.0:2.4);v.y=Math.max(.4,v.y)+1.85+random()*.65;
        spin.set(3.2*sign,2.4,-3.6*sign);
        if(part==='head')spin.multiplyScalar((j%2?1:-1)*(1+j*.16));
      }
      return true;
    }
    function detach(actor,hit,floor){
      if(hit.victim!=='zombie'||!actor.damageLook||!hit.direction)return false;
      actor.root.updateWorldMatrix(true,true);
      const detached=choose(actor,hit).filter(part=>release(actor,part,hit,floor));
      if(detached.length)hit.detachedParts=detached;
      return detached.length>0;
    }
    function lowest(p,exact=false){
      const m=rotation.makeRotationFromQuaternion(p.root.quaternion).elements;let y=Infinity;
      if(exact)for(const g of p.geometries){
        const a=g.attributes.position.array;
        for(let i=0;i<a.length;i+=3)y=Math.min(y,m[1]*a[i]+m[5]*a[i+1]+m[9]*a[i+2]);
      }else{
        const a=p.supports;
        for(let i=0;i<a.length;i+=3)y=Math.min(y,m[1]*a[i]+m[5]*a[i+1]+m[9]*a[i+2]);
      }
      return y;
    }
    const distance=world.bloodDistance||world.rayDistance;
    function update(dt){
      const changed=revision!==world.floorRevision;revision=world.floorRevision;
      for(let i=1;i<=count;i++){
        const p=pieces[(cursor+pieces.length-i)%pieces.length];
        const pos=p.root.position,v=p.velocity;
        if(p.rest){
          if(!changed||!world.bloodFloor||world.bloodFloor(pos.x,pos.z,p.floor)>=p.floor-.025)continue;
          p.rest=false;p.age=0;v.set(0,0,0);
        }
        p.age+=dt;if(p.age>9){p.rest=true;continue}
        const previousBottom=pos.y+lowest(p);
        p.root.rotateX(p.spin.x*dt);p.root.rotateY(p.spin.y*dt);p.root.rotateZ(p.spin.z*dt);
        v.y-=9.2*dt;next.set(pos.x+v.x*dt,pos.y,pos.z+v.z*dt);
        axis.copy(v).setY(0).normalize();
        const reach=Math.hypot(v.x,v.z)*dt+p.radius;
        const blocked=world.bloodDistance?world.bloodDistance(pos,axis,reach)<reach:
          !world.clearLine(pos,probe.copy(next).addScaledVector(axis,p.radius));
        if(blocked){v.x*=-.23;v.z*=-.23;next.x=pos.x;next.z=pos.z}
        next.y+=v.y*dt;
        const low=lowest(p),base=world.bloodFloor?world.bloodFloor(next.x,next.z,previousBottom):
          world.footHeight?world.footHeight(next.x,next.z,p.floor):world.support(next.x,next.z,p.floor);
        if(Number.isFinite(base))p.floor=base;
        let support=base===-Infinity?-Infinity:p.floor;
        if(distance&&v.y<=0){
          probe.set(next.x,previousBottom+.045,next.z);
          const span=Math.max(.06,probe.y-(next.y+low)+.008),d=distance.call(world,probe,down,span);
          if(d<span-.001)support=Math.max(support,probe.y-d);
        }
        if(next.y+low<=support+.002&&v.y<0){
          const bounce=-v.y*.23;
          v.x*=.52;v.z*=.52;p.spin.multiplyScalar(.47);
          if(bounce<.31&&Math.hypot(v.x,v.z)<.43){
            p.rest=true;
            if(onRest&&!p.pooled&&(p.batch.remaining<=1||p.root.userData.part!=='head'||random()<.4)){
              p.pooled=true;onRest({x:next.x,y:support,z:next.z});
            }
          }
          next.y=support-lowest(p,true)+.002;
          v.y=bounce;
        }else if(v.y>0&&distance){
          axis.set(0,1,0);const h=distance.call(world,pos,axis,Math.max(0,next.y-pos.y)+.015);
          if(h<next.y-pos.y){next.y=pos.y+Math.max(0,h-.006);v.y=0}
        }
        pos.copy(next);
      }
    }
    function dispose(){
      for(const p of pieces)if(p.root)remove(p);
      count=cursor=0;
      for(const a of seams.keys())clearActor(a);
      capMat.dispose();
    }
    return {detach,clearActor,update,dispose};
  }
  const supportDirections=[];
  for(const x of [-1,0,1])for(const y of [-1,0,1])for(const z of [-1,0,1])if(x||y||z)supportDirections.push(new T.Vector3(x,y,z).normalize());
  host.ArcLooseHands={create};
})(typeof window==='undefined'?globalThis:window);
