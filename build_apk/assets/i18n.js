/* Lingua dell'interfaccia (docs/ECONOMIA_E_STORIA.md). Il codice scrive in italiano; se il giocatore sceglie
 * albanese o inglese, un osservatore traduce i testi della pagina prima che vengano disegnati.
 * In italiano non c'è alcun osservatore: nessun costo. Le insegne nel mondo 3D restano come sono. */
(function(host){
'use strict';
  const KEY='turno.lingua',LANGS=Object.freeze({it:'Italiano',sq:'Shqip',en:'English'});
  const ATTRS=['aria-label','title','placeholder','alt','aria-valuetext'],SKIP='script,style,textarea,[data-raw]';
  const tables={},plain=s=>s.replace(/[’‘]/g,"'").replace(/\s+/g,' ').trim();
  let lang='it',table=null,cache=new Map(),observer=null;
  const texts=new WeakMap(),marks=new WeakMap(),listeners=new Set();
  try{const v=host.localStorage?.getItem(KEY);if(v in LANGS)lang=v}catch(_){}
  function add(code,words){
    const exact=new Map(),forms=[];
    for(const key in words){
      if(!key.includes('{}')){exact.set(plain(key),words[key]);continue}
      const escaped=plain(key).split('{}').map(s=>s.replace(/[.*+?^${}()|[\]\\]/g,'\\$&'));
      forms.push({size:key.replace(/\{\}/g,'').length,test:new RegExp('^'+escaped.join('(.*?)')+'$'),out:words[key].split('{}')});
    }
    forms.sort((a,b)=>b.size-a.size);
    tables[code]={exact,forms};
    if(code===lang){table=tables[code];cache.clear();watch()}
  }
  const wordy=s=>/[A-Za-zÀ-ÿ]{2}/.test(s);
  function core(s,depth){
    if(!wordy(s))return s;
    const key=plain(s),hit=table.exact.get(key);
    if(hit!==undefined)return hit;
    if(depth<4){
      for(const f of table.forms){
        const m=f.test.exec(key);
        if(m)return f.out.reduce((a,part,i)=>a+(i?piece(m[i],depth+1):'')+part,'');
      }
      for(const mark of [' · ',': ',' / ','\n','. ']){
        const parts=s.split(mark);
        if(parts.length>1){const done=parts.map(p=>piece(p,depth+1));if(done.some((p,i)=>p!==parts[i]))return done.join(mark)}
      }
      // «3 zombie», «Ondata 4»: il numero resta, la parola si traduce.
      const n=/^([+×\d.,%/ ]+)(\D.*)$/.exec(s)||null;
      if(n){const w=core(n[2],depth+1);if(w!==n[2])return n[1]+w}
      const e=/^(.*[^\d\s])(\s+[\d.,%/]+)$/.exec(s);
      if(e){const w=core(e[1],depth+1);if(w!==e[1])return w+e[2]}
    }
    return s;
  }
  function piece(s,depth){const m=/^(\s*)([\s\S]*?)(\s*)$/.exec(s);return m[1]+core(m[2],depth)+m[3]}
  /** Traduce un testo italiano nella lingua scelta; se non lo conosce lo lascia com'è. */
  function t(s){
    if(!table||typeof s!=='string'||!s)return s;
    let out=cache.get(s);
    if(out===undefined){if(cache.size>4000)cache.clear();out=piece(s,0);cache.set(s,out)}
    return out;
  }
  function text(node){
    const old=texts.get(node),now=node.data;
    if(old&&old.out===now&&old.lang===lang)return;
    const src=old&&old.out===now?old.src:now;
    if(!old&&!wordy(src))return;
    if(node.parentElement?.closest(SKIP))return;
    const out=t(src);texts.set(node,{src,out,lang});
    if(out!==now)node.data=out;
  }
  function attributes(el){
    let rec=marks.get(el);
    for(const name of ATTRS){
      const now=el.getAttribute(name);if(now===null)continue;
      const old=rec?.[name];if(old&&old.out===now&&old.lang===lang)continue;
      const src=old&&old.out===now?old.src:now;if(!old&&!wordy(src))continue;
      const out=t(src);rec||marks.set(el,rec={});rec[name]={src,out,lang};
      if(out!==now)el.setAttribute(name,out);
    }
  }
  function walk(root){
    if(root.nodeType===3){text(root);return}
    if(root.nodeType!==1||root.closest?.(SKIP))return;
    attributes(root);
    const it=host.document.createTreeWalker(root,5);
    for(let n=it.nextNode();n;n=it.nextNode())n.nodeType===3?text(n):attributes(n);
  }
  function changed(list){
    for(const m of list){
      if(m.type==='characterData')text(m.target);
      else if(m.type==='attributes')attributes(m.target);
      else for(const n of m.addedNodes)walk(n);
    }
    observer.takeRecords(); // le nostre stesse scritture
  }
  function watch(){
    const doc=host.document,root=doc?.documentElement;
    if(!root||!host.MutationObserver||!doc.createTreeWalker)return;
    observer?.disconnect();observer=null;
    root.lang=lang;walk(root);
    if(lang==='it')return;
    observer=new host.MutationObserver(changed);
    observer.observe(root,{subtree:true,childList:true,characterData:true,attributes:true,attributeFilter:ATTRS});
  }
  function load(code){
    if(code==='it'||tables[code]||!host.document?.createElement)return;
    const s=host.document.createElement('script');s.src='lang-'+code+'.js';s.onerror=()=>console.warn('Lingua non disponibile',code);
    host.document.head.append(s);
  }
  function set(code){
    if(!(code in LANGS)||code===lang)return;
    lang=code;cache.clear();table=tables[code]||null;
    try{host.localStorage?.setItem(KEY,code)}catch(_){}
    if(code==='it'||table)watch();else load(code);
    for(const f of listeners)f(code);
  }
  /** Testo italiano da cui viene ciò che si legge ora in un elemento di solo testo. */
  function source(el){
    const n=el.firstChild;if(lang==='it'||!n||n.nextSibling||n.nodeType!==3)return el.textContent;
    const old=texts.get(n);return old&&old.out===n.data?old.src:n.data;
  }
  const shown=node=>{const r=texts.get(node);return !!r&&r.out===node.data&&r.out!==r.src};
  host.UTLang={source,shown,LANGS,KEY,add,t,set,get lang(){return lang},get ready(){return lang==='it'||!!table},onChange(f){listeners.add(f)}};
  load(lang);
})(typeof window==='undefined'?globalThis:window);
