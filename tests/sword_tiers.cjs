/* Skanderbeg's three upgrade tiers in one command: T1 ninja moves, T2 twin
 * blades, T3 eagle fury, and the thrown blades. Each suite runs in its own
 * process (fresh JIT feedback for the allocation checks). */
'use strict';
const {spawnSync}=require('node:child_process');
const path=require('node:path');
const suites=['sword_ninja.cjs','dual_sword.cjs','fury.cjs','kunai.cjs'];
let failed=0;
for(const name of suites){
 const run=spawnSync(process.execPath,[path.join(__dirname,name)],{cwd:__dirname,encoding:'utf8'});
 const out=(run.stdout||'').trim().split('\n').filter(Boolean).pop()||'';
 if(run.status===0)console.log(out);
 else{
  failed++;
  console.error('FAIL · '+name+'\n'+(run.stdout||'')+(run.stderr||'').split('\n').filter(l=>!/deprecated/.test(l)).join('\n'));
 }
}
if(failed){console.error(failed+' of '+suites.length+' tier suites failed');process.exit(1)}
console.log('OK · sword tiers: '+suites.length+' suites');
