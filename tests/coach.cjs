/* Suggerimenti: uno alla volta, spariscono quando il gesto riesce, mai più di due volte, si possono spegnere. */
'use strict';
const assert=require('node:assert/strict');
const store={};globalThis.localStorage={getItem:k=>store[k]??null,setItem:(k,v)=>{store[k]=String(v)}};
require('../build_apk/assets/coach.js');
const run=(c,s)=>{for(let i=0;i<s*60;i++)c.update(1/60)};
let now={},shown=[];
const make=()=>UTCoach.create({sense:s=>Object.assign(s,{moved:0,sprinting:false,rolling:false,near:99,heads:0,strikes:0,prop:99,broken:0,goal:99,sword:false},now),show:t=>shown.push(t)});
let c=make();run(c,10);assert.deepEqual(shown,[],'niente da dire, silenzio');
now={near:2};run(c,1);assert.equal(c.tip,'roll');
now={near:2,rolling:true};run(c,.5);assert.equal(c.tip,null);assert.equal(shown.at(-1),null,'il gesto riuscito toglie il testo');
now={near:2};run(c,20);assert(!shown.slice(2).includes(UTCoach.TIPS[1].text),'imparato: non torna');
// Ignorato due volte: basta così, anche nelle partite dopo.
shown=[];now={prop:3};run(c,60);assert.equal(shown.filter(Boolean).length,2);
c=make();run(c,60);assert.equal(shown.filter(Boolean).length,2);
// Chi già corre non riceve la lezione sulla corsa.
shown=[];now={sprinting:true};run(c,3);now={moved:9};run(c,30);assert.deepEqual(shown,[]);
// Pistola e spada ricevono consigli diversi.
UTCoach.reset();c=make();now={near:5,sword:true};run(c,4);assert.equal(c.tip,'combo');c.dispose();assert.equal(shown.at(-1),null);
UTCoach.setEnabled(false);assert.equal(make(),null);assert.equal(UTCoach.enabled(),false);UTCoach.reset();assert(make());
console.log('Suggerimenti: ordine, due volte al massimo, spegnimento, ok');
