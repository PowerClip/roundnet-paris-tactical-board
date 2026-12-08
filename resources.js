(()=>{
 const B=window.RoundnetBoard,readOnly=!!window.ORBIT_TACTIC_DOWNLOAD||new URLSearchParams(location.search).has('viewer');
 let currentPayload=null;
 function send(data){if(parent!==window)parent.postMessage(data,location.origin);}
 function panel(){
  document.querySelector('#tactic-resource-tools')?.remove();
  const el=document.createElement('div');el.id='tactic-resource-tools';
  el.innerHTML=readOnly?'<button type="button" data-tactic-export="png">Télécharger l’image PNG</button>':parent!==window?'<span>Ressources du club</span><button type="button" data-tactic-export="image">Enregistrer une image</button><button type="button" data-tactic-export="animation">Enregistrer l’animation</button>':'<button type="button" data-tactic-export="png">Télécharger l’image PNG</button>';
  const dock=document.querySelector('.rally-export-slot');
  if(dock&&!readOnly){el.innerHTML='<strong>Sauvegarder et partager</strong><button type="button" data-tactic-export="animation">Enregistrer dans les ressources</button><button type="button" data-tactic-export="html">Télécharger l’animation HTML</button><small>Fichier à ouvrir dans un navigateur, même hors ligne.</small>';if(parent===window){el.querySelector('[data-tactic-export=animation]').outerHTML='<button type="button" data-tactic-export="png">Télécharger l’image PNG</button>';}dock.append(el);}else document.querySelector('#app').prepend(el);
  if(readOnly){document.querySelector('#wb-stage')?.setAttribute('inert','');document.querySelectorAll('.rally-speed,.rally-scrub-row').forEach(el=>el.hidden=currentPayload?.kind!=='animation');}
 }
 const baseRender=render;render=function(){baseRender();panel()};
 function payload(kind){
  window.OrbitRallyEditor?.finishPreview();
  save();const r=B.range();
  const p={version:1,kind,theme:state.whiteboardTheme||'classic',view:r.size===1000?'full':r.size===300?'detail':'close',board:B.snapshot()};
  if(kind==='animation'){if(!state.rally?.enabled)throw Error('Ouvrez ou créez une animation, puis ajoutez au moins deux étapes.');p.frames=state.rally.frames;}
  return OrbitTactics.validate(p);
 }
 // Export only the court graphics: no editor controls, handles or private app data.
 async function png(){
  const ns='http://www.w3.org/2000/svg',r=B.range(),svg=document.createElementNS(ns,'svg');svg.setAttribute('xmlns',ns);svg.setAttribute('width','1200');svg.setAttribute('height','1200');svg.setAttribute('viewBox',`${r.start} ${r.start} ${r.size} ${r.size}`);
  function copied(node){const clone=node.cloneNode(true),from=[node,...node.querySelectorAll('*')],to=[clone,...clone.querySelectorAll('*')];from.forEach((el,i)=>{const s=getComputedStyle(el);for(const key of ['fill','stroke','stroke-width','stroke-dasharray','opacity','color','font-family','font-size','font-weight','visibility'])to[i].style.setProperty(key,s.getPropertyValue(key));});return clone;}
  for(const sel of ['.wb-ground','.wb-cone-layer','.wb-drawing-layer']){const layer=copied(document.querySelector(sel));while(layer.firstChild)svg.append(layer.firstChild);}
  const snap=B.snapshot(),stageRect=document.querySelector('#wb-stage').getBoundingClientRect(),scale=r.size/stageRect.width;
  for(const t of snap.tokens){
   const g=document.createElementNS(ns,'g');g.setAttribute('transform',`translate(${t.x} ${t.y})`);
   if(t.team==='attack')g.innerHTML='<circle r="5.25" fill="#f7fafc" stroke="#216aa5" stroke-width=".5"/><path d="M-3.8-3.6A5.25 5.25 0 0 1 3.8-3.6L2-2.2H-2Z M-3.8 3.6A5.25 5.25 0 0 0 3.8 3.6L2 2.2H-2Z" fill="#1c79b8"/><text text-anchor="middle" y="1.4" fill="#176ba7" font-family="Arial" font-weight="900" font-size="4">PS</text>';
   else{const original=document.querySelector(`[data-wb-token="${t.id}"] .wb-player-figure`),figure=copied(original),half=t.span*25;figure.setAttribute('x',-half);figure.setAttribute('y',-15);figure.setAttribute('width',half*2);figure.setAttribute('height',30);figure.setAttribute('transform',`rotate(${t.heading||0})`);g.append(figure);const label=document.createElementNS(ns,'text');label.setAttribute('text-anchor','middle');const labelNode=document.querySelector(`[data-wb-token="${t.id}"] > b`),box=labelNode.getBoundingClientRect();label.setAttribute('y',r.start+(box.top-stageRect.top+box.height*.78)*scale-t.y);label.setAttribute('font-size',parseFloat(getComputedStyle(labelNode).fontSize)*scale);label.setAttribute('font-family','Arial');label.setAttribute('fill',state.whiteboardTheme==='outdoor'?'#fff':'#294b80');label.textContent=t.label;g.append(label);}
   svg.append(g);
  }
  for(const a of snap.annotations.filter(a=>a.type==='text')){const text=document.createElementNS(ns,'text');text.setAttribute('x',a.x);text.setAttribute('y',a.y);text.setAttribute('fill',a.color);text.setAttribute('font-family','Arial');text.setAttribute('font-size',16);text.textContent=a.text;svg.append(text);}
  const xml=new XMLSerializer().serializeToString(svg),img=new Image();
  await new Promise((resolve,reject)=>{img.onload=resolve;img.onerror=()=>reject(Error('Impossible de créer l’image.'));img.src='data:image/svg+xml;charset=utf-8,'+encodeURIComponent(xml)});
  const canvas=document.createElement('canvas');canvas.width=canvas.height=1200;canvas.getContext('2d').drawImage(img,0,0);
  const link=document.createElement('a');link.download='orbit-tableau-tactique.png';link.href=canvas.toDataURL('image/png');link.click();
 }
 async function downloadAnimation(){
  const p=payload('animation');
  // Export only this module's assets; browser extensions may inject other scripts.
  const assetUrl=name=>new URL(name,document.baseURI).href;
  const styles=['style.css','orbit.css','identity.css','whiteboard.css','rally.css','standalone.css','club.css'].map(assetUrl);
  const scripts=['fr.js','i18n.js','resource-core.js','bootstrap.js','range-geometry.js','whiteboard.js','rally-geometry.js','rally.js','resources.js'].map(assetUrl);
  const read=async url=>{if(new URL(url).origin!==location.origin)throw Error('Ressource d’export externe non autorisée.');const response=await fetch(url);if(!response.ok)throw Error('Export indisponible. Réessayez avec une connexion.');return response.text();};
  const css=await Promise.all(styles.map(read)),js=await Promise.all(scripts.map(read));
  const safe=JSON.stringify(p).replace(/</g,'\\u003c');
  const html='<!doctype html><html lang="fr"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Orbit · Animation tactique</title>'+css.map(text=>'<style>'+text.replace(/@import\s+(?:url\([^)]*\)|["'][^"']*["'])[^;]*;/gi,'').replace(/<\/style/gi,'<\\/style')+'</style>').join('')+'</head><body><main id="app"></main><div id="toast" role="status"></div><script>window.ORBIT_TACTIC_DOWNLOAD='+safe+';<\/script>'+js.map(text=>'<script>'+text.replace(/<\/script/gi,'<\\/script')+'<\/script>').join('')+'</body></html>';
  const url=URL.createObjectURL(new Blob([html],{type:'text/html;charset=utf-8'})),link=document.createElement('a');link.href=url;link.download='orbit-animation.html';link.click();setTimeout(()=>URL.revokeObjectURL(url),30000);toast('Animation téléchargée : ouvrez le fichier HTML dans un navigateur.');
 }
 document.addEventListener('click',async e=>{const b=e.target.closest('[data-tactic-export]');if(!b)return;b.disabled=true;try{if(b.dataset.tacticExport==='png')await png();else if(b.dataset.tacticExport==='html')await downloadAnimation();else send({type:'orbit-tactic-save',payload:payload(b.dataset.tacticExport)});}catch(error){toast(error.message)}finally{b.disabled=false}});
 function loadPayload(raw){
  try{currentPayload=OrbitTactics.validate(raw);state={whiteboardTheme:currentPayload.theme,whiteboard:currentPayload.board,rally:currentPayload.kind==='animation'?{enabled:true,frames:currentPayload.frames,active:0,speed:1,ghost:false,loop:false}:{enabled:false,frames:[]}};B.load(currentPayload.kind==='animation'?currentPayload.frames[0].board:currentPayload.board);B.setView(currentPayload.view);render();}catch(error){document.querySelector('#app').textContent=error.message;}
 }
 window.addEventListener('message',e=>{
  if(e.origin!==location.origin||e.source!==parent||parent===window)return;
  if(e.data?.type==='orbit-tactic-request-ready'){send({type:'orbit-tactic-ready'});return;}
  if(e.data?.type!=='orbit-tactic-load'||!readOnly)return;
  loadPayload(e.data.payload);
 });
 if(readOnly)document.body.classList.add('tactic-readonly');
 if(window.ORBIT_TACTIC_DOWNLOAD)loadPayload(window.ORBIT_TACTIC_DOWNLOAD);
 panel();send({type:'orbit-tactic-ready'});
})();
