/* Traduzioni: tutti i testi dei dati hanno albanese e inglese, i segnaposto tornano, i file generati sono aggiornati. */
'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),{spawnSync}=require('node:child_process');
const root=path.join(__dirname,'..'),A=path.join(root,'build_apk/assets');
const build=spawnSync('python3',[path.join(root,'tools/build_languages.py'),'--check'],{encoding:'utf8'});
assert.equal(build.status,0,'lang-*.js da rigenerare: '+build.stdout+build.stderr);

const T=global.THREE=require(A+'/three.js');T.TextureLoader.prototype.load=()=>new T.Texture();
const need=fs.readFileSync(path.join(__dirname,'stages.cjs'),'utf8').match(/build_apk\/assets\/[\w-]+\.js/g);
for(const f of new Set(need))if(!f.endsWith('three.js'))require(path.join(root,f));
global.window=globalThis;
for(const f of ['roster','combat-economy','combat-team','hero-abilities','hero-stories','dossier','coach','i18n','lang-sq','lang-en'])require(A+'/'+f+'.js');

// Righe della tabella: tre colonne piene e gli stessi segnaposto.
const rows=fs.readFileSync(path.join(root,'tools/lingue.tsv'),'utf8').trim().split(/\r?\n/).filter(l=>l&&l[0]!=='#').map(l=>l.split('\t'));
const seen=new Set(),marks=s=>(s.match(/\{\}/g)||[]).length;
for(const r of rows){
 assert(r.length===3&&r.every(Boolean),'riga incompleta: '+r[0]);
 assert(!seen.has(r[0]),'riga doppia: '+r[0]);seen.add(r[0]);
 assert(marks(r[0])===marks(r[1])&&marks(r[0])===marks(r[2]),'segnaposto diversi: '+r[0]);
}

const names=new Set('Edo Ramo|Salo Beriso|Aaron Velai|Skanderbeg|Samurai|Boss'.split('|')),texts=new Map();
const want=(s,from)=>{if(typeof s==='string'&&/[A-Za-zÀ-ÿ]{3}/.test(s)&&!names.has(s))texts.set(s,from)};
for(const world of ['house','ship','office','parliament']){
 const w=ArcWorld.create(world,new T.Scene(),{});for(const z of w.rooms)want(z.name||z.label,'zona '+world);
}
for(let level=1;level<=13;level++){
 const J=UTStages.get(level);
 for(const k of ['title','enter','exit','note','goal'])want(J[k],'tappa '+level);
 const kinds=['house','house','house','ship','ship','ship','office','office','office','parliament','parliament','parliament','parliament'];
 const world=ArcWorld.create(kinds[level-1],new T.Scene(),{level}),W=world.journey;
 for(const n of Object.values(W.names||{}))want(n,'piano '+level);
 for(const z of world.rooms)want(z.name||z.label,'zona '+level);
}
for(const [id,t] of Object.entries(UTStories.TALES))(function each(v){if(typeof v==='string')want(v,'racconto '+id);else if(v&&typeof v==='object')for(const [k,x] of Object.entries(v))if(!/^(sq|original|id|kind|file)$/.test(k))each(x)})(t);
for(const d of UTDossier.ITEMS){want(d.title,'archivio');want(d.text,'archivio')}
for(const k of Object.values(UTDossier.KINDS))want(k.name,'archivio');
for(const g of Object.values(UTTeam.GOALS))for(const v of Object.values(g||{}))if(typeof v==='string'&&/ /.test(v))want(v,'obiettivo');
for(const a of Object.values(UTAbilities.LIST).filter(Boolean))for(const k of ['name','label','hint','text','detail'])want(a[k],'abilità');
for(const t of UTCoach.TIPS)want(t.text,'suggerimento');

const missing=[];
for(const code of ['sq','en']){
 UTLang.set(code);
 const same=new Set(rows.filter(r=>r[code==='sq'?1:2]===r[0]).map(r=>r[0]));
 for(const [s,from] of texts)if(UTLang.t(s)===s&&!same.has(s))missing.push(code+' · '+from+' · '+s);
}
UTLang.set('it');
assert.equal(UTLang.t('Impostazioni'),'Impostazioni');
UTLang.set('en');
assert.equal(UTLang.t('Impostazioni'),'Settings');
assert.notEqual(UTLang.t('Livello 7'),'Livello 7');
assert.equal(UTLang.t('zxqv'),'zxqv');
assert.deepEqual(missing,[],missing.length+' testi senza traduzione');
console.log('Lingue: '+rows.length+' righe, '+texts.size+' testi dei dati coperti in albanese e inglese');
