/* Check the recorded dialogue, its timed captions and entry points without a GPU. */
'use strict';
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
global.window=globalThis;
require('../build_apk/assets/story.js');
const recording=require('./recording.cjs');
const {eligible,timeline}=UTStory;
const base=path.join(__dirname,'../build_apk/assets/audio-story');
const expected=new Set();
let seconds=0;
for(const [world,level,count] of [['house',1,3],['ship',5,2],['office',8,2],['parliament',13,2],['epilogue',0,4]]){
 for(let stage=1;stage<=13;stage++){
  for(const mode of ['arcade','coop','training']){
   assert.equal(eligible(world,stage,mode,false),level===stage&&mode!=='training');
   assert.equal(eligible(world,stage,mode,true),false);
  }
 }
 const buffers=[];
 for(let i=1;i<=count;i++){
  const filename=world+'-'+i+'.ogg';
  expected.add(filename);
  const {sampleRate,samples}=recording(path.join(base,filename));
  assert.equal(sampleRate,24000);
  seconds+=samples.length/24000;
  buffers.push({sampleRate:24000,duration:samples.length/24000,getChannelData:()=>samples});
 }
 const mute=timeline(world),{lines,duration}=timeline(world,buffers);
 assert.equal(lines.length,count);
 assert.ok(Math.abs(mute.duration-duration)<.001);
 assert.ok(duration<(world==='epilogue'?42:30)&&duration>(world==='epilogue'?36:10));
 for(let i=0;i<lines.length;i++){
  const line=lines[i];
  assert.ok(line.start>(i===0?0:lines[i-1].end)&&line.end<duration);
  assert.equal(line.hero,world==='epilogue'?i%2===1:i!==1);
  assert.ok(line.lip.some(n=>n>.08)&&line.lip.every(n=>n>=0&&n<=1));
  assert.ok(line.lip.length>=Math.ceil(60*line.buffer.duration));
  assert.equal(line.words[0],0);
  for(let j=0;j<line.words.length;j+=2){
   if(j)assert.ok(line.words[j]>line.words[j-2]);
   assert.ok(line.words[j]<line.end-line.start);
   assert.ok(line.words[j+1].trim());
  }
 }
 console.log(world,level,lines.length,duration.toFixed(2)+'s');
}
assert.deepEqual(new Set(fs.readdirSync(base)),expected);
assert.equal(seconds.toFixed(2),'77.09');
for(let n=0;n<=13;n++)for(const mode of ['arcade','coop','training','open'])for(const won of [true,false])assert.equal(UTStory.epilogue(n,mode,won),won&&n===13&&/arcade|coop/.test(mode));
assert.equal(eligible('empty',undefined,'arcade'),false);
console.log('Story entry gates, thirteen recordings, captions, timing and lips OK');
