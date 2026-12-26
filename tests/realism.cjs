/* Oggetti a moduli che cadono a pezzi, acqua delle fogne, volanti e tastiere. */
'use strict';
const assert=require('node:assert/strict');
const T=global.THREE=require('../build_apk/assets/three.js');
T.TextureLoader.prototype.load=()=>new T.Texture();
for(const f of ['prop-kit','stages','satire-props','parliament','worlds','hands'])require('../build_apk/assets/'+f+'.js');
const kinds=['house','house','house','ship','ship','ship','office','office','office','parliament','parliament','parliament','parliament'];
const make=level=>global.UTWorlds?.create?global.UTWorlds.create(kinds[level-1],new T.Scene(),{level}):global.ArcWorlds.create(kinds[level-1],new T.Scene(),{level});
const out=()=>({propBreaks:[],cells:[],glass:[]});
module.exports={make,out};
