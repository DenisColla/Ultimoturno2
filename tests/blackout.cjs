/* Blackout: when it comes, five seconds of real dark, limits and reset. */
'use strict';
const assert=require('node:assert/strict');
require('../build_apk/assets/blackout.js');
const B=globalThis.UTBlackout,dt=1/60;
let seed=7;const random=()=>(seed=seed*16807%2147483647)/2147483647;
const cues=[];let now=0;
const b=B.create({random,cue:name=>cues.push([name,now])});
let black=0,longest=0;
for(;now<600;now+=dt){const d=b.step(dt,true);assert(d>=0&&d<=1);if(d===1&&b.phase==='dead'){black+=dt;longest=Math.max(longest,black)}else if(b.phase!=='dead')black=0}
assert.deepEqual(cues.map(c=>c[0]),['buzz','dead','back','buzz','dead','back','buzz','dead','back'],'three a level at most');
assert(cues[0][1]>=B.FIRST[0]-.1&&cues[0][1]<=B.FIRST[1]+.1);
assert(Math.abs(longest-5)<.05,'five seconds of dark: '+longest);
assert(Math.abs(cues[2][1]-cues[1][1]-5)<.05);assert(cues[3][1]-cues[2][1]>=B.AGAIN[0]);
assert.equal(b.dark,0);b.reset();
// Outdoors the wait does not run; a blackout already begun ends anyway.
for(let i=0;i<60*300;i++)assert.equal(b.step(dt,false),0);
b.force();b.step(dt,true);assert.equal(b.phase,'buzz');for(let i=0;i<60*7;i++)b.step(dt,false);assert.equal(b.phase,'');assert.equal(b.dark,0);
console.log('OK blackout');
