/* One depth-tested draw per moving wave. The curved edge, wake and
 * sparks share a static vertex buffer. Distance is the animation clock,
 * so the host and guest see the same arc, even after a skipped frame. */
(function(host){
 'use strict';
 const T=host.THREE;
 function profile(low){
  const vertices=[],indices=[];
  function strip(kind,segments,seed,lo=-1,hi=1){
   let i=vertices.length/3;
   for(let j=0;j<=segments;j++,i+=2){
    const t=j*2/segments-1;
    vertices.push(t,lo,kind+seed,t,hi,kind+seed);
    if(j)indices.push(i-2,i-1,i,i,i-1,i+1);
   }
  }
  const n=low?24:40;
  // Keep a vertex precisely on the cutting edge even as the halo tapers.
  strip(0,n,0,-1,0);strip(0,n,0,0,1);
  // Subdivide along the trail for the launch fade and backwards curl.
  const wake=low?2:4;
  for(let i=0;i<wake;i++)strip(1,n,0,2*i/wake-1,2*(i+1)/wake-1);
  strip(2,n,0); // Outer filament.
  if(!low)strip(2,n,.5);
  const sparks=low?23:46;
  for(let i=0;i<sparks;i++)strip(3,1,(i+.5)/sparks);
  const g=new T.BufferGeometry();
  g.setAttribute('position',new T.Float32BufferAttribute(vertices,3));
  g.setIndex(indices);
  // Positions above are shader inputs, so supply bounds in metres.
  g.boundingSphere=new T.Sphere(new T.Vector3(0,0,-1),3.2);
  return g;
 }
 const vertexShader=`
  uniform float travel,radius;
  varying vec2 uvArc;
  varying float layer,gain;
  void main(){
   float k=floor(position.z),t=position.x,w=position.y;
   float f=fract(position.z);
   layer=k;
   uvArc=position.xy;
   gain=1.;
   float rise=smoothstep(0.,1.4,travel);
   float reach=radius*(.54+.46*rise);
   float width=0.,back=0.;
   if(k>2.5){
    // Stagger the embers, shedding them along the actual curved edge.
    float p=fract(f*26.73+travel*(.27+.11*f));
    t=(fract(f*17.82)-.5)*1.94;
    float drift=fract(f*24.16)*2.-1.;
    width=drift*(.11+p*(.49+f*.41));
    back=p*(.75+1.35*f);
    gain=(1.-p*p)*.95*smoothstep(0.,.11,p)*smoothstep(0.,.5,travel-back);
   }
   float u=1.-t*t;
   float pulse=sin(6.*t-2.1*travel)+.16*cos(12.*t+travel*3.);
   if(k<.5)width=w*(.058+.316*u);
   else if(k<1.5){
    float age=.5-.5*w;
    back=age*(.18+u*(1.72+.1*pulse));
    width=age*u*(.54+.14*pulse);
    gain=smoothstep(0.,.48,travel-back);
   }else if(k<2.5){
    float s=1.-4.*f;
    width=s*(.225+pulse*.029)*u+.023*w;
    back=(.19+.44*u)*(1.+f);
    gain=(1.-f)*smoothstep(0.,.75,travel-back);
   }
   // The actor's left is local +X. Curl both tips back towards the hilt.
   vec3 p=vec3(reach*t,-.674*reach*t,-.58*t*t-back);
   p.xy+=vec2(.57,.82)*(width+.010*pulse*u)-vec2(.068,.316)*t*t;
   if(k>2.5){
    vec2 d=normalize(vec2(.6,-.75)+vec2(.38,1.3)*width);
    p.xy+=position.x*d*(.024+.065*f)+position.y*vec2(-d.y,d.x)*(.008+.010*f);
    p.z-=.055*position.x;
   }
   gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
  }`;
 const fragmentShader=`
  uniform float travel,heat,fade;
  varying vec2 uvArc;
  varying float layer,gain;
  void main(){
   float t=uvArc.x,w=abs(uvArc.y),u=max(0.,1.-t*t);
   vec3 rim=mix(vec3(.045,.38,1.),vec3(1.,.092,.005),heat);
   vec3 fringe=mix(vec3(.36,.88,1.),vec3(1.,.47,.038),heat);
   vec3 gold=vec3(1.,.79,.32);
   vec3 color;
   if(layer<.5){
    float halo=1.-w;
    float blade=1.-smoothstep(.0,.29,w);
    float core=1.-smoothstep(.0,.101,w);
    color=.53*halo*halo*halo*rim+.58*fringe*blade+core*vec3(1.76,1.44,.88);
    color*=smoothstep(0.,.28,u);
   }else if(layer<1.5){
    float age=.5-.5*uvArc.y;
    float ripple=sin(29.*t+6.*age-2.*travel)+.5*sin(68.*t-3.*age+4.*travel);
    float wake=max(0.,1.-age*(1.15+.34*ripple));
    color=(.57+.23*ripple)*rim*wake*wake*u;
   }else if(layer<2.5){
    color=mix(gold,fringe,.22)*.82*(1.-w)*u*u;
   }else{
    color=mix(fringe,gold,step(.44,gain))*(1.-w)*(1.-abs(t))*1.75;
   }
   gl_FragColor=vec4(color,gain*fade);
  }`;
 function create(scene,world,fx){
  const {waveRange,waveRadius}=host.UTSword,geo=profile(host.UTQuality?.low);
  const waves=Array.from({length:2},(_,i)=>{
   const m=new T.ShaderMaterial({vertexShader,fragmentShader,transparent:true,
    depthWrite:false,blending:T.AdditiveBlending,side:T.DoubleSide,forceSinglePass:true,
    uniforms:{travel:{value:0},heat:{value:0},fade:{value:0},radius:{value:waveRadius}}});
   const mesh=new T.Mesh(geo,m);
   mesh.name='Onda di Skanderbeg '+i;mesh.visible=false;mesh.renderOrder=5;
   scene.add(mesh);return mesh;
  });
  let disposed=false;
  function show(slot,x,y,z,yaw,distance,flaming){
   const mesh=slot===0||slot===1?waves[slot]:null;
   if(disposed||!mesh)return;
   if(!(distance>=0&&distance<waveRange&&Number.isFinite(x+y+z+yaw))){mesh.visible=false;return}
   const {travel,heat,fade}=mesh.material.uniforms;
   mesh.position.set(x,y,z);mesh.rotation.y=yaw;
   if(!mesh.visible&&distance<1.1)fx?.light?.(mesh.position,2.1,flaming?0xff731c:0x75d5ff,3.8,12);
   travel.value=distance;heat.value=+!!flaming;
   fade.value=Math.min(1,.5+distance,(waveRange-distance)/1.5);
   mesh.visible=true;
  }
  function hide(slot){if(slot===0||slot===1)waves[slot].visible=false}
  function dispose(){
   if(disposed)return;
   disposed=true;
   for(const mesh of waves){mesh.removeFromParent();mesh.material.dispose()}
   geo.dispose();
  }
  return {show,hide,dispose};
 }
 host.UTWaveFX={create};
})(typeof window==='undefined'?globalThis:window);
