/* Copia interna, esportazione e importazione dei salvataggi (save-vault.js). */
'use strict';
const assert=require('node:assert/strict'),file=require.resolve('../build_apk/assets/save-vault.js');
class Store{
  constructor(v={}){this.m=new Map(Object.entries(v));this.full=Infinity}
  get length(){return this.m.size}
  key(i){return [...this.m.keys()][i]??null}
  getItem(k){return this.m.has(k)?this.m.get(k):null}
  setItem(k,v){if(this.m.size>=this.full&&!this.m.has(k))throw new Error('Quota');this.m.set(k,String(v))}
  removeItem(k){this.m.delete(k)}
}
const boot=(values,bridge)=>{
  global.localStorage=new Store(values);global.TurnoSave=bridge;delete global.UTSave;delete require.cache[file];require(file);return UTSave;
};
const game={'ultimo-turno.progress.1':'{"unlocked":7,"best":{"6":9000}}','turno.lek':'{"hero":"skanderbeg","balance":4200000}','turno.settings':'{"a":"è"}'};
const device=()=>({text:'',writes:0,store(t){this.text=t;this.writes++;return true},load(){return this.text}});

// The internal copy skips diagnostics and foreign keys, and repeats nothing.
let phone=device(),vault=boot({...game,'turno.diag.errors':'[1]',altro:'x'},phone);
assert.equal(vault.restored,false);assert(vault.backup());assert(vault.backup());assert.equal(phone.writes,1);
let copy=vault.open(phone.text);
assert(copy.ok);assert.deepEqual(copy.data,game);assert.deepEqual(vault.summary(copy.data),{level:7,lek:4200000});
localStorage.setItem('turno.lek','5');assert(vault.backup());assert.equal(phone.writes,2);

// A WebView that lost its data gets everything back; an existing game is never replaced.
vault=boot({'turno.diag.errors':'[1]'},phone);
assert(vault.restored);assert.equal(localStorage.getItem('turno.lek'),'5');assert.equal(localStorage.getItem('ultimo-turno.progress.1'),game['ultimo-turno.progress.1']);
vault=boot({'turno.lek':'9'},phone);assert(!vault.restored);assert.equal(localStorage.getItem('turno.lek'),'9');
// An empty game must not erase the good copy.
const good=phone.text;vault=boot({},{...phone,load:()=>'',store(t){phone.text=t;return true}});assert.equal(vault.backup(),false);assert.equal(phone.text,good);

// Damaged, foreign, newer and hostile files are refused with a reason.
const reject=(text,why)=>{const r=vault.open(text);assert(!r.ok&&why.test(r.error),r.error)};
const edit=fn=>{const v=JSON.parse(good);fn(v);return JSON.stringify(v)};
reject('',/leggere/);reject('ciao',/non è un salvataggio/);reject(good.slice(0,-9),/non è un salvataggio/);reject('{"format":"x"}',/non è un salvataggio/);
reject(edit(v=>v.data['turno.lek']='99'),/rovinato/);reject(edit(v=>v.data={}),/rovinato/);reject(edit(v=>v.version=2),/più nuova/);
const wrong={'__proto__x':'1'};reject(vault.pack(wrong),/rovinato/);reject('x'.repeat(900001),/troppo grande/);

// A full disk leaves the previous progress in place.
vault=boot({'turno.lek':'9'},phone);localStorage.full=2;
assert.equal(vault.write(game),false);assert.deepEqual(vault.collect(),{'turno.lek':'9'});

// Without the Android bridge, or without storage, nothing throws.
vault=boot({...game},undefined);assert.equal(vault.backup(),false);
Object.defineProperty(global,'localStorage',{configurable:true,get(){throw new Error('negato')}});
delete global.UTSave;delete require.cache[file];require(file);assert.deepEqual(UTSave.collect(),{});assert.equal(UTSave.write(game),false);
console.log('OK · copia interna, ripristino, file rovinati, disco pieno');
