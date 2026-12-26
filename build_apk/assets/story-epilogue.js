/* Epilogo dopo il livello 13 (docs/ECONOMIA_E_STORIA.md): nell'aula vuota Idramo offre a Edo il Paese per
 * una firma. Edo spezza la penna, strappa il microfono e restituisce la parola all'aula.
 * Riusa il set dell'emiciclo; qui ci sono solo gli oggetti di scena, i gesti e le inquadrature. */
(function(host){
 'use strict';
 const PI=Math.PI,unit=n=>Math.max(0,Math.min(1,n));
 const smooth=(a,b,t)=>{const p=unit((t-a)/(b-a));return p*p*(3-2*p)};
 // Altezza dei quattro gradini della tribuna, dal bordo anteriore verso il podio.
 const floorAt=z=>z>-2.3?.025:z>-2.62?.025+.115*unit((-2.3-z)/.2):Math.min(.56,.14+.14*unit((-2.62-z)/.96)*3);
 function act(T,k,o){
  const [ask,answer,plea,close]=o.lines,{metal,place}=k;
  const mat=(color,roughness,metalness=0)=>new T.MeshStandardMaterial({color,roughness,metalness});
  const block=new T.BoxGeometry(1,1,1),tube=new T.CylinderGeometry(.5,.5,1,14);
  const part=(parent,geometry,material,x,y,z,w,h,d)=>{
   const m=new T.Mesh(geometry,material);m.position.set(x,y,z);m.scale.set(w,h,d);parent.add(m);return m
  };
  // Contratto con il sigillo di ceralacca e l'inchiostro che si allarga.
  const paper=mat(0xf4ead0,.9),wax=mat(0x9b1420,.42),inkMat=mat(0x101a3c,.3);
  const deed=place(block,paper,0,1.732,-4.36);deed.scale.set(.3,.006,.4);deed.rotation.y=.06;
  for(let i=0;i<6;i++)metal(0x4b4238,-.01,1.737,-4.5+i*.036,.2-.03*(i%3),.001,.006,.06);
  const seal=place(tube,wax,.09,1.741,-4.24);seal.scale.set(.052,.012,.052);
  const ink=place(new T.CircleGeometry(.5,28),inkMat,-.03,1.7375,-4.25,0,-PI/2);
  // La penna d'oro: due metà che restano unite finché Edo non le spezza.
  const gold=mat(0xe0a83a,.22,.6),black=mat(0x15151b,.25,.2),steel=mat(0xe6edf2,.2,.7);
  const pen=[new T.Group(),new T.Group()];
  part(pen[0],tube,black,0,.042,0,.017,.084,.017);part(pen[0],tube,gold,0,.004,0,.019,.012,.019);part(pen[0],block,gold,.01,.06,0,.003,.05,.005);
  part(pen[1],tube,black,0,-.034,0,.017,.068,.017);part(pen[1],new T.ConeGeometry(.5,1,12),steel,0,-.082,0,.013,.028,.013).rotation.x=PI;
  // Microfono da strappare, con il suo spezzone di cavo.
  const mic=new T.Group(),grille=mat(0x20252b,.42,.4),rim=new T.MeshBasicMaterial({color:0xff3820,toneMapped:false});
  part(mic,tube,grille,0,.05,0,.05,.12,.05);part(mic,tube,rim,0,-.012,0,.054,.016,.054);part(mic,tube,black,0,-.09,0,.026,.15,.026);
  const wire=new T.Mesh(new T.TubeGeometry(new T.CatmullRomCurve3([[0,-.16,0],[.02,-.26,.01],[-.03,-.35,.03],[.03,-.45,.02]].map(p=>new T.Vector3(...p))),18,.007,6),black);
  mic.add(wire);
  const objects=[...pen,mic];
  for(const g of objects)k.scene.add(g);
  const hand={edo:o.heroRoot.getObjectByName('handR'),idramo:o.badRoot.getObjectByName('handR')};
  const arm=o.heroRoot.getObjectByName('armR'),fore=o.heroRoot.getObjectByName('foreR');
  const at=new T.Vector3(),to=new T.Vector3(),rot=new T.Quaternion(),flat=new T.Quaternion().setFromEuler(new T.Euler(0,.5,PI/2));
  const upright=new T.Quaternion(),stand=new T.Vector3(.36,2.02,-4.52),tilt=new T.Quaternion().setFromEuler(new T.Euler(-.5,0,.3));
  const grip=(bone,out)=>{bone.updateWorldMatrix(true,false);return out.set(0,-.085,.025).applyMatrix4(bone.matrixWorld)};
  // Momenti della scena, legati alle battute.
  const offer=ask.start+3.7,take=answer.end+.35,snap=answer.end+2.35,fall=snap+.7;
  const reach=plea.end+.25,torn=plea.end+1.05,turn=plea.end+1.5,leave=close.end+1.3,drop=close.end+.75;
  const gate=(a,b,c,d,t)=>smooth(a,b,t)*(1-smooth(c,d,t));
  function pens(t){
   const broken=t>=snap;
   if(t<offer-.5)for(const p of pen){p.position.set(.17,1.746,-4.34);p.quaternion.copy(flat)}
   else if(t<take+.55){
    // Dalla mano di Idramo a quella di Edo.
    grip(hand.idramo,at);const u=smooth(take,take+.5,t);
    if(u)at.lerp(grip(hand.edo,to),u);
    const rise=smooth(offer-.5,offer,t);to.set(.17,1.746,-4.34);at.lerp(to,1-rise);
    for(const p of pen){p.position.copy(at);p.quaternion.slerpQuaternions(flat,tilt,rise)}
   }else{
    grip(hand.edo,at);
    pen.forEach((p,i)=>{
     const side=i?-1:1,age=t-fall;
     if(!broken){p.position.copy(at);p.quaternion.copy(tilt);return}
     // Le due metà si aprono fra le dita, poi cadono sul contratto.
     const open=smooth(snap,snap+.09,t);
     p.position.copy(at);p.position.x+=side*.035*open;p.position.y+=side*.012*open;
     p.quaternion.copy(tilt).multiply(rot.setFromAxisAngle(to.set(0,0,1),side*.7*open));
     if(age<0)return;
     const y=p.position.y-4.6*age*age,land=1.746;
     to.set(side*.075-.02,0,-4.33+side*.045);const u=smooth(0,.3,age);
     p.position.set(p.position.x+(to.x-p.position.x)*u,Math.max(land,y),p.position.z+(to.z-p.position.z)*u);
     if(y<=land){p.position.set(to.x,land,to.z);p.quaternion.copy(flat)}
    });
   }
   const spread=smooth(fall+.32,fall+2.6,t);
   ink.visible=spread>0;ink.scale.set(.15*spread,.12*spread,1);
  }
  function microphone(t){
   if(t<torn){mic.position.copy(stand);mic.quaternion.copy(tilt);
    // Il gambo cede prima di staccarsi.
    if(t>reach+.35)mic.position.x-=.02*Math.sin((t-reach)*46);
    return}
   if(t<drop){
    grip(hand.edo,at);const u=smooth(torn,torn+.12,t);
    mic.position.copy(stand).lerp(at,u);mic.position.y+=.05*u;mic.quaternion.slerpQuaternions(tilt,upright,u);return
   }
   // Appoggiato sul podio, puntato verso l'aula.
   grip(hand.edo,at);at.y+=.05;const u=smooth(drop,drop+.45,t);
   mic.position.copy(at).lerp(to.set(-.3,1.765,-4.36),u);
   mic.quaternion.slerpQuaternions(upright,rot.setFromEuler(new T.Euler(PI/2-.06,0,.2)),u)
  }
  return (t,dt)=>{
   const walkIn=smooth(.2,ask.start+.5,t),out=Math.max(0,t-leave),faced=smooth(turn,turn+.8,t);
   const z=(1.35-4.98*walkIn)+Math.min(6.2,1.18*out)*smooth(0,.5,out),x=-.12;
   const moving=t<ask.start+.5?Math.sin(PI*unit(t/(ask.start+.5)))*.95:smooth(0,.5,out)*.9;
   const receive=gate(take-.25,take+.4,fall-.1,fall+.5,t),pull=gate(reach,reach+.5,drop+.1,drop+.7,t),talk=gate(turn+.3,turn+1,drop,drop+.5,t);
   o.hero(x,floorAt(z),z,PI-PI*faced,moving,.05*Math.sin(t*.7)*(1-faced),-.03+.05*receive,Math.max(receive*.82,pull*.8,talk*.94));
   // Il microfono va alla bocca solo mentre parla all'aula.
   arm.rotation.x+=.2*talk;arm.rotation.y+=.56*talk;arm.rotation.z+=.46*talk;fore.rotation.x-=1.06*talk;
   // Idramo offre, si aggrappa alla parola e infine resta senza voce.
   const beg=gate(offer-.7,offer,take+.3,take+.9,t),rage=gate(plea.start-.2,plea.start+.3,torn,torn+.5,t),silent=smooth(torn+.2,torn+1.6,t);
   o.bad(.1*Math.sin(t*.8)*(1-silent)*.4,.56,-4.98-.32*smooth(torn-.1,torn+.45,t),-.02,0,
    .1*Math.sin(t*1.9)*rage-.25*silent,-.05-.32*silent*smooth(close.start,close.end,t),Math.max(.1+.2*Math.sin(t*2.3)*(1-silent),beg*.78,rage*.95)*(1-.8*silent));
   pens(t);microphone(t);
   const he=o.he+.535,by=o.ve+.56;
   if(t<ask.start-.35){
    const u=smooth(-.3,ask.start,t);
    o.shot(1.9-.9*u,1.35+.35*u,5.4-2.1*u,-.1,1.75+.3*u,-3.6,46-6*u)
   }else if(t<ask.start+1.5){
    const u=smooth(ask.start-.35,ask.start+1.7,t);
    o.shot(-.98+.12*u,he+.05,-2.72-.1*u,.12,by-.1,-5,30-2*u)
   }else if(t<offer-.15){
    const u=smooth(ask.start+1.5,offer,t);
    o.shot(.62-.16*u,by-.02,-3.42-.12*u,-.02,by-.1,-5,27-2*u)
   }else if(t<answer.start-.25){
    const u=smooth(offer-.15,answer.start,t);
    o.shot(-1.02+.2*u,2.32-.04*u,-3.66-.06*u,.07,1.86,-4.52,30-3*u)
   }else if(t<answer.end+.2){
    const u=smooth(answer.start-.25,answer.end+.3,t);
    o.shot(.66-.24*u,he-.1,-4.72+.06*u,-.13,he-.1,z,30-5*u)
   }else if(t<fall+.12){
    const u=smooth(answer.end+.2,fall,t);grip(hand.edo,at);
    o.shot(.62-.1*u,2.24,-4.62+.05*u,-.06+at.x*.35,at.y-.02,-4.0,26-4*u)
   }else if(t<plea.start-.2){
    const u=smooth(fall+.12,plea.start,t);
    o.shot(-.36+.05*u,2.26-.03*u,-3.93-.02*u,0,1.73,-4.32,31-3*u)
   }else if(t<plea.end+.1){
    const u=smooth(plea.start-.2,plea.end+.1,t);
    o.shot(-.6+.1*u,by-.12,-3.78-.1*u,.02,by-.1,-5,30-4*u)
   }else if(t<turn+.15){
    const u=smooth(plea.end+.1,turn+.15,t);
    o.shot(1.72-.12*u,2.4,-3.5+.08*u,.05,2.12,-4.35,34-2*u)
   }else if(t<close.end+.35){
    const u=smooth(turn+.15,close.end+.35,t);
    o.shot(.5-.24*u,1.86+.12*u,-1.2-.28*u,-.1,he-.16,z,36-6*u)
   }else{
    const u=smooth(close.end+.35,o.duration,t);
    o.shot(.9-.9*u,2.1+2.05*u,1.6+5.1*u,0,2.35+.75*u,-5.2,46+5*u)
   }
  }
 }
 host.UTStoryEpilogue={act};
})(window);
