/* Decode one mono Ogg/Opus recording of the game for Node tests. Needs ffmpeg. */
'use strict';
const fs=require('node:fs'),assert=require('node:assert/strict');
const {spawnSync}=require('node:child_process');
module.exports=file=>{
 const head=fs.readFileSync(file).subarray(0,64);
 assert.equal(head.toString('ascii',28,36),'OpusHead');
 assert.equal(head[37],1,'mono');
 const sampleRate=head.readUInt32LE(40);
 const run=spawnSync('ffmpeg',['-v','error','-i',file,'-f','f32le','-ac','1','-ar',String(sampleRate),'-'],{maxBuffer:1<<26});
 assert.ifError(run.error);assert.equal(run.status,0,String(run.stderr));
 return {sampleRate,samples:new Float32Array(new Uint8Array(run.stdout).buffer)};
};
