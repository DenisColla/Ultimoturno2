/* Trial build only (branch claude/samurai-prova, never to be merged): on a
 * fresh install the Samurai is owned and selected, with Lek for every tier. */
(function(){
 'use strict';
 try{
  if(localStorage.getItem('turno.lek')!==null)return;
  localStorage.setItem('turno.lek',JSON.stringify({hero:'samurai',balance:100000000}));
  localStorage.setItem('turno.hero','samurai');
 }catch(e){}
})();
