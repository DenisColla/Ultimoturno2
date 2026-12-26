/* Production cast and skeletons. No renderer or image files are needed. */
'use strict';
const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const src=path.resolve(process.argv[2]||path.join(__dirname,'../build_apk/assets'));
global.window=global;
const T=global.THREE=require(path.join(src,'three.js'));
T.TextureLoader.prototype.load=()=>new T.Texture();
for(const name of ['actor-data','roster','arcade-fx','reload-rig','damage-look','sword-pose','skanderbeg','actors','story-actors']){
 require(path.join(src,name+'.js'))
}
const main=fs.readFileSync(path.join(src,'main.js'),'utf8');
const heroes=vm.runInNewContext(main.match(/const HEROES = (\[[\s\S]*?\]);/)[1]);
assert.equal(heroes.length,5);
const scene=new T.Scene(),point=node=>new T.Vector3().setFromMatrixPosition(node.matrixWorld);
const direction=node=>new T.Vector3(0,0,1).transformDirection(node.matrixWorld);
function pose(a,state){
 a.pose({time:2,dt:1/30,...state});
 a.root.updateMatrixWorld(true);
 a.root.traverse(n=>{if(n.isBone)assert(n.matrixWorld.elements.every(Number.isFinite),n.name)});
}
for(const look of [...heroes,null]){
 const a=UTStoryActors.create(look,look?'hero':'villain'),get=name=>a.root.getObjectByName(name);
 scene.add(a.root);
 const mesh=get('body'),head=get('head'),mouth=mesh.morphTargetInfluences;
 pose(a,{});
 assert.equal(mouth[1],0);
 assert(Math.abs(point(head).y-a.eyeHeight)<.1);
 assert(direction(head).z>.97);
 const foot=point(get('footL'));
 pose(a,{walk:1,mouth:.75,yaw:.52,pitch:.16,gesture:.8});
 assert.equal(mouth[1],.75);
 assert(direction(head).x>.36);
 assert(foot.distanceTo(point(get('footL')))>.005);
 assert(a.root.position.length()===0);
 assert(!get('Oggetto di scena'));
 assert(!get('Telecomando')?.visible);
 if(!look){
  assert.equal(a.root.name,'Idramo');
  assert(get('hair-grey-buzz')&&get('Pizzetto').position.y<0);
  assert(!get('gold-chain')&&!get('eagle-decal'));
  pose(a,{mouth:0});
  assert.equal(get('Pizzetto').position.y+0,0);
 }else if(look.sword){
  assert(get('Spada').visible);
 }else{
  assert.equal(!!get('gold-chain')&&!!get('eagle-decal'),look.id==='edo');
 }
 a.dispose();a.dispose();
 assert(!a.root.parent);
}

const edo=heroes.find(h=>h.id==='edo');
const a=UTStoryActors.create(edo),get=name=>a.root.getObjectByName(name);
const game=ArcActors.create(edo);
assert(game.damageLook);
scene.add(a.root);
pose(a,{seat:1});
const head=get('head'),remote=get('Telecomando'),prop=get('Oggetto di scena');
assert(remote.visible&&!prop.visible);
assert(point(head).y>1.24&&point(head).y<1.34);
const atRest=point(remote),feet=[get('footL'),get('footR')],contacts=feet.map(point);
pose(a,{seat:1,zap:1});
assert(point(remote).y>atRest.y+.04);
assert(point(remote).distanceTo(point(get('handL')))<.11);
let previous=point(head);
for(let f=0;f<=72;f++){
 const time=f/30-.3;
 pose(a,{time:20.62+time,seat:1,turn:T.MathUtils.smoothstep(time,-.30,.90),lift:T.MathUtils.smoothstep(time,.55,1.86)});
 for(let i=0;i<feet.length;i++)assert(contacts[i].distanceTo(point(feet[i]))<.001);
 const next=point(head);
 assert(next.distanceTo(previous)<.03);previous=next;
}
assert(direction(head).x<-.8&&direction(head).z<-.3);
assert(prop.visible&&point(prop).y>1);
assert(Math.abs(point(remote).y-.467)<.01);
assert(!game.root.getObjectByName('Telecomando'));
const events=[];
remote.children[0].geometry.addEventListener('dispose',()=>events.push('remote'));
get('body').geometry.addEventListener('dispose',()=>events.push('shared'));
a.dispose();a.dispose();assert.deepEqual(events,['remote']);
assert.equal(scene.children.length,0);
game.damageLook.prepare();game.dispose();
console.log('Story cast OK: four heroes, Idramo, speech, gestures, planted feet, remote, turn and disposal.');
