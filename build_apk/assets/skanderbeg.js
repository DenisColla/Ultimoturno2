/* Original parade armour based on the two supplied statue views.
 * Rigid pieces are baked by joint and share geometry between both players. */
(function(host){
 'use strict';
 const TAU=Math.PI*2;
 const iron=0x455158,edge=0x95a3a6,steel=0x697880,brass=0xb4823d,gold=0xe6b762,
  shadow=0x252229,leather=0x512d20,oxblood=0x73151e;
 // Parametric surface builder. Each row is a closed loop; the first vertex is
 // on the front of the figure. Normals are shared at the join but not on seams.
 function forge(T,draw){
  const pos=[],col=[],idx=[],tint=new T.Color();
  function add(x,y,z,c,f=1){
   pos.push(x,y,z);tint.setHex(c);col.push(tint.r*f,tint.g*f,tint.b*f);
  }
  function surface(n,rows,point){
   const start=pos.length/3;
   for(let j=0;j<rows;j++)for(let i=0;i<n;i++){
    point(i*TAU/n,j,i);
    if(j){
     const a=start+n*(j-1)+i,b=start+n*(j-1)+(i+1)%n;
     idx.push(a,b,a+n,a+n,b,b+n);
    }
   }
  }
  // [elevation, half width, half depth, depth bias, lateral bias, colour]
  function plate(c,rows,n=16,flutes=0,bend=0){
   surface(n,rows.length,(theta,j)=>{
    const [y,w,d,z=0,x=0,k=c]=rows[j],front=Math.cos(theta),r=1+flutes*Math.sin(10*theta);
    add(x+w*r*Math.sin(theta),y+bend*front*front*front,z+d*front*r,k,1+.015*Math.cos(11*theta));
   });
  }
  function bead(c,x,y,z,w,h=w,d=w,n=7){
   surface(n,6,(a,j)=>{
    const t=j*Math.PI/5-Math.PI/2;
    add(x+w*Math.sin(a)*Math.cos(t),y+h*Math.sin(t),z+d*Math.cos(a)*Math.cos(t),c);
   });
  }
  function wire(c,pts,n=7){
   const axis=new T.Vector3(),u=new T.Vector3(),v=new T.Vector3(),ref=new T.Vector3(1,0,0);
   surface(n,pts.length,(a,j,i)=>{
    const [x,y,z,r,colour=c]=pts[j];
    if(!i){
     const p=pts[Math.max(0,j-1)],q=pts[Math.min(j+1,pts.length-1)];
     axis.set(q[0]-p[0],q[1]-p[1],q[2]-p[2]).normalize();
     if(!j&&Math.abs(axis.x)>.84)ref.set(0,0,1);
     v.crossVectors(ref,axis).normalize();u.crossVectors(axis,v);ref.copy(u);
    }
    const s=Math.sin(a)*r,b=Math.cos(a)*r;
    add(x+s*u.x+b*v.x,y+s*u.y+b*v.y,z+s*u.z+b*v.z,colour);
   });
  }
  draw({plate,bead,wire,surface,add});
  const g=new T.BufferGeometry();
  g.setAttribute('position',new T.Float32BufferAttribute(pos,3));
  g.setAttribute('color',new T.Float32BufferAttribute(col,3));
  g.setIndex(idx);g.computeVertexNormals();return g;
 }
 function helmet({plate,bead,wire}){
  // Raised fluted crown, brass brow, crest and the little goat head.
  plate(steel,[[.064,.108,.125,0,0,iron],[.087,.119,.14],[.12,.112,.128],
   [.16,.094,.108],[.195,.058,.067],[.208,.006,.02]],32,.014);
  // Back curtain of the helm. The open front leaves the expression visible.
  plate(iron,[[-.197,.088,.051,-.069],[-.182,.112,.066,-.062,0,edge],
    [-.083,.116,.067,-.062],[.074,.108,.073,-.055]],24,.038);
  for(const [y,w,d] of [[.064,.117,.141],[.108,.118,.136],[.178,.08,.09]]){
   plate(brass,[[y-.004,w-.005,d-.005],[y,w,d,0,0,gold],[y+.008,w,d],[y+.012,w-.007,d-.006]],24);
  }
  for(let i=0;i<18;i++){
   const a=TAU*(i+.5)/18;
   bead(gold,.116*Math.sin(a),.089,.139*Math.cos(a),.006);
  }
  for(const s of [-1,1]){
   wire(brass,[[s*.108,.07,.017,.024],[s*.111,-.015,.009,.031],[s*.116,-.097,.005,.033,iron],
     [s*.13,-.159,-.008,.038],[s*.145,-.169,-.018,.005]],9);
   // Hinged cheek guards end clear of the beard.
   plate(iron,[[-.143,.016,.063,-.021,s*.115],[-.12,.024,.088,-.018,s*.112],
    [-.026,.018,.093,-.012,s*.103],[.084,.019,.087,0,s*.097]],12);
   wire(gold,[[s*.112,-.14,.042,.003],[s*.104,-.041,.079,.005],[s*.097,.077,.091,.005]]);
   for(let i=0;i<4;i++)bead(brass,s*.123,-.115+i*.041,.031,.007);
   wire(brass,[[s*.091,.113,.087,.004],[s*.084,.144,.069,.006],[s*.047,.188,.055,.006],[0,.209,.04,.004]]);
  }
  plate(brass,[[.187,.063,.078],[.203,.053,.062],[.211,.045,.054,0,0,gold],[.217,.028,.039]],20);
  wire(brass,[[0,.203,-.013,.026],[0,.245,.01,.039],[0,.266,.053,.04,gold],
    [0,.246,.096,.025],[0,.227,.122,.016],[0,.227,.132,.007]],10);
  for(const s of [-1,1]){
   bead(shadow,s*.029,.261,.078,.006);
   wire(gold,[[s*.014,.272,.032,.012],[s*.045,.307,.009,.013],[s*.066,.326,-.023,.01],
    [s*.079,.342,-.068,.007],[s*.085,.353,-.122,.001]],9);
   wire(brass,[[s*.019,.251,.04,.011],[s*.047,.26,.022,.012],[s*.066,.272,.012,.001]]);
  }
  wire(gold,[[0,.212,.109,.002],[0,.227,.104,.007],[0,.242,.094,.01]]);
  bead(gold,0,.082,.137,.018,.024,.006);
  bead(0x95182a,0,.083,.144,.01,.014,.005);
 }
 // Red horsehair plume for the parade helm (wardrobe helm 2): strands arc
 // up from the crown and fall back over the neck.
 function plumage({wire,bead}){
  const red=0xb3121f,dark=0x6e0a14;
  for(const [x,k] of [[0,1],[-.018,.9],[.018,.9],[-.034,.75],[.034,.75]]){
   wire(red,[[x*.4,.262,.03,.014*k],[x*.7,.33,0,.03*k],[x,.372,-.06,.04*k],[x*1.1,.36,-.14,.038*k,red],
    [x*1.2,.31,-.22,.028*k,dark],[x*1.2,.24,-.27,.016*k,dark],[x*1.2,.17,-.29,.004,dark]],9);
  }
  bead(0xb4823d,0,.262,.03,.024,.012,.024,10);
 }
 function beard({plate,wire}){
  const shades=[0x393330,0x786a5d,0x584d43,0x695a51,0x473e38];
  plate(0x403839,[[-.16,.009,.01,.093],[-.133,.044,.036,.087],[-.088,.072,.054,.072],[-.064,.071,.047,.067]],16);
  for(const s of [-1,1]){
   wire(0x4c413a,[[s*.079,.045,.033,.011],[s*.079,-.027,.049,.024],[s*.056,-.069,.069,.032],[s*.02,-.103,.084,.022]]);
   for(let i=0;i<25;i++){
    const a=i/24,h=Math.sin(a*Math.PI*.5),z=Math.cos(a*Math.PI*.5),c=shades[(i*3+i%2)%shades.length];
    const y=-.065+.058*h*h+.004*Math.cos(i*5);
    wire(c,[[s*.079*h,y+.005,.059+.063*z,.004],[s*.078*h,y-.024,.055+.078*z,.008],
     [s*.061*h,-.117+.032*h,.066+.065*z,.007],[s*(.041*h+.004*Math.sin(i)),-.169+.036*h+.018*Math.sin(i*1.71),.097+.029*z,.0005]],6);
   }
   for(let i=0;i<8;i++){
    const y=-.020-.0028*i;
    wire(shades[(i+2)%5],[[s*.002,y,.128,.004],[s*.03,y-.005,.127,.006],[s*.046,y-.017,.116,.007],
     [s*(.062+.002*i),y-.046,.102,.0035],[s*.063,y-.065,.094,.0005]]);
   }
   wire(0x463c36,[[s*.007,.048,.118,.004],[s*.022,.054,.116,.009],[s*.05,.059,.105,.009],[s*.063,.054,.088,.001]]);
  }
 }
 function cuirass({plate,wire,bead}){
  plate(steel,[[.078,.19,.14,.054],[.176,.192,.162,.055],[.267,.228,.186,.054],
   [.34,.229,.189,.054],[.42,.206,.149,.046],[.462,.197,.119,.036],[.48,.10,.10,.044]],24,.006,-.028);
  plate(brass,[[.439,.15,.13,.048],[.466,.145,.115,.045],[.485,.11,.105,.043],
   [.503,.096,.092,.041,0,gold],[.512,.087,.089,.04,0,iron]],24,0,-.021);
  for(let j=0;j<4;j++){
   const y=.011+j*.052,w=.205-j*.004,d=.159+j*.003;
   plate(j%2?steel:iron,[[y-.018,w-.014,d-.01,.055],[y-.014,w,d,.055,0,brass],
    [y-.007,w+.002,d+.003,.055,0,edge],[y,w,d,.055],[y+.053,w-.007,d-.006,.055,0,iron]],24,.005,-.032);
   for(const s of [-1,1])bead(gold,s*(w-.018),y+.016,.13,.006);
  }
  for(const s of [-1,1]){
   for(let j=0;j<3;j++){
    const r=.155-.018*j;
    wire(j===0?gold:brass,[[s*r,.407,.153,.003],[s*(r-.04),.334,.216,.004],
      [s*(r-.097),.28,.236,.004],[0,.252-j*.012,.243,.002]]);
   }
   bead(iron,s*.156,.427,.15,.045,.044,.026,12);
   bead(gold,s*.156,.427,.164,.037,.037,.02,12);
   bead(0x80201f,s*.156,.427,.178,.018,.018,.011,9);
  }
  wire(gold,[[0,.114,.213,.002],[0,.206,.232,.007],[0,.303,.244,.01],[0,.4,.192,.006],[0,.433,.159,.003]]);
  // Cross strap, brass buckle and inset garnet.
  const path=[[.178,.463,.106],[.14,.407,.175],[.076,.341,.23],[0,.26,.25],[-.092,.159,.214],[-.168,.067,.166],[-.197,.01,.111]];
  wire(leather,path.map(([x,y,z])=>[x,y,z,.021]),10);
  wire(brass,path.map(([x,y,z])=>[x-.014,y+.008,z+.015,.002]));
  wire(brass,path.map(([x,y,z])=>[x+.012,y-.01,z+.015,.002]));
  bead(gold,.037,.298,.26,.035,.038,.019,12);
  bead(oxblood,.037,.298,.276,.021,.022,.011,10);
 }
 function belt({plate,bead,wire}){
  plate(leather,[[-.115,.236,.195,.054],[-.064,.217,.19,.058],[-.018,.217,.192,.062],
    [.006,.213,.183,.067,0,brass],[.017,.222,.193,.068],[.078,.217,.184,.073],[.091,.204,.186,.07,0,gold]],28,.012);
  for(let i=0;i<20;i++){
   const a=i*TAU/20;
   bead(brass,.216*Math.sin(a),.049,.07+.192*Math.cos(a),.008);
  }
  bead(gold,0,.034,.263,.052,.047,.013,12);
  bead(iron,0,.034,.271,.039,.037,.011,12);
  for(const s of [-1,1])wire(gold,[[0,.006,.283,.003],[s*.023,.04,.283,.005],[s*.014,.044,.283,.004],[0,.032,.283,.005]]);
 }
 function tasset({plate,bead},s){
  for(let i=0;i<4;i++){
   const h=-.255+i*.058;
   plate(iron,[[h,.127,.144,.012,0,shadow],[h+.008,.129,.15,.011,0,brass],
    [h+.015,.128,.148,.012,0,steel],[h+.062,.113,.139,.007,0,iron]],18,.018,.019);
   for(const k of [-1,1])bead(brass,k*.082,h+.038,.132,.007);
  }
  plate(oxblood,[[-.341,.123,.141,.02,0,brass],[-.328,.121,.137,.02],
   [-.247,.111,.133,.013],[-.165,.098,.112,.012,0,shadow]],32,.076,.019);
 }
 function sleeve({plate,bead,wire},s){
  for(let j=0;j<4;j++){
   const w=.103+.008*j,bot=-.168+.049*j;
   plate(steel,[[bot,w*.9,w*.81,0,s*.01,iron],[bot+.009,w,w*.9,0,s*.01,brass],
    [bot+.015,w,w*.91,0,s*.01,edge],[bot+.052,w*.96,w*.88,0,s*.01,steel],
    [bot+.068,w*.87,w*.81,0,s*.01,iron]],16);
   bead(gold,s*(w+.006),bot+.034,.027,.009);
  }
  plate(iron,[[.016,.138,.119],[.055,.128,.108,0,0,brass],[.087,.092,.084,0,0,steel],
    [.107,.042,.044],[.108,.008,.01,0,0,gold]],16);
  plate(shadow,[[-.292,.063,.071,-.004,.026*s],[-.26,.072,.088,0,.026*s],
   [-.221,.082,.084,0,.016*s],[-.139,.083,.086,0,.012*s]],16,.012);
  for(let j=0;j<12;j++){
   const a=j*TAU/12,x=Math.sin(a),z=Math.cos(a);
   wire(j%2?iron:brass,[[.078*x,-.128,.074*z,.004],[.099*x,-.186,.097*z,.008],
     [.104*x+s*.023,-.235,.097*z,.008,leather],[.109*x+s*.023,-.251,.095*z,.004]],5);
  }
 }
 function brace({plate,bead},s){
  plate(steel,[[-.296,.049,.043,.012,.02*s,brass],[-.272,.052,.059,.011,.016*s],
   [-.166,.059,.064,0,.009*s],[-.081,.072,.077,.003,0],[-.018,.069,.069,.003,0,iron],
   [.002,.064,.073,.003,0,brass],[.024,.059,.062,.002,0,iron]],16,.047);
  for(let i=0;i<3;i++){
   const y=-.279+.098*i,w=.055+i*.01;
   plate(brass,[[y-.01,w,w,.009,.01*s,iron],[y-.004,w+.003,w+.002,.009,.01*s,brass],
    [y+.007,w+.003,w+.003,.009,.01*s,gold],[y+.011,w-.003,w-.003,.009,.01*s]],16);
   bead(gold,s*(w+.012),y,0,.007);
  }
 }
 function greave({plate,bead,wire},s){
  plate(leather,[[-.471,.071,.073,-.023],[-.395,.071,.084,-.014],[-.33,.069,.085,-.016],
   [-.178,.085,.104,-.018],[-.091,.079,.095,-.024],[-.035,.089,.092,-.005,0,brass]],16);
  plate(brass,[[-.407,.071,.081,-.019,0,iron],[-.398,.076,.085,-.019],
    [-.392,.075,.088,-.019],[-.385,.072,.082,-.019,0,iron]],16);
  plate(steel,[[-.374,.074,.089,-.014,0,brass],[-.355,.075,.088,-.013],[-.18,.098,.116,-.019],
    [-.109,.091,.109,-.015],[-.057,.092,.103,-.012,0,brass],[-.023,.085,.097,-.006,0,iron]],16,.028);
  wire(gold,[[0,-.373,.071,.002],[0,-.197,.099,.009],[0,-.064,.095,.006]]);
  bead(iron,0,-.004,.058,.086,.092,.057,12);
  bead(brass,0,.001,.084,.067,.067,.034,12);
  bead(steel,0,.001,.102,.056,.055,.021,12);
  for(const s of [-1,1])bead(gold,s*.063,-.174,.074,.006);
 }
 function sabaton({plate,wire}){
  plate(iron,[[-.075,.061,.151,.067],[-.06,.067,.16,.069,0,brass],
    [-.053,.066,.158,.069],[-.024,.065,.146,.069],[.007,.064,.125,.043],[.04,.061,.09,.014]],16,0,-.013);
  for(let j=0;j<3;j++){
   const h=.045-j*.02,z=.046+j*.054;
   wire(j===2?brass:edge,[[-.06,h-.06,z,.005],[-.047,h-.027,z,.004],
    [0,h,z,.003],[.047,h-.027,z,.004],[.06,h-.06,z,.005]],6);
  }
 }
 function falchion({plate,wire,bead}){
  // Local Y follows the blade. Offset grooves break up long specular bands.
  plate(leather,[[-.191,.018,.017],[-.152,.021,.022],[.155,.017,.021],[.182,.022,.023]],12);
  for(let i=0;i<16;i++){
   const y=-.158+i*.019;
   plate(i%4===0?brass:shadow,[[y,.021,.022],[y+.005,.022,.023]],10);
  }
  bead(gold,0,-.196,0,.034,.045,.032,10);
  bead(oxblood,0,-.196,.024,.021,.024,.01);
  for(const s of [-1,1]){
   wire(gold,[[0,.165,0,.025],[s*.105,.177,0,.016],[s*.152,.208,0,.01],[s*.169,.206,0,.012]]);
   bead(brass,s*.165,.208,0,.019);
   wire(steel,[[s*.113,.181,0,.006],[s*.055,.191,0,.009],[s*.02,.245,0,.005]]);
  }
  plate(gold,[[.12,.022,.023],[.157,.056,.036],[.181,.065,.037],[.22,.029,.021],[.236,.015,.013]],10);
  for(const s of [-1,1])bead(oxblood,0,.172,s*.033,.027,.028,.009);
 }
 function blade({surface,add}){
  const sections=[[.19,.031],[.265,.046],[.306,.041],[.908,.034],[1.264,.029],[1.36,.009],[1.4,.001]];
  const widths=[0,.29,.45,.59,.63,.95,1],depth=[.008,.007,.012,.013,.012,.003,.0001];
  const shades=[0xc0ccd0,0x808d91,0xe6ecf1,0xcedbeb,0x9ca6b2,0xf5f1e4,0xffffff];
  surface(24,sections.length,(a,j,i)=>{
   const [y,w]=sections[j],k=Math.abs((i+6)%12-6),s=i>12?-1:1;
   add(s*widths[k]*w,y,Math.sign(Math.cos(a))*depth[k]*Math.min(1,w/.022),shades[k]);
  });
 }
 // Lacquered scabbard on the left hip for the iaido. Local Y runs from the
 // open mouth to the chape and fits the blade above the cross guard.
 function scabbard({plate}){
  plate(brass,[[0,.052,.031,0,0,gold],[.014,.055,.033],[.044,.054,.032],[.05,.05,.029,0,0,shadow]],14);
  plate(leather,[[.05,.05,.029,0,0,shadow],[.30,.048,.027],[.62,.045,.025,0,0,oxblood],
   [.95,.040,.022],[1.10,.036,.02,0,0,shadow]],14);
  for(const [y,w] of [[.33,.049],[.70,.044]]){
   plate(brass,[[y-.012,w,.027],[y-.004,w+.004,.031,0,0,gold],[y+.004,w+.004,.031],[y+.012,w,.027]],14);
  }
  plate(brass,[[1.10,.036,.02],[1.12,.039,.022,0,0,gold],[1.165,.032,.019],[1.18,.012,.01,0,0,gold],[1.186,.001,.001]],14);
 }
 // Each cape is independent. A spring carries the lag of running and turning
 // down successive rows; normals and the embroidered borders follow its folds.
 /* Centuries of use on hand-made pieces: patina in the hollows, bright rubs
  * and fine scratches on metal; weave, nap and faded dye on wool. Everything
  * comes from the resting position, so it stays put while the piece moves. */
 const AGED=`
  float hx(vec3 p){p=fract(p*.3183099+vec3(.71,.113,.419));p*=17.;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}
  float vn(vec3 x){vec3 i=floor(x),f=fract(x);f=f*f*(3.-2.*f);
   return mix(mix(mix(hx(i),hx(i+vec3(1,0,0)),f.x),mix(hx(i+vec3(0,1,0)),hx(i+vec3(1,1,0)),f.x),f.y),
    mix(mix(hx(i+vec3(0,0,1)),hx(i+vec3(1,0,1)),f.x),mix(hx(i+vec3(0,1,1)),hx(i+vec3(1,1,1)),f.x),f.y),f.z);}`;
 function aged(m,wool){
  const first=wool?m.onBeforeCompile:null;
  m.onBeforeCompile=shader=>{
   first?.call(m,shader);
   shader.vertexShader=shader.vertexShader.replace('#include <common>','#include <common>\nvarying vec3 vWorn;').replace('#include <begin_vertex>',
    '#include <begin_vertex>\nvWorn='+(wool?'vec3(uv*vec2(.9,1.2),0.)':'position')+';');
   shader.fragmentShader=shader.fragmentShader.replace('#include <common>','#include <common>\nvarying vec3 vWorn;'+AGED)
   .replace('#include <color_fragment>',`#include <color_fragment>
    float broad=${wool?'vn(vWorn*9.)':'vn(vWorn*21.)*.55+vn(vWorn*57.+3.)*.45'},fine=vn(vWorn*${wool?'46.':'150.'}),near=1.-smoothstep(.0012,.006,fwidth(vWorn.x)+fwidth(vWorn.y));
    ${wool?`float weave=sin(vWorn.x*1500.)*sin(vWorn.y*1500.),wear=mix(0.,weave*.5+fine*.6-.3,near);
    float light=dot(diffuseColor.rgb,vec3(.3,.59,.11));
    diffuseColor.rgb=mix(diffuseColor.rgb,vec3(light),.14)*(.44+.34*broad+.12*wear);`
    :`float scratch=smoothstep(.86,1.,vn(vec3(vWorn.x*40.+vWorn.y*700.,vWorn.y*60.-vWorn.z*20.,vWorn.z*520.)))*near;
    float wear=broad*.6+fine*.4,light=dot(diffuseColor.rgb,vec3(.3,.59,.11));
    vec3 patina=mix(diffuseColor.rgb*.34,vec3(.026,.02,.014),.38);
    diffuseColor.rgb=mix(patina,mix(diffuseColor.rgb,vec3(light),.34)*vec3(.80,.76,.70),smoothstep(.24,.66,wear));
    diffuseColor.rgb+=light*scratch*.35;`}`)
   .replace('#include <roughnessmap_fragment>',`#include <roughnessmap_fragment>
    roughnessFactor=${wool?'.9+.08*fine':'clamp(.66-.42*smoothstep(.3,.7,wear)-.1*scratch,.2,.8)'};`)
   .replace('#include <normal_fragment_maps>',`#include <normal_fragment_maps>
    {float bump=${wool?'(broad*1.2+wear*.8)*.0011':'(broad*.9+fine*.55)*.0016'};vec3 px=dFdx(-vViewPosition),py=dFdy(-vViewPosition),r1=cross(py,normal),r2=cross(normal,px);
     float det=dot(px,r1)*faceDirection;normal=normalize(abs(det)*normal-sign(det)*(dFdx(bump)*r1+dFdy(bump)*r2));}`);
  };
  m.customProgramCacheKey=()=>'aged:'+wool;return m;
 }
 function cloak(T,spine,mat,colour=null){
  const nx=25,ny=19,n=nx*ny,idx=[],g=new T.BufferGeometry();
  const pos=new T.BufferAttribute(new Float32Array(3*n),3),cs=new T.BufferAttribute(new Float32Array(3*n),3);
  const ts=new T.BufferAttribute(new Float32Array(2*n),2),tint=new T.Color();
  for(let j=0;j<ny;j++)for(let i=0;i<nx;i++){
   const k=i+j*nx,x=i/(nx-1),y=j/(ny-1),edge=Math.min(i,nx-1-i);
   if(i&&j)idx.push(k-nx-1,k-nx,k-1,k-1,k-nx,k);
   const band=edge===0||j===ny-1,trim=edge===1||j===ny-2;
   if(colour===null)tint.setHex(band?0xb17232:trim?0x74131d:0xb31627);
   else if(band)tint.setHex(0xb17232);
   else{tint.set(colour);if(trim)tint.multiplyScalar(.55)}
   tint.multiplyScalar(.77+.115*Math.sin(9*Math.PI*x)+.07*Math.sin(13*Math.PI*x+.3)-.22*y);
   cs.setXYZ(k,tint.r,tint.g,tint.b);
   ts.setXY(k,x,1-y);
  }
  g.setIndex(idx);g.setAttribute('position',pos);g.setAttribute('color',cs);g.setAttribute('uv',ts);
  pos.setUsage(T.DynamicDrawUsage);
  const fabric=mat('skanderbeg-cape',()=>{
   const emblem=new T.TextureLoader().load('ui-media/albanian_eagle.webp');
   return aged(new T.MeshStandardMaterial({vertexColors:true,roughness:.92,side:T.DoubleSide,
    onBeforeCompile(shader){
     shader.uniforms.emblem={value:emblem};
     shader.fragmentShader='uniform sampler2D emblem;\n'+shader.fragmentShader.replace('#include <color_fragment>',
      '#include <color_fragment>\nvec2 pE=(vUv-vec2(.5,.625))*vec2(1.58,2.38)+.5;\n'+
      'float stamp=texture2D(emblem,pE).a*step(0.,min(pE.x,pE.y))*step(max(pE.x,pE.y),1.);\n'+
      'diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.014,.007,.012),stamp*.95);');
    },defines:{USE_UV:1}}),true);
  });
  const mesh=new T.Mesh(g,fabric);mesh.name='Mantello dei Castriota';mesh.frustumCulled=false;mesh.castShadow=true;spine.add(mesh);
  let billow=0,velocity=0,sway=0,spin=0;
  function update(dt,time,run,twist,fold,impulse){
   const h=Math.min(.036,dt);
   velocity+=((run*.5+fold*.36+.29*impulse-billow)*68-12*velocity)*h;billow+=velocity*h;
   spin+=((twist*.53-sway)*91-13*spin)*h;sway+=spin*h;
   for(let j=0;j<ny;j++){
    const u=j/(ny-1),w=.197+.183*Math.sqrt(u),t=time*4.2-u*4;
    for(let i=0;i<nx;i++){
     const x=2*i/(nx-1)-1;
     const crease=(.021+.025*u)*Math.sin(4.5*Math.PI*x+.32*Math.sin(t))+.016*Math.cos(x*7);
     const z=-.145-.151*Math.sqrt(u)-(.09+billow)*u*u+.085*x*x+crease+u*(.02+.03*run)*Math.sin(t+3*x);
     pos.setXYZ(i+j*nx,w*x+u*u*(sway+.05*Math.sin(t)),.445-(1.14-.11*billow-.64*fold)*u+.08*x*x*u+.022*crease, z);
    }
   }
   pos.needsUpdate=true;g.computeVertexNormals();
  }
  return {update,dispose:()=>g.dispose()};
 }
 function fire(T,handle,geo,span=1.17){
  const count=21,g=geo('skanderbeg-flame',()=>{
   const p=[],idx=[];
   for(let i=0;i<count;i++){
    const a=4*i;
    p.push(-1,0,i,1,0,i,-1,1,i,1,1,i);
    idx.push(a,a+1,a+2,a+2,a+1,a+3);
   }
   const b=new T.BufferGeometry();
   b.setAttribute('position',new T.Float32BufferAttribute(p,3));b.setIndex(idx);return b;
  });
  const shader=new T.ShaderMaterial({transparent:true,blending:T.AdditiveBlending,depthWrite:false,side:T.DoubleSide,
   uniforms:{clock:{value:0},span:{value:span}},vertexShader:`
    varying vec2 uvFire;
    varying float phase;
    uniform float clock;
    uniform float span;
    void main(){
     float a=position.z/20.;
     phase=position.z*2.39+clock*17.;
     vec4 origin=modelMatrix*vec4(0.,min(.216,.2*span)+a*span,0.,1.);
     vec4 view=viewMatrix*origin;
     float f=position.y,h=.26+.10*sin(phase)+.055*cos(phase*1.52);
     view.xy+=vec2(.078*position.x*(1.-.78*f)+.043*f*sin(phase*1.31),-.052+f*h);
     gl_Position=projectionMatrix*view;
     uvFire=position.xy;
    }`,fragmentShader:`
    varying vec2 uvFire;
    varying float phase;
    void main(){
     float f=uvFire.y;
     float d=abs(uvFire.x+.19*f*sin(13.*f-phase));
     float w=(1.-smoothstep(.05,1.,d))*(1.-smoothstep(.1,1.,f))*smoothstep(0.,.19,f);
     vec3 tone=mix(vec3(1.,.043,.002),vec3(1.0,.62,.055),w*w);
     gl_FragColor=vec4(tone,w*.95);
    }`});
  const plume=new T.Mesh(g,shader);plume.frustumCulled=false;plume.name='Vampa';plume.renderOrder=5;handle.add(plume);
  return {plume,dispose:()=>shader.dispose()};
 }
 // A short exposure of the cutting edge. Sample the shared pose, rather
 // than retaining a frame history, for the same arc at 30/60 Hz and over
 // the network. The ribbon lives in actor space and stops at recovery.
 function bladeTrail(T,model,length=1.40,tint=0xc6e8ff){
  const slices=12,radii=[.47,.96,1.31,1.36,1.40].map(r=>r*length/1.40),alphas=[0,.075,.19,.61,0],rows=radii.length;
  const g=new T.BufferGeometry(),idx=[],q={};
  const pos=new T.BufferAttribute(new Float32Array(3*(slices+1)*rows),3);
  const rgba=new T.BufferAttribute(new Float32Array(4*(slices+1)*rows),4);
  for(let i=0;i<=slices;i++)for(let j=0;j<rows;j++){
   const k=i*rows+j;
   if(i&&j)idx.push(k-1-rows,k-rows,k-1,k-1,k-rows,k);
   const v=j===3?1:.86;
   rgba.setXYZW(k,v,v,1,alphas[j]*(1-i/slices)**2);
  }
  g.setIndex(idx);g.setAttribute('position',pos.setUsage(T.DynamicDrawUsage));g.setAttribute('color',rgba);
  const material=new T.MeshBasicMaterial({transparent:true,side:T.DoubleSide,depthWrite:false,
   blending:T.AdditiveBlending,vertexColors:true,forceSinglePass:true,toneMapped:false});
  const ribbon=new T.Mesh(g,material);
  ribbon.name='Scia della lama';ribbon.frustumCulled=false;ribbon.renderOrder=4;ribbon.visible=false;model.add(ribbon);
  // tone: 0 plain steel, 1 charged stroke, 2 Twin Power, 3 eagle fury.
  // sampler: pose function (the second blade passes UTSwordMoves.offhand);
  // shift delays the window (alternate strokes); always: fury, any phase.
  function update(index,proc,facing,burning,tone=0,sampler=host.UTSword.pose,shift=0,always=false,rise=0){
   const move=index>=4?host.UTSwordMoves?.moves[index]:null;
   let a=(move?move.trail[0]:.30)+shift,b=Math.min(1,(move?move.trail[1]:.72)+shift);
   const own=!move&&sampler!==host.UTSword.pose&&index<4?host.UTSwordMoves.twinWindow(index,sampler!==host.UTSwordMoves.twinMain):null;
   if(own){a=own[0];b=own[1]}
   if(always&&proc>=0&&proc<1){a=Math.min(a,-1e-6);b=Math.max(b,1)}
   ribbon.visible=proc>a&&proc<b;
   if(!ribbon.visible)return;
   ribbon.rotation.y=facing;ribbon.position.set(0,rise,0);
   material.color.setHex(burning?0xff932d:tone===3?0xff5a1e:tone===2?0xffb347:tone===1?0xfff1cf:tint);
   const smooth=T.MathUtils.smoothstep,w=b-a;
   material.opacity=always?.85:move?smooth(proc,a,a+.3*w)*(1-smooth(proc,a+.62*w,b)):
    smooth(proc,a,a+.35*w)*(1-smooth(proc,a+.62*w,b));
   const span=Math.min(Math.max(0,proc-a),move?move.span:index===3?.083:.096);
   for(let i=0;i<=slices;i++){
    sampler(index,proc-span*i/slices,q);
    for(let j=0;j<rows;j++){
     const r=radii[j];
     pos.setXYZ(i*rows+j,q.x+q.dx*r,q.y+q.dy*r,q.z+q.dz*r);
    }
   }
   pos.needsUpdate=true;
  }
  return {update,ribbon,dispose(){g.dispose();material.dispose()}};
 }
 // Armour finishes (wardrobe): multiplicative tint over the baked palette.
 const FINISHES=[null,{color:[.42,.47,.6],metalness:.86,roughness:.27},{color:[2.9,3,3.1],metalness:.62,roughness:.2},
  {color:[3.2,2.15,.55],metalness:.72,roughness:.24}];
 // Fallbacks match UTSwordMoves.sheath/stance when sword-moves.js is absent.
 const SHEATH={x:.21,y:.02,z:.17,dx:.299,dy:-.3986,dz:-.867,mouth:.24,length:1.18};
 const STANCE={drop:.075,deep:.05,back:.05,yaw:.18,step:-.19};
 /* create(options): style (0 Skanderbeg, 1 Samurai: samurai.js supplies
  * armour, katana and the body terms of moves 12-21, the second blade comes
  * at tier 1), tier (0..3, the second blade from 2) and look
  * {armorFinish 0..3, cloakColor '#rrggbb'|null, helm 0..2} from the
  * wardrobe. Defaults reproduce the 1.9 rig exactly. */
 function create({T,model,bones,geo,mat,arms,solve,tier=0,look=null,style=0}){
  const sam=style===1?host.UTSamurai:null;
  const V=()=>new T.Vector3(),Q=()=>new T.Quaternion(),Y=V().set(0,1,0);
  const finish=Math.max(0,Math.min(3,Math.round(Number(look?.armorFinish)||0))),helmStyle=Math.max(0,Math.min(2,Math.round(Number(look?.helm)||0)));
  // Short blades from the wardrobe (knives.js): 1 one hunting knife, 2 a pair,
  // 3 a pair of sai. The free hand of the single knife keeps its guard.
  const arm=host.UTKnives&&host.UTKnifeMoves?Math.max(0,Math.min(3,Math.round(Number(look?.arm)||0))):0,short=arm?host.UTKnives.of(arm):null;
  const dual=arm>0||(Number(tier)|0)>=(sam?1:2),second=dual&&arm!==1,trained=!!sam||arm>0;
  let metal=finish?mat('skanderbeg-metal:'+finish,()=>{
   const f=FINISHES[finish];
   return new T.MeshStandardMaterial({vertexColors:true,color:new T.Color().setRGB(...f.color),metalness:f.metalness,roughness:f.roughness,side:T.DoubleSide});
  }):mat('skanderbeg-metal',()=>new T.MeshStandardMaterial({vertexColors:true,metalness:.63,roughness:.39,side:T.DoubleSide}));
  if(look?.photographed&&!sam)metal=mat('skanderbeg-worn:'+finish,()=>aged(metal.clone(),false));
  const hair=mat('skanderbeg-hair',()=>new T.MeshStandardMaterial({vertexColors:true,roughness:.92,side:T.DoubleSide}));
  function mount(parent,key,draw,material=metal){
   const m=new T.Mesh(geo('skanderbeg-'+key,()=>forge(T,draw)),material);
   m.name=key;m.castShadow=true;m.receiveShadow=true;parent.add(m);return m;
  }
  if(sam)sam.dress({T,model,bones,geo,mat,look});
  else if(look?.photographed)wearHelm();
  else wearPlate();
  function wearHelm(){
   if(helmStyle!==1)mount(bones.head,'Elmo di Skanderbeg',helmet).scale.set(1.05,1.02,1.06);
   if(helmStyle===2)mount(bones.head,'Pennacchio',plumage,hair);
  }
  function wearPlate(){
  if(helmStyle!==1)mount(bones.head,'Elmo di Skanderbeg',helmet);
  if(helmStyle===2)mount(bones.head,'Pennacchio',plumage,hair);
  mount(bones.head,'Barba',beard,hair);
  mount(bones.spine,'Corazza',cuirass);
  mount(bones.hips,'Cinturone',belt);
  for(const side of ['L','R']){
   const s=side==='L'?1:-1;
   mount(bones['thigh'+side],'Falde '+side,b=>tasset(b,s));
   mount(bones['arm'+side],'Spallaccio '+side,b=>sleeve(b,s));
   mount(bones['fore'+side],'Bracciale '+side,b=>brace(b,s));
   mount(bones['foot'+side],'Sabatone',sabaton);
   mount(bones['shin'+side],'Schiniere '+side,b=>greave(b,s));
  }
  }
  const moves=host.UTSwordMoves,sheathed=moves?.sheath||SHEATH,stance=moves?.stance||STANCE;
  // The scabbard rides on the pelvis; a sheathed blade copies its frame.
  const lacquer=sam?mat('samurai-fittings',()=>new T.MeshStandardMaterial({vertexColors:true,metalness:.35,roughness:.34,side:T.DoubleSide})):null;
  const horn=short?mat('knife-grip',()=>new T.MeshStandardMaterial({vertexColors:true,metalness:.18,roughness:.52,side:T.DoubleSide})):null;
  const mountHilt=group=>short?mount(group,'Manico '+arm%3,short.hilt,horn):sam?mount(group,'Tsuka',sam.hilt,lacquer):mount(group,'Elsa',falchion);
  const mountSaya=name=>short?mount(bones.hips,'Guaina '+arm%3,short.sheath,horn):sam?mount(bones.hips,'Saya',sam.saya,lacquer):mount(bones.hips,name,scabbard,hair);
  const saya=mountSaya('Fodero'),sayaAxis=V().set(sheathed.dx,sheathed.dy,sheathed.dz).normalize();
  saya.position.set(sheathed.x,sheathed.y,sheathed.z);saya.quaternion.setFromUnitVectors(Y,sayaAxis);
  // Worn edge up: the curve of the katana rises behind the hip.
  if(sam)saya.quaternion.multiply(Q().setFromAxisAngle(Y,Math.PI/2));
  const cloakMesh=sam?{update(){},dispose(){}}:cloak(T,bones.spine,mat,typeof look?.cloakColor==='string'?look.cloakColor:null);
  const mouth=short?short.mouth:sheathed.mouth;
  const bladeBase=short?short.start:sam?sam.start:.19,bladeTip=short?short.tip:sam?sam.tip:1.4,trailOf=()=>short?bladeTrail(T,model,bladeTip,sam?sam.edgeTint(look):0xdff0ff):sam?bladeTrail(T,model,bladeTip,sam.edgeTint(look)):bladeTrail(T,model),trail=trailOf();
  const sword=new T.Group();sword.name='Spada';sword.userData.weapon='sword';model.add(sword);
  const bright=mat('skanderbeg-burning',()=>new T.MeshStandardMaterial({color:0xffe9aa,emissive:0xff6717,
   emissiveIntensity:2,roughness:.2,metalness:.26,side:T.DoubleSide}));
  const sharp=sam?sam.steel(T,mat,look):mat('skanderbeg-blade',()=>new T.MeshStandardMaterial({vertexColors:true,metalness:.56,roughness:.25,emissive:0x384356,side:T.DoubleSide}));
  const bladeOf=group=>short?mount(group,short.name,short.blade,sharp):sam?mount(group,'Katana',sam.katana,sharp):mount(group,'Lama',blade,sharp);
  const grip=mountHilt(sword),point=bladeOf(sword),f=fire(T,sword,geo,short?bladeTip:1.17);
  // Per-rig: the charge glow and the Twin Power aura must not light the
  // partner's blade, which shares the cached materials.
  const glowing=sharp.clone(),steelGlow=sharp.emissive.clone(),goldGlow=new T.Color(0xffc56b);
  const auraMat=new T.MeshBasicMaterial({color:0xff5a2a,transparent:true,opacity:0,depthWrite:false,
   blending:T.AdditiveBlending,side:T.DoubleSide,toneMapped:false});
  const aura=new T.Mesh(point.geometry,auraMat);
  aura.name='Aura gemella';aura.visible=false;aura.renderOrder=4;aura.frustumCulled=false;sword.add(aura);
  // T2: the second blade in the left hand, from a scabbard on the right hip
  // (mirror of the left one). Same cached geometry and materials.
  let sword2=null,point2=null,aura2=null,f2=null,saya2=null,trail2=null,grip2=null;
  if(dual){
   saya2=mountSaya('Fodero destro');
   saya2.position.set(-sheathed.x,sheathed.y,sheathed.z);
   saya2.quaternion.setFromUnitVectors(Y,V().set(-sheathed.dx,sheathed.dy,sheathed.dz).normalize());
   if(sam)saya2.quaternion.multiply(Q().setFromAxisAngle(Y,Math.PI/2));
   sword2=new T.Group();sword2.name='Spada sinistra';sword2.userData.weapon='sword';model.add(sword2);
   grip2=mountHilt(sword2);point2=bladeOf(sword2);f2=fire(T,sword2,geo,short?bladeTip:1.17);
   aura2=new T.Mesh(point.geometry,auraMat);
   aura2.name='Aura gemella sinistra';aura2.visible=false;aura2.renderOrder=4;aura2.frustumCulled=false;sword2.add(aura2);
   trail2=trailOf();trail2.ribbon.name='Scia della seconda lama';
   if(!second)saya2.visible=grip2.visible=point2.visible=false;
  }
  const offhand=arm?host.UTSwordMoves.knifeOff:(i,t,out)=>host.UTSwordMoves?host.UTSwordMoves[sam?'mirrored':'offhand'](i,t,out):host.UTSword.pose(i,t,out);
  const PAIR=['L','R'],SAM_SIDES=['R','L'];
  const bladePose2={},local2=V(),swordQ2=Q(),lastPos2=V(),lastQ2=Q(),carryPos2=V(),carryQ2=Q(),throwBack=V(),throwOut=V(),reachShift=V();
  let carry2=false;
  const local=V(),target=V(),offset=V(),direction=V(),pole=V(),wrist=Q(),forward=V(),turn=Q(),inv=Q(),swordQ=Q();
  const hold=V(),holdQ=Q(),sayaQ=Q(),hand=V(),handQ=Q(),chestInv=Q(),lastPos=V(),lastQ=Q(),carryPos=V(),carryQ=Q(),still=Q();
  const wristQ=Q().setFromAxisAngle(V().set(1,0,0),-Math.PI/2);
  const bladePose={},chest=bones.spine,hips=bones.hips,gripRadius=Math.hypot(.034,.105);
  const smooth=T.MathUtils.smoothstep;
  let index=0,proc=-1,aim=0,load=0,strike=0,twist=0,hipTurn=0,bank=0,time=0;
  // Iaido stance, sheath/left-hand weights, blade glow and Twin Power aura.
  let bend=0,spin=0,spinRate=0,frameDt=0,stanceW=0,level=0,lastCharge=0,sheathW=0,leftW=0,glow=0,auraW=0,tone=0;
  // 2.0: leap of the flying kick (m), fury state and the kunai throw.
  let jumpY=0,furyOn=false,throwW=0,throwU=0;
  // Continuity: a stroke chained or cancelled mid-flight starts from where
  // the body was, then the offset decays (body terms and sword separately).
  const body=new Float64Array(12),carry=new Float64Array(12),last=new Float64Array(12);
  let lastIndex=0,lastProc=-1,jump=false,carrySword=false,carryAge=9,carrySpan=.2,fade=0,gaze=0;
  const fadeQ=Q();
  // Skanderbeg's two swords have strokes of their own (sword-moves.js).
  const pair=dual&&!trained&&!!host.UTSwordMoves?.twinMain,mainPose=arm?host.UTSwordMoves.knifeMain:pair?host.UTSwordMoves.twinMain:host.UTSword.pose;
  const rig={steps,stepSize:0,lift:0,toeOff:0,jump:0,dual:second,arm,tier:Number(tier)|0,step,pose,getBladeWorld,getBladeWorld2,getTorchWorld,dispose};
  const ease=(value,goal,rate)=>value+(goal-value)*(1-Math.exp(-frameDt*rate));
  function slashBody(plant){
   const enter=smooth(proc,.052,.427),exit=smooth(proc,.724,.99),p=enter-exit;
   const wave=index===3,side=index===0||wave?1:-1;
   // Load over the rear leg, plant, then uncoil from pelvis to shoulders.
   // The torso keeps rotating past contact. All phases track the synced
   // stroke clock so a late co-op snapshot can enter at any point.
   const cross=index===2,wind=smooth(proc,0,.286),returning=smooth(proc,.696,1);
   load=wind-smooth(proc,.286,.48);
   strike=smooth(proc,.266,.562)-smooth(proc,.636,.99);
   const coil=side*(wave?.69:cross?.86:.586);
   hipTurn=coil*.38*(2*smooth(proc,.231,.562)-smooth(proc,0,.231)-smooth(proc,.654,.951));
   twist=coil*.62*(2*smooth(proc,.32,.671)-wind-returning);
   bank=side*(cross?.051:.105)*(load-strike);
   bend=(wave?.237:cross?.115:.178)*strike-.121*load;
   body[6]=p*(wave?.463:cross?.357:.38)*plant;
   body[7]=(wave?.105:.084)*plant*4*p*(1-p);
   body[8]=(wave?.34:cross?.27:.235)*plant*(smooth(proc,.27,.54)-smooth(proc,.646,.912));
   body[9]=plant*((wave?.066:.047)*strike-.042*load);
   body[10]=-((wave?.151:cross?.093:.111)*strike+.033*load);
   body[11]=(wave?.17:cross?.102:.123)*strike-.023*load;
   return (smooth(proc,.302,.52)-smooth(proc,.526,.71))*(wave?1:.72);
  }
  // Twin blades: one beat of the hips per blade, low like a ninja. Hips lead,
  // chest follows, the arms arrive last.
  function twinBody(plant){
   load=0;
   const at=(a,b)=>smooth(proc,a,b);
   let step=0,y=0,z=0,x=0,cape=0;
   strike=at(.04,.24)-at(.74,1);
   if(index===0){
    const first=at(.24,.46)-at(.50,.70),wind=at(0,.20)-at(.24,.42),second=at(.44,.66)-at(.76,1);
    hipTurn=-.17*wind+.20*(at(.21,.42)-at(.46,.64))-.19*(at(.42,.62)-at(.74,1));
    twist=-.26*wind+.30*first-.30*second;bank=.05*first-.05*second;bend=.13*strike;
    step=.40*strike;x=.03*first-.03*second;y=-.15*strike-.03*(first+second);z=.13*strike;cape=.9*(first+second);
   }else if(index===1){
    const low=at(0,.20)-at(.28,.50),up=at(.28,.50)-at(.74,1);
    hipTurn=.07*up;twist=.10*up;bank=0;bend=.30*low-.12*up;
    step=.30*strike;y=-.27*low-.05*up;z=.05*low+.10*up;cape=1.2*up;
   }else if(index===2){
    const open=at(0,.20)-at(.26,.44),shut=at(.27,.48)-at(.70,1);
    hipTurn=-.10*open+.13*shut;twist=-.12*open+.14*shut;bank=-.05*shut;bend=-.06*open+.19*shut;
    step=.42*strike;y=-.10*open-.19*shut;z=-.03*open+.16*shut;cape=.9*shut;
   }else{
    const rise=at(.04,.32)-at(.38,.50),chop=at(.40,.57)-at(.74,1);
    hipTurn=0;twist=0;bank=0;bend=-.17*rise+.36*chop;
    step=.50*(at(.26,.50)-at(.76,1));y=.015*rise-.22*chop;z=-.05*rise+.19*chop;cape=1.4*chop;
   }
   const p=index===3?at(.26,.50)-at(.76,1):strike;
   body[6]=step*plant;body[7]=.09*plant*4*p*(1-p);body[8]=.27*plant*p;body[9]=x*plant;body[10]=y;body[11]=z;
   return cape;
  }
  // Samurai moves 4-7. Terms are differences of smoothsteps on the stroke
  // clock, so every move starts and ends at the neutral guard.
  const s=(a,b)=>smooth(proc,a,b);
  function moveBody(plant){
   load=0;spin=0;
   let step=0,lift=0,toe=0,x=0,y=0,z=0,cape=0;
   if(index===4){
    // Lunge out of the stance, sweep the hips right with the cut, recover.
    strike=s(0,.14)-s(.62,.98);
    hipTurn=-.30*(s(.06,.40)-s(.66,.98));
    twist=.40*(s(0,.07)-s(.07,.24))-.55*(s(.12,.44)-s(.70,.98));
    bank=-.06*(s(.10,.40)-s(.66,.98));
    bend=.20*strike;
    const p=s(0,.18)-s(.66,1);
    step=.56*p*plant;lift=.13*plant*4*p*(1-p);toe=.34*plant*(s(.02,.2)-s(.62,.95));
    x=.05*plant*strike;y=-.17*strike;z=.16*strike;cape=1.2*(s(0,.12)-s(.40,.70));
   }else if(index===5){
    // Run bent forward with the blade trailing, then rise into the cut.
    strike=s(0,.08)-s(.70,1);
    const run=s(0,.09)-s(.42,.55),rise=s(.46,.64)-s(.74,1);
    twist=-.22*run+.42*rise;hipTurn=-.12*run+.22*rise;bank=.05*rise;
    bend=.34*(s(0,.08)-s(.44,.60))+.12*(s(.44,.60)-s(.74,1));
    step=.42*plant*strike;lift=.10*plant*4*strike*(1-strike);toe=.30*plant*strike;
    y=-.15*strike;z=.12*strike;cape=1.3*(s(0,.08)-s(.40,.66));
   }else if(index===6){
    // Braced and upright under the raised blade, rear foot back.
    strike=s(0,.07)-s(.74,1);
    twist=.10*strike;hipTurn=.06*strike;bank=0;bend=-.06*strike;
    step=-.12*plant*strike;lift=.05*plant*4*strike*(1-strike);toe=.12*plant*strike;
    y=-.06*strike;z=-.03*strike;cape=.4*(s(0,.07)-s(.07,.3));
   }else if(index===8){
    // Crouch, leap with the blade overhead, chop down, absorb the landing.
    strike=s(0,.10)-s(.72,1);
    const air=s(.06,.16)-s(.56,.62);
    twist=-.10*(s(0,.12)-s(.30,.40))+.08*(s(.40,.56)-s(.70,1));hipTurn=0;bank=0;
    bend=-.10*air+.30*(s(.40,.62)-s(.74,1))+.10*(s(0,.06)-s(.06,.14));
    step=.20*plant*(s(.50,.64)-s(.74,1));lift=0;toe=.25*plant*(s(0,.08)-s(.08,.2));
    y=-.16*(s(0,.06)-s(.06,.14))-.24*(s(.58,.64)-s(.68,.96));z=.06*strike;cape=1.4*(s(0,.12)-s(.62,.9));
   }else if(index===9){
    // Coil the torso to the right, then whip it left with the throw.
    strike=s(0,.10)-s(.60,1);
    twist=-.35*(s(0,.18)-s(.18,.32))+.45*(s(.22,.34)-s(.50,.92));hipTurn=-.12*(s(0,.18)-s(.18,.32))+.16*(s(.22,.34)-s(.50,.92));
    bank=.04*(s(.22,.34)-s(.5,.9));bend=.06*strike;
    step=-.08*plant*strike;lift=.04*plant*4*strike*(1-strike);toe=.10*plant*strike;
    y=-.06*strike;z=0;cape=.6*(s(.2,.34)-s(.5,.8));
   }else if(index===10){
    // Forward stance; the shoulders alternate with every thrust.
    strike=s(0,.08)-s(.82,1);
    twist=.13*strike*Math.cos(Math.PI*(proc-.12)/.12);hipTurn=.05*strike*Math.cos(Math.PI*(proc-.12)/.12);
    bank=0;bend=.15*strike;
    step=.34*plant*strike;lift=.08*plant*4*strike*(1-strike);toe=.22*plant*strike;
    y=-.13*strike;z=.10*strike;cape=.8*(s(0,.1)-s(.6,.9));
   }else if(index===11){
    // Whirlwind: low, leaning in, the body turns once per cycle.
    strike=.85;spin=host.UTSwordMoves?.spinYaw(index,proc)||0;
    const move=host.UTSwordMoves?.moves[index];spinRate=move?-TAU/move.duration:0;
    twist=-.18;hipTurn=0;bank=-.07;bend=.14;
    step=0;lift=.06*plant;toe=.12*plant;
    y=-.12;z=.03;cape=1;
   }else{
    // Pivot on the right foot through a full turn, left foot tucked.
    strike=s(.08,.22)-s(.70,.98);
    spin=host.UTSwordMoves?.spinYaw(index,proc)||0;
    const d=.012,move=host.UTSwordMoves?.moves[index];
    spinRate=move&&proc>=0?(host.UTSwordMoves.spinYaw(index,proc+d)-host.UTSwordMoves.spinYaw(index,Math.max(0,proc-d)))/(2*d*move.duration):0;
    twist=.45*(s(0,.12)-s(.12,.26))-.28*(s(.14,.28)-s(.70,.95));
    hipTurn=0;bank=-.08*(s(.16,.30)-s(.60,.72));bend=.12*strike;
    const pivot=s(.14,.24)-s(.62,.74);
    step=-.06*pivot*plant;lift=.15*pivot*plant;toe=.18*pivot*plant;
    y=-.12*strike;z=.04*strike;cape=s(.12,.3)-s(.6,.85);
   }
   if(index!==7&&index!==11)spinRate=0;
   body[6]=step;body[7]=lift;body[8]=toe;body[9]=x;body[10]=y;body[11]=z;
   return cape;
  }
  function step(dt,state,elapsed,drive,fall,tuck){
   index=state.slash|0;
   proc=Number.isFinite(state.slashProgress)&&!fall&&!tuck?state.slashProgress:-1;
   time=elapsed;frameDt=dt>0&&dt<1?dt:0;
   aim=Number.isFinite(state.aimYaw)?state.aimYaw-state.yaw:0;
   if(!Number.isFinite(aim))aim=0;
   const plant=1-smooth(drive,.04,.99);
   const special=index>=4&&index<(trained?host.UTSwordMoves?.total:host.UTSwordMoves?.count||8)&&!!host.UTSwordMoves;
   const own=trained&&index>=12&&special;
   let impulse=0;
   if(own){
    gaze=host.UTSamurai.body(index,proc,body);
    load=body[0];strike=body[1];hipTurn=body[2];twist=body[3];bank=body[4];bend=body[5];spinRate=0;
    spin=proc>=0?host.UTSwordMoves.spinYaw(index,proc):0;
   }else impulse=special?moveBody(plant):pair?twinBody(plant):slashBody(plant);
   if(!own)gaze=0;
   if(!special){spin=0;spinRate=0}
   // Iaido charge (state.charge 0..1, negative when idle): low stance, weight
   // on the rear leg, blade sheathed with the left hand on the scabbard.
   const charging=Number.isFinite(state.charge)&&state.charge>=0&&!fall&&!tuck;
   if(charging)level=lastCharge=Math.min(1,state.charge);
   stanceW=ease(stanceW,charging?1:0,charging?12:9);
   if(stanceW<1e-4)stanceW=0;
   if(stanceW){
    const deep=stanceW*(stance.drop+stance.deep*level);
    body[10]-=deep;body[11]-=stance.back*stanceW;
    hipTurn+=stance.yaw*stanceW;twist-=.12*stanceW;bend+=.10*stanceW+.04*level*stanceW;
    body[6]+=stance.step*stanceW*plant;body[8]+=.10*stanceW*plant;
    impulse+=.25*stanceW*level;
   }
   body[0]=load;body[1]=strike;body[2]=hipTurn;body[3]=twist;body[4]=bank;body[5]=bend;
   // A new stroke or a cancel before the end: carry the old pose, ease out.
   if(lastProc>=0&&(index!==lastIndex||proc<lastProc)){
    for(let k=0;k<12;k++)carry[k]=last[k]-body[k];
    jump=true;carryAge=0;carrySpan=proc<0?.36:.20;
   }
   if(trained){
    // Leaves the old pose slowly and settles into the new one: no snap.
    carryAge+=frameDt;
    const u=Math.min(1,carryAge/carrySpan);fade=1-u*u*u*(u*(6*u-15)+10);
    for(let k=0;k<12;k++)last[k]=body[k]+=carry[k]*fade;
   }else{
    const decay=Math.exp(-frameDt*18);
    for(let k=0;k<12;k++){
     carry[k]*=decay;if(Math.abs(carry[k])<1e-5)carry[k]=0;
     last[k]=body[k]+=carry[k];
    }
   }
   lastIndex=index;lastProc=proc;
   load=body[0];strike=body[1];hipTurn=body[2];twist=body[3];bank=body[4];bend=body[5];
   rig.stepSize=body[6];rig.lift=body[7];rig.toeOff=body[8];
   hips.position.x+=body[9];hips.position.y+=body[10];hips.position.z+=body[11];
   hips.rotation.y+=hipTurn+spin;
   hips.rotation.z+=.33*bank;
   // Flying kick: the whole body leaves the ground (actors.js lifts the feet).
   jumpY=special&&proc>=0?host.UTSwordMoves.lift?.(index,proc)||0:0;
   rig.jump=jumpY;hips.position.y+=jumpY;
   // Kunai throw with the free left hand (single blade only).
   throwW=!dual&&special&&index===9&&proc>=0?s(.05,.18)-s(.50,.80):0;throwU=s(.18,.32);
   // Blade drawn from the scabbard during the first eighth of the iaido.
   // Idle: follow the stance. In a move only the draw clock sheathes the
   // blade; a charge cancelled into another move hands over through the
   // carry, and the left hand leaves the scabbard quickly but not at once.
   const drawing=(index===4||own&&index===16)&&special&&proc>=0,was=sheathW;
   sheathW=proc<0?stanceW:drawing?1-smooth(proc,0,.12):0;
   if(!drawing&&was-sheathW>.05)jump=true;
   const hand=proc<0?stanceW:drawing?1-smooth(proc,.60,.80):0;
   leftW=proc<0||drawing?hand:Math.max(hand,leftW*Math.exp(-frameDt*20));
   if(leftW<1e-3)leftW=0;
   const move=special?host.UTSwordMoves.moves[index]:null;
   const charged=!!move?.charged&&proc>=0&&proc<1;
   const goal=charging?(.25+.75*level)*stanceW:drawing?Math.max(.35,lastCharge)*(1-smooth(proc,.40,.80)):
    charged?.6*(smooth(proc,.08,.2)-smooth(proc,.62,.82)):0;
   glow=ease(glow,goal,goal>glow?14:5);if(glow<.004)glow=0;
   const power=Number(state.power)>0;
   furyOn=Number(state.fury)>0;
   auraW=ease(auraW,power||furyOn?1:0,power||furyOn?7:3);if(auraW<.004)auraW=0;
   tone=furyOn?3:power?2:charged||glow>.15?1:0;
   sword.visible=fall<.35&&tuck<.21;
   f.plume.visible=!!state.flaming;
   f.plume.material.uniforms.clock.value=time;
   point.material=state.flaming?bright:glow?glowing:sharp;
   if(dual){
    sword2.visible=sword.visible;f2.plume.visible=f.plume.visible&&second;
    f2.plume.material.uniforms.clock.value=time;point2.material=point.material;
   }
   if(glow){
    glowing.emissive.copy(steelGlow).lerp(goldGlow,glow);
    glowing.emissiveIntensity=1+2.4*glow*(.9+.1*Math.sin(time*17));
   }
   // The spin itself would wrap the cape; only its rate flares the hem.
   const flare=Math.max(-1.2,Math.min(1.2,-.05*spinRate));
   cloakMesh.update(dt,time,drive,hipTurn+twist+flare,Math.max(fall,tuck),impulse);
  }
  // Scabbard frame in model space; the blade is drawn out by `out` metres.
  function sheathFrame(out){
   sayaQ.copy(hips.quaternion).multiply(saya.quaternion);
   hold.set(0,-mouth-out,0).applyQuaternion(saya.quaternion).add(saya.position)
    .applyQuaternion(hips.quaternion).add(hips.position);
   holdQ.copy(sayaQ);
  }
  // Right scabbard (T2), same convention as sheathFrame.
  function sheathFrame2(out){
   sayaQ.copy(hips.quaternion).multiply(saya2.quaternion);
   hold.set(0,-mouth-out,0).applyQuaternion(saya2.quaternion).add(saya2.position)
    .applyQuaternion(hips.quaternion).add(hips.position);
   holdQ.copy(sayaQ);
  }
  // A katana cuts with one edge: roll it about its own axis so the edge
  // leads the stroke. The grip is round, so the palms are unaffected.
  const before={},after={},edgeDir=V(),edgeInv=Q();
  let roll1=0,roll2=0;
  function edgeRoll(node,sampler,now){
   let wide=0;
   edgeDir.set(0,-1,0);
   if(proc>=0&&proc<1){
    sampler(index,Math.max(0,proc-.012),before);sampler(index,Math.min(.9999,proc+.012),after);
    const r=.85;
    forward.set(after.x+r*after.dx-before.x-r*before.dx,after.y+r*after.dy-before.y-r*before.dy,after.z+r*after.dz-before.z-r*before.dz);
    wide=smooth(forward.length(),.03,.12);
    if(wide)edgeDir.multiplyScalar(1-wide).addScaledVector(forward.normalize().applyQuaternion(turn),wide);
   }
   edgeDir.applyQuaternion(edgeInv.copy(node.quaternion).invert());
   const goal=sheathW>.4||Math.hypot(edgeDir.x,edgeDir.z)<.12?(sheathW>.4?0:now):Math.atan2(-edgeDir.z,edgeDir.x);
   const gap=Math.atan2(Math.sin(goal-now),Math.cos(goal-now));
   return now+gap*(frameDt?1-Math.exp(-frameDt*(9+34*wide)):1);
  }
  // Authored foot steps of the Samurai's moves, or null (read by actors.js
  // before the legs are placed).
  function steps(state){
   const t=state.slashProgress;
   return trained&&t>=0&&t<1&&state.slash>=12?host.UTSwordMoves?.steps(state.slash|0)||null:null;
  }
  function pose(upper,applyHeadTaunt){
   const lean=.055+.044*upper.drive+bend;
   const turnHead=Math.atan2(Math.sin(aim),Math.cos(aim));
   const facing=T.MathUtils.clamp(turnHead,-.92,.92);
   chest.rotation.set(lean+.04*upper.hurtFront,facing+twist,bank-.044*upper.hurtSide,'YXZ');
   const counter=hipTurn+twist;
   bones.neck.rotation.set(-lean*.4,-counter*.45+gaze*.42,-bank*.48);
   bones.head.rotation.set(-lean*.39+.01*upper.idle,-counter*.45+gaze*.58,.023*upper.hurtSide-bank*.5);
   if(proc<0||proc>.9)applyHeadTaunt();
   const q=mainPose(index,proc,bladePose);
   trail.update(index,proc,facing,f.plume.visible,tone,mainPose,0,furyOn,jumpY);
   turn.setFromAxisAngle(Y,facing);
   sword.position.set(q.x,q.y,q.z).applyQuaternion(turn);sword.position.y+=jumpY;
   forward.set(q.dx,q.dy,q.dz);
   sword.quaternion.setFromUnitVectors(Y,forward).premultiply(turn);
   if(sheathW>1e-4){
    // Koiguchi: the charge eases a hand's width of glowing steel out.
    sheathFrame(.08*level*stanceW);
    sword.position.lerp(hold,sheathW);sword.quaternion.slerp(holdQ,sheathW);
   }
   const jumped=jump;
   if(jump){
    jump=false;
    carryPos.copy(lastPos).sub(sword.position);
    carryQ.copy(sword.quaternion).invert().premultiply(lastQ);
    carrySword=carryPos.lengthSq()>1e-12||1-Math.abs(carryQ.w)>1e-9;
   }else if(carrySword&&trained)carrySword=fade>0;
   else if(carrySword){
    const decay=Math.exp(-frameDt*18);
    carryPos.multiplyScalar(decay);carryQ.slerp(still,1-decay);
    carrySword=carryPos.lengthSq()>1e-10||1-Math.abs(carryQ.w)>1e-8;
   }
   if(carrySword&&trained){sword.position.addScaledVector(carryPos,fade);sword.quaternion.premultiply(fadeQ.copy(still).slerp(carryQ,fade))}
   else if(carrySword){sword.position.add(carryPos);sword.quaternion.premultiply(carryQ)}
   lastPos.copy(sword.position);lastQ.copy(sword.quaternion);
   if(trained)grip.rotation.y=point.rotation.y=aura.rotation.y=roll1=edgeRoll(sword,mainPose,roll1);
   aura.visible=auraW>0;
   if(auraW){
    const beat=Math.sin(time*11);
    auraMat.opacity=auraW*(.34+.12*beat);
    // Fury: red-gold (tone 3); Twin Power: orange.
    if(furyOn)auraMat.color.setRGB(1,.22+.42*Math.abs(Math.sin(time*6)),.04);
    else auraMat.color.setRGB(1,.34+.16*Math.sin(time*5),.10);
    aura.scale.set(2.3+.35*beat,1.015,5);
   }
   if(dual){
    const o=offhand(index,proc,bladePose2);
    trail2.update(index,second?proc:-1,facing,f2.plume.visible,tone,offhand,trained&&host.UTSwordMoves?.moves[index]?.offShift||0,furyOn,jumpY);
    sword2.position.set(o.x,o.y,o.z).applyQuaternion(turn);sword2.position.y+=jumpY;
    forward.set(o.dx,o.dy,o.dz);
    sword2.quaternion.setFromUnitVectors(Y,forward).premultiply(turn);
    if(sheathW>1e-4){
     sheathFrame2(.08*level*stanceW);
     sword2.position.lerp(hold,sheathW);sword2.quaternion.slerp(holdQ,sheathW);
    }
    if(jumped){
     carryPos2.copy(lastPos2).sub(sword2.position);
     carryQ2.copy(sword2.quaternion).invert().premultiply(lastQ2);
     carry2=carryPos2.lengthSq()>1e-12||1-Math.abs(carryQ2.w)>1e-9;
    }else if(carry2&&trained)carry2=fade>0;
    else if(carry2){
     const decay=Math.exp(-frameDt*18);
     carryPos2.multiplyScalar(decay);carryQ2.slerp(still,1-decay);
     carry2=carryPos2.lengthSq()>1e-10||1-Math.abs(carryQ2.w)>1e-8;
    }
    if(carry2&&trained){sword2.position.addScaledVector(carryPos2,fade);sword2.quaternion.premultiply(fadeQ.copy(still).slerp(carryQ2,fade))}
    else if(carry2){sword2.position.add(carryPos2);sword2.quaternion.premultiply(carryQ2)}
    lastPos2.copy(sword2.position);lastQ2.copy(sword2.quaternion);
    if(trained)grip2.rotation.y=point2.rotation.y=aura2.rotation.y=roll2=edgeRoll(sword2,offhand,roll2);
    aura2.visible=aura.visible&&second;aura2.scale.copy(aura.scale);
   }
   // Express the sword in the chest's moving coordinate frame. Wrist and
   // elbow targets move with the hilt; no independent hand interpolation.
   inv.copy(hips.quaternion).invert();
   local.copy(sword.position).sub(hips.position).applyQuaternion(inv).sub(chest.position);
   chestInv.copy(chest.quaternion).invert();
   inv.premultiply(chestInv);
   local.applyQuaternion(chestInv);swordQ.copy(inv).multiply(sword.quaternion);
   if(dual){
    // Second blade in the same chest frame (inv already holds chest^-1 * hips^-1).
    local2.copy(sword2.position).sub(hips.position).applyQuaternion(chestInv.copy(hips.quaternion).invert()).sub(chest.position);
    chestInv.copy(chest.quaternion).invert();
    local2.applyQuaternion(chestInv);swordQ2.copy(inv).multiply(sword2.quaternion);
   }
   for(const side of trained?SAM_SIDES:PAIR){
    const s=side==='L'?1:-1;
    // One hand per blade with twin blades: each palm at its grip's centre.
    const lefty=dual&&s===1,hilt=lefty?swordQ2:swordQ;
    target.set(0,dual?0:-.072*s,0).applyQuaternion(hilt).add(lefty?local2:local);
    // Let each wrist roll towards its own shoulder while both palms remain on the grip.
    offset.set(.034*s,0,-.105).applyQuaternion(hilt).normalize();
    pole.copy(arms[side].first.position).sub(target).normalize();
    direction.copy(offset).lerp(pole,.82).normalize();
    wrist.setFromUnitVectors(offset,direction).multiply(hilt).multiply(wristQ);
    target.addScaledVector(direction,gripRadius);
    if(s===1&&throwW>1e-4){
     // Kunai: the free hand winds back by the shoulder and flings forward.
     throwBack.set(.20,.30,-.06);throwOut.set(.10,.36,.56);
     throwBack.lerp(throwOut,throwU);
     target.lerp(throwBack,throwW);
    }
    if(s===1&&leftW>1e-4&&!dual){
     // Left hand on the scabbard just behind the mouth (saya-biki).
     handQ.copy(chestInv).multiply(saya.quaternion);
     hand.set(0,.07,0).applyQuaternion(saya.quaternion).add(saya.position).sub(chest.position).applyQuaternion(chestInv);
     offset.set(.034,0,-.105).applyQuaternion(handQ).normalize();
     pole.copy(arms.L.first.position).sub(hand).normalize();
     direction.copy(offset).lerp(pole,.82).normalize();
     hand.addScaledVector(direction,gripRadius);
     target.lerp(hand,leftW);
     wrist.slerp(holdQ.setFromUnitVectors(offset,direction).multiply(handQ).multiply(wristQ),leftW);
    }
    if(lefty){
     // The mirrored blade can leave the left arm's reach while the torso
     // coils for the main stroke: pull blade and trail back into the palm.
     reachShift.copy(target).sub(arms.L.first.position);
     const span=reachShift.length(),reach=arms.L.a+arms.L.b-.002;
     if(span>reach){
      reachShift.multiplyScalar(reach/span-1);target.add(reachShift);
      reachShift.applyQuaternion(chest.quaternion).applyQuaternion(hips.quaternion);
      sword2.position.add(reachShift);
      trail2.ribbon.position.add(reachShift);
     }
    }
    if((trained||pair)&&s===-1){
     // The long lunges can carry the grip past the arm: keep the palm on it.
     reachShift.copy(target).sub(arms.R.first.position);
     const span=reachShift.length(),reach=arms.R.a+arms.R.b-.002;
     if(span>reach){
      reachShift.multiplyScalar(reach/span-1);target.add(reachShift);local.add(reachShift);
      reachShift.applyQuaternion(chest.quaternion).applyQuaternion(hips.quaternion);
      sword.position.add(reachShift);trail.ribbon.position.add(reachShift);
     }
    }
    pole.set(s*.8,-.81,-.44);
    solve(arms[side],target,pole,wrist);
   }
  }
  function getBladeWorld(base,tip){
   if(!sword.visible)return false;
   sword.updateWorldMatrix(true,false);
   base.set(0,bladeBase,0).applyMatrix4(sword.matrixWorld);
   tip.set(0,bladeTip,0).applyMatrix4(sword.matrixWorld);return true;
  }
  // Second blade (T2); false without it.
  function getBladeWorld2(base,tip){
   if(!second||!sword2.visible)return false;
   sword2.updateWorldMatrix(true,false);
   base.set(0,bladeBase,0).applyMatrix4(sword2.matrixWorld);
   tip.set(0,bladeTip,0).applyMatrix4(sword2.matrixWorld);return true;
  }
  function getTorchWorld(origin,dir){
   chest.updateWorldMatrix(true,false);origin.set(.08,.27,.25).applyMatrix4(chest.matrixWorld);
   dir.set(0,0,1).transformDirection(chest.matrixWorld);
   return true;
  }
  function dispose(){
   cloakMesh.dispose();trail.dispose();f.dispose();glowing.dispose();auraMat.dispose();
   if(dual){trail2.dispose();f2.dispose()}
  }
  return rig;
 }
 host.UTSkanderbeg={create};
})(typeof window==='undefined'?globalThis:window);
