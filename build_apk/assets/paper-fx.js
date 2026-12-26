/* Carta in volo: mazzette di Lek, schede elettorali, contratti e volantini di propaganda.
   Un solo gruppo di copie per la valuta e uno per i fogli, tutto riservato al caricamento:
   nei cicli a 60 Hz non si crea nulla. Dati nei Float32Array, ordine e semi ripetibili. */
(function(host){
  'use strict';
  const LEK=150,SHEETS=140,REST=13,FADE=.7;
  // notes/bundles nella valuta, sheets nei fogli; up e out sono le velocità iniziali.
  const BURSTS=Object.freeze({
    money:{notes:44,bundles:11,up:4.1,out:2.5},
    briefcase:{notes:26,bundles:6,up:3.3,out:1.9},
    ballots:{sheets:42,up:3.9,out:2.2,tones:[0xf6f1e2,0xf6f1e2,0xe9d9a8]},
    contracts:{sheets:24,up:2.7,out:1.7,tones:[0xf2ead7,0xe7dcc2,0xd9b98a]},
    bench:{sheets:8,up:2.2,out:1.3,tones:[0xf2ead7,0xcfe0dd]},
    speaker:{sheets:12,up:2.6,out:1.6,tones:[0xe8c9b8,0xd8685c]},
    stamp:{sheets:30,up:3.4,out:2.1,tones:[0xf2ead7,0xe9c6bf]}
  });
  function picture(T,w,h,draw){
    const canvas=host.document?.createElement?.('canvas'),context=canvas?.getContext?.('2d');
    if(!context?.fillText)return null;
    canvas.width=w;canvas.height=h;draw(context,w,h);
    const map=new T.CanvasTexture(canvas);map.colorSpace=T.SRGBColorSpace;return map;
  }
  function note(c,w,h){
    c.fillStyle='#dfe9cf';c.fillRect(0,0,w,h);
    c.strokeStyle='#4f7a52';c.lineWidth=6;c.strokeRect(7,7,w-14,h-14);
    c.fillStyle='#6d9a6a';c.beginPath();c.arc(w*.5,h*.5,h*.27,0,7);c.fill();
    c.fillStyle='#22452c';c.textAlign='center';c.textBaseline='middle';
    c.font='bold '+(h*.24|0)+'px sans-serif';c.fillText('LEK',w*.5,h*.52);
    c.font='bold '+(h*.17|0)+'px sans-serif';c.fillText('5000',w*.17,h*.24);c.fillText('5000',w*.83,h*.78);
  }
  function sheet(c,w,h){
    c.fillStyle='#fffdf6';c.fillRect(0,0,w,h);
    c.fillStyle='#39434a';for(let i=0;i<7;i++)c.fillRect(w*.12,h*(.16+i*.085),w*(i%3===2?.42:.74),h*.026);
    c.strokeStyle='#b02a22';c.lineWidth=5;c.beginPath();c.arc(w*.7,h*.82,h*.1,0,7);c.stroke();
    c.beginPath();c.moveTo(w*.62,h*.74);c.lineTo(w*.78,h*.9);c.moveTo(w*.78,h*.74);c.lineTo(w*.62,h*.9);c.stroke();
  }
  function create(T,group,world,random){
    const color=new T.Color(),matrix=new T.Matrix4(),q=new T.Quaternion(),euler=new T.Euler(),p=new T.Vector3(),s=new T.Vector3();
    const flat=new T.Vector3(),pools=[],textures=[];
    let live=0,tick=0;
    function pool(name,cap,map){
      // Stesso materiale dei frammenti di legno: il programma grafico è già compilato.
      const geometry=new T.BoxGeometry(1,1,1),n=geometry.attributes.position.count;
      geometry.setAttribute('color',new T.Float32BufferAttribute(new Float32Array(n*3).fill(1),3));
      const material=new T.MeshStandardMaterial({map,roughness:.86,vertexColors:true});
      const mesh=new T.InstancedMesh(geometry,material,cap);
      mesh.name=name;mesh.frustumCulled=false;mesh.receiveShadow=true;mesh.visible=false;
      mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);mesh.setColorAt(0,color);
      matrix.makeScale(0,0,0);for(let i=0;i<cap;i++)mesh.setMatrixAt(i,matrix);
      group.add(mesh);if(map)textures.push(map);
      const f=n=>new Float32Array(cap*n);
      const o={mesh,cap,serial:0,live:0,p:f(3),v:f(3),r:f(3),w:f(3),size:f(3),floor:f(1),clear:f(1),drag:f(1),
        age:f(1).fill(1e9),rest:new Uint8Array(cap),state:new Uint8Array(cap)};
      pools.push(o);return o;
    }
    const lek=pool('Mazzette di Lek',LEK,picture(T,256,128,note)),paper=pool('Fogli in volo',SHEETS,picture(T,128,176,sheet));
    function throwOne(o,at,burst,i,sx,sy,sz,drag,tone,floor,origin){
      const n=o.serial++%o.cap,j=n*3,a=i*2.39996+random()*.6,cs=Math.cos(a),sn=Math.sin(a);
      if(!o.state[n]){o.state[n]=1;o.live++;live++}
      const speed=burst.out*(.35+random()*.95);
      let vx=cs*speed,vz=sn*speed;
      if(origin){const dx=at.x-origin.x,dz=at.z-origin.z,d=Math.hypot(dx,dz)||1;vx+=dx/d*.8;vz+=dz/d*.8}
      o.p[j]=at.x+cs*.12;o.p[j+1]=at.y+random()*.25;o.p[j+2]=at.z+sn*.12;
      o.v[j]=vx;o.v[j+1]=burst.up*(.45+random()*.75);o.v[j+2]=vz;
      o.r[j]=random()*6;o.r[j+1]=random()*6;o.r[j+2]=random()*6;
      o.w[j]=(random()-.5)*14;o.w[j+1]=(random()-.5)*6;o.w[j+2]=(random()-.5)*14;
      o.size[j]=sx;o.size[j+1]=sy;o.size[j+2]=sz;
      o.floor[n]=floor;o.drag[n]=drag;o.age[n]=0;o.rest[n]=0;o.clear[n]=1e9;
      const h=Math.hypot(vx,vz);
      if(h>.01){
        p.set(o.p[j],o.p[j+1],o.p[j+2]);flat.set(vx/h,0,vz/h);
        const range=h*1.1,hit=world?.bloodDistance?.(p,flat,range)??world?.rayDistance?.(p,flat,range);
        if(Number.isFinite(hit)&&hit<range-.001)o.clear[n]=Math.max(0,hit-.12);
      }
      o.mesh.setColorAt(n,color.set(tone));
    }
    function spawn(kind,at,origin=null){
      const burst=BURSTS[kind];if(!burst||!at||!Number.isFinite(at.x+at.y+at.z))return 0;
      const share=host.UTQuality?.low?.55:host.UTQuality?.medium?.8:1;
      const base=world?.bloodFloor?.(at.x,at.z,at.y)??world?.footHeight?.(at.x,at.z,at.y),floor=Number.isFinite(base)?base:at.y-1;
      const notes=Math.round((burst.notes||0)*share),bundles=Math.round((burst.bundles||0)*share),sheets=Math.round((burst.sheets||0)*share);
      for(let i=0;i<bundles;i++)throwOne(lek,at,burst,i,.26,.075,.13,.35,i%3?0xffffff:0xffe6a8,floor,origin);
      for(let i=0;i<notes;i++)throwOne(lek,at,burst,i,.23,.004,.115,6.5+random()*2,0xffffff,floor,origin);
      for(let i=0;i<sheets;i++)throwOne(paper,at,burst,i,.2,.004,.28,6+random()*2.5,burst.tones[i%burst.tones.length],floor,origin);
      for(const o of pools)if(o.live){o.mesh.visible=true;o.mesh.instanceColor.needsUpdate=true}
      return notes+bundles+sheets;
    }
    function step(dt){
      if(!live)return;
      tick++;
      for(const o of pools){
        if(!o.live)continue;
        for(let n=0;n<o.cap;n++){
          if(!o.state[n])continue;
          const j=n*3,age=o.age[n]+=dt;
          if(o.rest[n]){
            if(age<REST)continue;
            const k=1-(age-REST)/FADE;
            if(k<=0){o.state[n]=0;o.live--;live--;s.set(0,0,0)}
            else s.set(o.size[j]*k,o.size[j+1],o.size[j+2]*k);
          }else{
            const drag=o.drag[n],light=drag>1;
            o.v[j+1]+=(-9.81-o.v[j+1]*drag)*dt;
            // Il foglio plana di lato mentre cade: due onde sfasate, nessun rumore casuale nel ciclo.
            const slow=Math.exp(-dt*(light?1.5:.4)),sway=light?Math.sin(age*5.2+n)*1.5*dt:0;
            o.v[j]=o.v[j]*slow+sway;o.v[j+2]=o.v[j+2]*slow+(light?Math.cos(age*4.3+n*1.7)*1.5*dt:0);
            const h=Math.hypot(o.v[j],o.v[j+2])*dt,f=h>o.clear[n]?o.clear[n]/h:1;
            o.p[j]+=o.v[j]*dt*f;o.p[j+2]+=o.v[j+2]*dt*f;o.clear[n]-=h*f;
            if(f<1){o.v[j]*=-.2;o.v[j+2]*=-.2;o.clear[n]=.1}
            o.p[j+1]+=o.v[j+1]*dt;
            o.r[j]+=o.w[j]*dt;o.r[j+1]+=o.w[j+1]*dt;o.r[j+2]+=o.w[j+2]*dt;
            if((tick+n)%6===0){const y=world?.bloodFloor?.(o.p[j],o.p[j+2],o.p[j+1]);if(Number.isFinite(y))o.floor[n]=y}
            const ground=o.floor[n]+o.size[j+1]*.5+.004+(n%7)*.0012;
            if(o.p[j+1]<=ground&&o.v[j+1]<0){
              o.p[j+1]=ground;o.rest[n]=1;o.r[j]=o.r[j+2]=0;o.age[n]=(n%9)*.35;
            }
            s.set(o.size[j],o.size[j+1],o.size[j+2]);
          }
          p.set(o.p[j],o.p[j+1],o.p[j+2]);
          q.setFromEuler(euler.set(o.r[j],o.r[j+1],o.r[j+2]));
          o.mesh.setMatrixAt(n,matrix.compose(p,q,s));o.mesh.instanceMatrix.needsUpdate=true;
        }
        if(!o.live)o.mesh.visible=false;
      }
    }
    function dispose(){
      for(const o of pools){o.mesh.removeFromParent();o.mesh.geometry.dispose();o.mesh.material.dispose();o.mesh.dispose()}
      for(const map of textures)map.dispose();
      live=0;
    }
    return {spawn,step,dispose,get count(){return live},_pools:pools};
  }
  host.UTPaperFX={BURSTS,create};
})(typeof window==='undefined'?globalThis:window);
