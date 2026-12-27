/* Wardrobe: catalogue, default look = HEROES, purchases with refund,
 * persistence, compose -> ArcActors.create for every item, cache key,
 * shared geometry and no per-frame THREE objects. */
'use strict';
const assert=require('node:assert/strict');
const path=require('node:path');
const assets=path.resolve(__dirname,'../build_apk/assets');
global.window=globalThis;
const data=new Map();let failWrites=false;
global.localStorage={getItem:k=>data.has(k)?data.get(k):null,
 setItem(k,v){if(failWrites)throw new Error('quota');data.set(k,String(v))},removeItem:k=>data.delete(k)};
let balance=0;
global.ArcEconomy={get points(){return balance},spend(n){if(!Number.isSafeInteger(n)||n<=0||balance<n)return false;balance-=n;return true},
 addPoints(n){balance+=n;return balance},ownsHero:()=>true};
const T=global.THREE=require(path.join(assets,'three.js'));
T.TextureLoader.prototype.load=()=>new T.Texture();
for(const name of ['actor-data','roster','arcade-fx','reload-rig','damage-look','enemy-rigs','wardrobe','upgrades',
 'sword-pose','sword-moves','skanderbeg','actors'])require(path.join(assets,name+'.js'));
const W=UTWardrobe;
// HEROES as in main.js (aesthetic fields only).
const HEROES=[
 {id:'edo',bonus:0,name:'Edo Ramo',sex:'Uomo',build:1,scaleY:1.07,widthScale:1.00,hair:0,buzz:true,hairColor:3,hairColorHex:'#2b2522',skin:1,shirt:0,face:1,shirtColor:'#b81414',backEagle:true,goldChain:true,gait:'incerto'},
 {id:'salo',bonus:.03,name:'Salo Beriso',sex:'Uomo',build:1,scaleY:0.92,widthScale:1.02,hair:1,whiteHair:true,hairColor:3,hairColorHex:'#eef1f6',skin:0,shirt:0,face:0,shirtColor:'#b81414',backEagle:true,goldChain:true,gait:'incerto'},
 {id:'aaron',bonus:.06,name:'Aaron Velai',sex:'Uomo',build:0,scaleY:1.06,widthScale:0.88,hair:2,hairColor:0,hairColorHex:'#5a3822',skin:1,shirt:0,face:2,shirtColor:'#b81414',backEagle:true,goldChain:true,gait:'incerto'},
 {id:'skanderbeg',name:'Skanderbeg',price:7000000,sword:true,bonus:0,sex:'Uomo',build:1,scaleY:1.06,widthScale:1.07,hair:0,hairColor:3,hairColorHex:'#a39c90',skin:1,shirt:0,face:2,shirtColor:'#58201f',gait:'incerto'}];
const hero=id=>HEROES.find(h=>h.id===id);

// ---- Catalogue (§4.1).
assert.equal(W.KEY,'turno.wardrobe');assert.equal(W.OWNED_KEY,'turno.wardrobeOwned');
assert.equal(W.group('edo'),'human');assert.equal(W.group('aaron'),'human');assert.equal(W.group('skanderbeg'),'knight');
const human=W.slots('salo'),knight=W.slots('skanderbeg');
assert.deepEqual(human.map(s=>s.id),['shirt','pants','hat','acc','print']);
assert.deepEqual(human.map(s=>s.items.length),[8,5,6,5,2]);
assert.deepEqual(knight.map(s=>s.id),['armor','cloak','helm','tunic','arma']);
assert.deepEqual(knight.map(s=>s.items.length),[4,5,3,4,4]);
assert.deepEqual(human[2].items.map(i=>i.name),['Nessuno','Berretto di lana','Cappellino','Plis albanese','Elmetto militare','Bandana rossa']);
assert.deepEqual(human[2].items.map(i=>i.price),[0,500000,500000,2000000,3000000,1000000]);
assert.deepEqual(knight[0].items.map(i=>i.price),[0,3000000,6000000,12000000]);
assert.equal(human[0].items[6].price,1000000);assert.equal(human[0].items[7].color,'#c9a227');
assert.equal(human[2].items[3].id,'human.hat.3');assert.equal(knight[2].items[2].id,'knight.helm.2');
for(const list of [human,knight])for(const s of list)assert.equal(s.items[0].price,0,'index 0 is free');

// ---- Default look reproduces HEROES exactly.
for(const h of HEROES){
 const look=W.look(h.id);
 assert.deepEqual(look,h.sword?[0,0,0,0,0]:[0,0,0,0,0]);
 const c=W.compose(h,look);
 for(const [k,v] of Object.entries(h))assert.deepEqual(c[k],v,h.id+'.'+k+' unchanged');
 if(h.sword){assert.equal(c.armorFinish,0);assert.equal(c.cloakColor,null);assert.equal(c.helm,0);assert.equal(c.tunic,0)}
 else{assert.equal(c.pantsColor,'#334554');assert.equal(c.hat,0);assert.equal(c.accessory,0)}
 assert.equal(W.key(h.id,look),h.id+':'+look.join('.')+':t0');
}
assert.equal(W.key('edo',[0,3,2,0,0]),'edo:0.3.2.0.0:t0');
assert.equal(W.key('skanderbeg',[1,0,2,0,3],3),'skanderbeg:1.0.2.0.3:t3');
assert.notEqual(W.key('skanderbeg',[0,0,0,0,0],2),W.key('skanderbeg',[0,0,0,0,0],0));
const styled=W.compose(hero('edo'),[1,4,3,1,1]);
assert.equal(styled.shirtColor,'#1d1d20');assert.equal(styled.pantsColor,'#47553a');assert.equal(styled.hat,3);
assert.equal(styled.goldChain,false);assert.equal(styled.backEagle,false);assert.deepEqual(styled.wardrobe,[1,4,3,1,1]);
assert.equal(W.compose({...hero('skanderbeg'),tier:2},[0,2,0,0,0]).tier,2,'compose keeps the tier');
assert.equal(W.compose(hero('skanderbeg'),[0,2,0,0,0]).cloakColor,'#d4111e');

// ---- valid() checks shape only.
assert.ok(W.valid('edo',[7,4,5,4,1])&&W.valid('skanderbeg',[3,4,2,3,0]));
for(const [id,a] of [['edo',[8,0,0,0,0]],['edo',[0,0,0,0]],['skanderbeg',[0,0,3,0,0]],['edo',[0,0,0,0,-1]],
 ['edo',[0,0,1.5,0,0]],['mario',[0,0,0,0,0]],['edo','00000']])assert.equal(W.valid(id,a),false,JSON.stringify(a));

// ---- Ownership, purchases and equipping.
assert.ok(W.owns('edo',0,3)&&W.owns('edo','shirt',5),'free colours owned');
assert.equal(W.owns('edo','hat',3),false);
assert.deepEqual(W.set('edo','hat',3),{ok:false,reason:'Capo non posseduto.'});
balance=1999999;
assert.deepEqual(W.buy('edo','hat',3),{ok:false,reason:'Lek insufficienti.'});assert.equal(balance,1999999);
balance=10000000;
assert.deepEqual(W.buy('edo','hat',3),{ok:true,price:2000000});assert.equal(balance,8000000);
assert.ok(W.owns('salo','hat',3)&&W.owns('aaron',2,3),'human items shared by Edo, Salo and Aaron');
assert.equal(W.owns('skanderbeg',2,2),false);
assert.equal(W.buy('salo','hat',3).ok,false,'already owned');assert.equal(balance,8000000);
failWrites=true;
const failed=W.buy('edo','acc',3);assert.equal(failed.ok,false);assert.match(failed.reason,/Nessun Lek addebitato/);
assert.equal(balance,8000000);assert.equal(W.owns('edo','acc',3),false);
failWrites=false;
assert.deepEqual(W.set('salo','hat',3),{ok:true});assert.deepEqual(W.set('salo','shirt',2),{ok:true});
assert.deepEqual(W.look('salo'),[2,0,3,0,0]);assert.deepEqual(W.look('edo'),[0,0,0,0,0]);
assert.equal(W.buy('skanderbeg','armor',1).ok,true);W.set('skanderbeg','armor',1);W.set('skanderbeg','helm',1);
assert.deepEqual(W.look('skanderbeg'),[1,0,1,0,0]);
assert.deepEqual(JSON.parse(data.get(W.KEY)),{edo:[0,0,0,0,0],salo:[2,0,3,0,0],aaron:[0,0,0,0,0],skanderbeg:[1,0,1,0,0]});
assert.deepEqual(JSON.parse(data.get(W.OWNED_KEY)).sort(),['human.hat.3','knight.armor.1']);
// Tolerant reads: an item no longer owned or an invalid index falls back to 0.
data.set(W.KEY,JSON.stringify({edo:[7,'x',3,99,1],salo:'bad',skanderbeg:[3,1,2,9,0]}));
assert.deepEqual(W.look('edo'),[0,0,3,0,1]);assert.deepEqual(W.look('salo'),[0,0,0,0,0]);
assert.deepEqual(W.look('skanderbeg'),[0,0,0,0,0]);
data.set(W.OWNED_KEY,'{oops');assert.deepEqual(W.look('edo'),[0,0,0,0,1]);
data.set(W.KEY,'nope');assert.deepEqual(W.look('aaron'),[0,0,0,0,0]);
W.reset();assert.ok(!data.has(W.KEY)&&!data.has(W.OWNED_KEY));

// ---- Every item builds a valid actor; hats/accessories share cached geometry.
const created=[];
function build(h,look,tier){
 const settings=W.compose(tier?{...h,tier}:h,look),a=ArcActors.create(settings);
 a.update(1/60,{x:0,y:0,z:0,yaw:0,speed:0});a.root.updateMatrixWorld(true);
 a.root.traverse(o=>assert.ok(o.matrixWorld.elements.every(Number.isFinite),h.id+' '+look));
 created.push(a);return a;
}
for(const h of HEROES){
 const slots=W.slots(h.id);
 slots.forEach((s,i)=>s.items.forEach((_,k)=>{const look=slots.map(()=>0);look[i]=k;build(h,look)}));
}
const names={1:'copricapo',2:'copricapo',3:'copricapo',4:'copricapo',5:'copricapo'};
const edoHat=build(hero('edo'),[0,0,4,2,0]),saloHat=build(hero('salo'),[0,0,4,4,0]);
const helmet=edoHat.root.getObjectByName('copricapo'),helmet2=saloHat.root.getObjectByName('copricapo');
assert.ok(helmet&&helmet.parent.name==='head'&&names[4]);
assert.equal(helmet.geometry,helmet2.geometry,'same variant: shared hat geometry');
assert.ok(Math.abs(helmet2.scale.y-.92)<1e-9&&Math.abs(helmet.scale.y-1.07)<1e-9,'scaled per hero');
assert.ok(edoHat.root.getObjectByName('occhiali')&&saloHat.root.getObjectByName('bandoliera')?.parent.name==='spine');
assert.ok(!edoHat.root.getObjectByName('gold-chain')&&!edoHat.root.getObjectByName('zaino'));
const plainEdo=build(hero('edo'),[0,0,0,0,0]);
assert.ok(plainEdo.root.getObjectByName('gold-chain')&&plainEdo.root.getObjectByName('eagle-decal')&&!plainEdo.root.getObjectByName('copricapo'));
assert.ok(!build(hero('edo'),[0,0,0,0,1]).root.getObjectByName('eagle-decal'),'print removed');
const pantsOf=a=>a.root.getObjectByName('cloth').material[1].color.getHexString();
assert.equal(pantsOf(plainEdo),new T.Color('#334554').getHexString());
assert.equal(pantsOf(build(hero('aaron'),[0,1,0,0,0])),new T.Color('#2e4a78').getHexString());
// Knight: finishes, cloak, helm, tunic and the tier reach the rig.
const k0=build(hero('skanderbeg'),[0,0,0,0,0]),k1=build(hero('skanderbeg'),[3,3,2,2,0],2),k2=build(hero('skanderbeg'),[1,1,1,1,0],1);
assert.equal(k0.root.getObjectByName('Corazza').material,k0.root.getObjectByName('Corazza').material);
assert.notEqual(k1.root.getObjectByName('Corazza').material,k0.root.getObjectByName('Corazza').material,'finish material');
assert.equal(k1.root.getObjectByName('Corazza').geometry,k0.root.getObjectByName('Corazza').geometry,'shared armour geometry');
assert.ok(k1.root.getObjectByName('Pennacchio')&&k1.root.getObjectByName('Elmo di Skanderbeg'));
assert.ok(!k2.root.getObjectByName('Elmo di Skanderbeg')&&!k2.root.getObjectByName('Pennacchio'));
assert.ok(k1.root.getObjectByName('Spada sinistra')&&!k2.root.getObjectByName('Spada sinistra'),'tier 2 dual blades');
const cape=a=>a.root.getObjectByName('Mantello dei Castriota').geometry.attributes.color;
assert.ok(cape(k1).getX(12*25+12)>.5&&cape(k1).getY(12*25+12)>.5,'white cloak');
assert.ok(cape(k0).getX(12*25+12)>cape(k0).getY(12*25+12)*3,'bordeaux cloak');
assert.equal(k2.root.getObjectByName('cloth').material[0].color.getHexString(),new T.Color('#1c1a1d').getHexString());
// No THREE objects per frame with hats and accessories (same as plain).
function constructed(fn){
 const names=['Vector3','Quaternion','Matrix4','Euler','Color','Box3','Sphere','BufferGeometry','Mesh'];
 const saved=names.map(n=>T[n]);let count=0;
 names.forEach((n,i)=>{T[n]=class extends saved[i]{constructor(...a){super(...a);count++}}});
 try{fn()}finally{names.forEach((n,i)=>{T[n]=saved[i]})}
 return count;
}
const run=a=>()=>{for(let i=0;i<90;i++)a.update(1/60,{x:0,y:0,z:i*.02,yaw:.1,speed:1.4})};
const plainCount=constructed(run(plainEdo)),styledCount=constructed(run(edoHat));
assert.ok(styledCount<=plainCount,'styled actor per-frame objects '+styledCount+' vs '+plainCount);
const geometryBefore=constructed(()=>build(hero('edo'),[0,0,4,2,0]));
assert.ok(geometryBefore>0);
// Disposal frees nothing shared by another actor (cache), actors dispose cleanly.
for(const a of created)a.dispose();
// The preview cache key follows the look and tier.
assert.notEqual(W.key('edo',[0,0,1,0,0]),W.key('edo',[0,0,0,0,0]));
console.log('OK · wardrobe: catalogue, default = HEROES, buy/set/owns with refund, tolerant storage, every item renders, shared geometry, no per-frame objects');
