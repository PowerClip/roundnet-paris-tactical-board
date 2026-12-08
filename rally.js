/* Coach-authored snapshots, isolated playback, and optional curved movement paths. */
(() => {
  const B=window.RoundnetBoard,G=window.RoundnetRally,copy=x=>JSON.parse(JSON.stringify(x));
  const tr=s=>window.DemoI18n?.language==='fr'?({Play:'Lire',Pause:'Pause',Speed:'Vitesse',Set:'Passe haute','New point':'Nouveau point','Resume animation':'Reprendre l’animation'}[s]||window.DemoI18n.translate(s)):s;
  const h=s=>esc(tr(s)),stepName=i=>`${tr('Step')} ${i+1}`;
  let playing=false,preview=false,time=0,raf=0,last=0,pathMode=false,pathDrag=null,structuralUndo=[];
  const actions=['None','Serve','Pass','Set','Hit','Bounce'];
  function rally(){
    if(!state.rally||!Array.isArray(state.rally.frames))state.rally={enabled:false,frames:[],active:0,speed:1,loop:false,ghost:true};
    const r=state.rally;r.active=Math.max(0,Math.min(r.frames.length-1,r.active||0));return r;
  }
  const frame=()=>rally().frames[rally().active];
  const snapshot=()=>({board:B.snapshot(),caption:'',action:'None',duration:1.5,paths:{}});
  function capture(){const r=rally();if(r.enabled&&frame()&&!preview&&document.querySelector('#wb-stage'))frame().board=B.snapshot();}
  const baseSave=save;
  save=function(){capture();baseSave();queueMicrotask(updateStrip);};
  function stash(){structuralUndo.push(copy(rally()));if(structuralUndo.length>20)structuralUndo.shift();}
  function miniature(f){return `<svg viewBox="0 0 1000 1000" aria-hidden="true"><circle cx="500" cy="500" r="425" fill="#e5eeea" stroke="#9caeb8" stroke-width="12"/><circle cx="500" cy="500" r="130" fill="none" stroke="#438775" stroke-dasharray="30 20" stroke-width="10"/><circle cx="500" cy="500" r="50" fill="none" stroke="#b65d40" stroke-width="7"/><circle cx="500" cy="500" r="25" fill="#283d48"/>${f.board.tokens.map(t=>`<circle cx="${t.x}" cy="${t.y}" r="${['a','b'].includes(t.team)?28:19}" fill="${{a:'#294b80',b:'#ad573e',ball:'#247cc0',attack:'#247cc0'}[t.team]}" stroke="#fffdf7" stroke-width="7"/>`).join('')}</svg>`;}
  function strip(){const r=rally();return r.frames.map((f,i)=>`<button class="rally-step" data-rally-step="${i}" aria-label="${esc(stepName(i))}" aria-pressed="${i===r.active}">${miniature(f)}<b>${esc(stepName(i))}</b><small>${h(f.action||'None')}</small>${f.caption?`<span data-i18n-skip>${esc(f.caption)}</span>`:''}</button>`).join('');}
  function panel(){const r=rally();
    if(!r.enabled)return `<div class="rally-intro" data-i18n-skip><div><b>${h('Animate a point')}</b><p>${h('Arrange the court, add steps, then bring the rally to life.')}</p></div><button class="rally-primary" data-rally="start">${h(r.frames.length?'Resume animation':'Create animation')}</button></div>`;
    const total=G.total(r.frames);
    return `<div class="rally-transport" data-i18n-skip><div class="rally-transport-row"><b>${h('Rally animator')}</b><button class="rally-primary" data-rally="play" ${r.frames.length<2?'disabled':''}>${h(playing?'Pause':'Play')}</button><button data-rally="stop" ${!preview?'disabled':''}>${h('Back to editing')}</button><label class="rally-speed">${h('Speed')}<select id="rally-speed" aria-label="${h('Playback speed')}">${[.25,.5,1,1.5,2].map(n=>`<option value="${n}" ${Number(r.speed)===n?'selected':''}>${n}×</option>`).join('')}</select></label><button data-rally="loop" aria-pressed="${!!r.loop}">${h('Loop')}</button></div><div class="rally-scrub-row"><label class="wb-sr" for="rally-scrub">${h('Rally timeline')}</label><input id="rally-scrub" type="range" min="0" max="${total||1}" step=".01" value="${time}" ${r.frames.length<2?'disabled':''}><output id="rally-time">${time.toFixed(1)} / ${total.toFixed(1)} s</output></div><div class="rally-now"><span id="rally-playing-step">${esc(stepName(r.active))}</span><span id="rally-playing-caption" data-i18n-skip>${esc(frame()?.caption||'')}</span></div></div>`;
  }
  function editor(){const r=rally(),f=frame();if(!r.enabled||!f)return '';
    return `<div class="rally-editor" data-i18n-skip><div class="rally-step-heading"><strong>Étapes <span>${r.frames.length}/40</span></strong><div class="rally-edit-tools rally-step-actions"><button class="rally-primary" data-rally="add" ${preview||r.frames.length>=40?'disabled':''}>+ ${h('Add step')}</button><button data-rally="delete" ${preview||r.frames.length<2?'disabled':''}>${h('Delete step')}</button></div></div><div class="rally-instructions">${h('Add a step, then move the markers. Each step saves automatically.')}</div><div class="rally-strip" role="group" aria-label="${h('Rally steps')}">${strip()}</div><fieldset class="rally-fields" ${preview?'disabled':''}><legend>${esc(stepName(r.active))} · ${h('Edit step')}</legend><label>${h('Caption')}<input id="rally-caption" maxlength="160" value="${esc(f.caption||'')}" placeholder="${h('e.g. Cover the short angle')}" data-i18n-skip></label><label>${h('Ball action')}<select id="rally-action">${actions.map(a=>`<option ${a===(f.action||'None')?'selected':''}>${h(a)}</option>`).join('')}</select></label><label>${h('Time to this step')}<select id="rally-duration" ${r.active===0?'disabled':''}>${[.5,1,1.5,2,3,4,6].map(n=>`<option value="${n}" ${G.duration(f)===n?'selected':''}>${n} s</option>`).join('')}</select></label></fieldset><details class="rally-options" ${pathMode?'open':''}><summary>Options d’étape</summary><div class="rally-edit-tools"><button data-rally="ghost" aria-pressed="${r.ghost!==false}" ${preview?'disabled':''}>${h('Previous positions')}</button><button data-rally="path" aria-pressed="${pathMode}" ${preview||r.active===0?'disabled':''}>${h('Curve movement')}</button><button data-rally="straight" ${preview||!f.paths?.[B.selected()]?'disabled':''}>${h('Straighten path')}</button><button data-rally="earlier" ${preview||r.active===0?'disabled':''}>← ${h('Earlier')}</button><button data-rally="later" ${preview||r.active===r.frames.length-1?'disabled':''}>${h('Later')} →</button><button data-rally="undo" ${preview||!structuralUndo.length?'disabled':''}>${h('Undo step change')}</button><button data-rally="new" ${preview?'disabled':''}>${h('New point')}</button></div><p class="rally-path-help" ${!pathMode?'hidden':''}>${h('Select a moving player or ball, then drag the diamond to curve its path. Arrow keys also move the diamond.')}</p></details><p class="rally-storage">${h('Saved in this browser. Playback does not change your steps.')}</p></div>`;
  }
  const readOnly=()=>typeof tacticReadOnly!=='undefined'&&tacticReadOnly;
  function focusMode(enabled){document.body.classList.toggle('rally-workspace',enabled&&!readOnly());if(parent!==window&&!readOnly())parent.postMessage({type:'orbit-tactic-focus',enabled:!!enabled},location.origin);}
  function mount(){
    const stage=document.querySelector('#wb-stage');
    if(!stage){halt();B.clearPreview();preview=false;focusMode(false);return;}
    const enabled=rally().enabled;focusMode(enabled);
    if(enabled&&!preview)time=rally().frames.slice(1,rally().active+1).reduce((s,f)=>s+G.duration(f),0);
    const sheet=stage.closest('.wb-sheet'),layout=sheet.closest('.wb-layout');
    // Restore the actual role controls before rebuilding the dock: their handlers stay shared.
    const oldTeam=layout.querySelector('.rally-dock .wb-team-controls');if(oldTeam)document.querySelector('.wb-tools-inner').prepend(oldTeam);
    const oldRange=layout.querySelector('.rally-dock .wb-range-controls');if(oldRange)document.querySelector('.wb-tools-inner').append(oldRange);
    const exports=layout.querySelector('#tactic-resource-tools');if(exports)document.querySelector('#app').prepend(exports);
    layout.querySelector('.rally-dock')?.remove();
    sheet.querySelectorAll('.rally-intro,.rally-transport,.rally-editor').forEach(e=>e.remove());
    if(enabled&&!readOnly()){
      layout.insertAdjacentHTML('beforeend',`<aside class="rally-dock" aria-label="Studio animation"><header class="rally-dock-header"><div><small>TABLEAU TACTIQUE</small><h2>Studio animation</h2></div><button data-rally="close" aria-label="Quitter le mode animation">Terminer</button></header><div class="rally-dock-scroll">${panel()}<div class="rally-role-slot"></div>${editor()}</div><div class="rally-export-slot"></div></aside>`);
      const team=document.querySelector('#wb-tools .wb-team-controls');if(team)layout.querySelector('.rally-role-slot').append(team);
      const range=document.querySelector('#wb-tools .wb-range-controls');if(range)layout.querySelector('.rally-role-slot').append(range);
      if(exports)layout.querySelector('.rally-export-slot').append(exports);
    }else{sheet.querySelector('.wb-drawing-tools').insertAdjacentHTML('beforebegin',panel());stage.insertAdjacentHTML('afterend',editor());}
    lock();drawPaths();syncTransport();
    const list=layout.querySelector('.rally-strip'),active=list?.querySelector(`[data-rally-step="${rally().active}"]`);if(list&&active){list.scrollLeft=Math.max(0,active.offsetLeft-list.offsetLeft-list.clientWidth+active.offsetWidth+8);list.scrollTop=Math.max(0,active.offsetTop-list.offsetTop-list.clientHeight+active.offsetHeight+8);}
  }
  const baseRender=render;render=function(){baseRender();mount();};
  function updateStrip(){const el=document.querySelector('.rally-strip');if(el&&!preview){const x=el.scrollLeft,y=el.scrollTop;el.innerHTML=strip();el.scrollLeft=x;el.scrollTop=y;}}
  function lock(){
    const stage=document.querySelector('#wb-stage');if(!stage)return;
    stage.classList.toggle('rally-preview',preview);
    document.querySelector('#wb-tools').inert=preview;
    document.querySelector('.wb-drawing-tools').inert=preview;
    stage.inert=preview;
    document.querySelector('.rally-fields')?.toggleAttribute('disabled',preview);
    const role=document.querySelector('.rally-role-slot');if(role)role.inert=preview;
  }
  function syncTransport(){
    const r=rally();if(!r.enabled)return;const loc=G.locate(r.frames,time),i=preview?(loc.progress===0?loc.from:loc.to):r.active,f=r.frames[i];
    const slider=document.querySelector('#rally-scrub');if(slider){slider.max=G.total(r.frames)||1;slider.value=time;}
    const output=document.querySelector('#rally-time');if(output)output.textContent=`${time.toFixed(1)} / ${G.total(r.frames).toFixed(1)} s`;
    const label=document.querySelector('#rally-playing-step');if(label)label.textContent=stepName(i)+(f?.action&&f.action!=='None'?` · ${tr(f.action)}`:'');
    const caption=document.querySelector('#rally-playing-caption');if(caption)caption.textContent=f?.caption||'';
    document.querySelectorAll('[data-rally-step]').forEach(el=>{el.classList.toggle('rally-current',+el.dataset.rallyStep===i);el.setAttribute('aria-pressed',String(+el.dataset.rallyStep===i));});
    const play=document.querySelector('[data-rally="play"]');if(play)play.textContent=tr(playing?'Pause':'Play');
  }
  function halt(){playing=false;cancelAnimationFrame(raf);raf=0;last=0;}
  function selectStep(i){halt();capture();preview=false;B.clearPreview();const r=rally();r.active=Math.max(0,Math.min(r.frames.length-1,i));time=r.frames.slice(1,r.active+1).reduce((s,f)=>s+G.duration(f),0);B.load(frame().board);save();render();}
  function showPreview(){const sampled=G.sample(rally().frames,time);B.preview(sampled.board);syncTransport();}
  function tick(now){
    if(!playing||!document.querySelector('#wb-stage')){halt();B.clearPreview();preview=false;return;}
    if(last)time+=(now-last)/1000*(Number(rally().speed)||1);last=now;
    const total=G.total(rally().frames);
    if(time>=total){if(rally().loop)time=time%total;else{time=total;halt();}}
    showPreview();if(playing)raf=requestAnimationFrame(tick);
  }
  function startPlay(){
    if(rally().frames.length<2)return;
    if(playing){halt();syncTransport();return;}
    if(!preview){capture();baseSave();time=0;preview=true;pathMode=false;}
    if(time>=G.total(rally().frames))time=0;
    playing=true;last=0;showPreview();render();raf=requestAnimationFrame(tick);
  }
  function pathPair(){const r=rally();if(!r.enabled||r.active===0||preview)return null;
    const id=B.selected(),a=r.frames[r.active-1].board.tokens.find(t=>t.id===id),b=B.snapshot().tokens.find(t=>t.id===id);
    return a&&b&&Math.hypot(a.x-b.x,a.y-b.y)>.1?{a,b,id}:null;
  }
  function drawPaths(){
    const stage=document.querySelector('#wb-stage');if(!stage)return;
    stage.querySelector('.rally-ghosts')?.remove();
    const r=rally();if(!r.enabled||preview||r.active===0){stage.querySelector('.rally-path-handle')?.remove();return;}
    const box=B.range(),prev=r.frames[r.active-1].board;
    const ghosts=r.ghost!==false?prev.tokens.map(t=>`<g opacity=".28"><circle cx="${t.x}" cy="${t.y}" r="${['a','b'].includes(t.team)?13:6}" fill="none" stroke="${t.team==='b'?'#ad573e':'#294b80'}" stroke-width="2" stroke-dasharray="3 3"/><text x="${t.x}" y="${t.y+24}" text-anchor="middle" font-size="12" fill="#294b80">${esc(t.label)}</text></g>`).join(''):'';
    const pair=pathMode?pathPair():null,mid=pair?(frame().paths?.[pair.id]||{x:(pair.a.x+pair.b.x)/2,y:(pair.a.y+pair.b.y)/2}):null,c=pair?G.control(pair.a,pair.b,mid):null;
    stage.insertAdjacentHTML('beforeend',`<svg class="rally-ghosts" viewBox="${box.start} ${box.start} ${box.size} ${box.size}" aria-hidden="true">${ghosts}${pair?`<path d="M${pair.a.x} ${pair.a.y}Q${c.x} ${c.y} ${pair.b.x} ${pair.b.y}" fill="none" stroke="#8256b8" stroke-width="2" stroke-dasharray="6 4"/>`:''}</svg>`);
    let handle=stage.querySelector('.rally-path-handle');
    if(!pair){handle?.remove();const straight=document.querySelector('[data-rally="straight"]');if(straight)straight.disabled=true;return;}
    if(!handle){stage.insertAdjacentHTML('beforeend',`<button type="button" class="rally-path-handle" aria-label="${h('Curve midpoint')}"><span>◆</span></button>`);handle=stage.querySelector('.rally-path-handle');}
    handle.style.left=(mid.x-box.start)/box.size*100+'%';handle.style.top=(mid.y-box.start)/box.size*100+'%';
    const straight=document.querySelector('[data-rally="straight"]');if(straight)straight.disabled=!frame().paths?.[pair.id];
  }
  window.addEventListener('roundnet-board-sync',drawPaths);
  document.addEventListener('click',e=>{
    const step=e.target.closest('[data-rally-step]');if(step){selectStep(+step.dataset.rallyStep);return;}
    const button=e.target.closest('[data-rally]');if(!button||button.disabled)return;const action=button.dataset.rally,r=rally();
    if(action==='play'){startPlay();return;}
    if(action==='stop'){selectStep(r.active);return;}
    if(action==='loop'){r.loop=!r.loop;baseSave();button.setAttribute('aria-pressed',String(r.loop));return;}
    if(action==='close'){halt();if(preview){B.clearPreview();preview=false;B.load(frame().board);}else capture();r.enabled=false;pathMode=false;baseSave();render();return;}
    if(action==='start'){r.enabled=true;if(!r.frames.length){r.frames=[snapshot()];r.active=0;}else B.load(frame().board);B.prepareAnimation();baseSave();render();return;}
    if(preview)return;
    capture();
    if(action==='new'){stash();r.frames=[snapshot()];r.active=0;time=0;pathMode=false;baseSave();render();return;}
    if(action==='add'){if(r.frames.length>=40)return;stash();const next=snapshot();r.frames.splice(r.active+1,0,next);selectStep(r.active+1);return;}
    if(action==='delete'){if(r.frames.length<2)return;stash();r.frames.splice(r.active,1);r.active=Math.min(r.active,r.frames.length-1);B.load(frame().board);baseSave();render();return;}
    if(action==='earlier'||action==='later'){const to=r.active+(action==='earlier'?-1:1);if(to<0||to>=r.frames.length)return;stash();[r.frames[to],r.frames[r.active]]=[r.frames[r.active],r.frames[to]];r.active=to;B.load(frame().board);baseSave();render();return;}
    if(action==='undo'){const prior=structuralUndo.pop();if(prior){state.rally=prior;B.load(frame().board);baseSave();render();}return;}
    if(action==='ghost')r.ghost=!r.ghost;
    if(action==='path')pathMode=!pathMode;
    if(action==='straight'){stash();delete frame().paths[B.selected()];}
    save();mount();
  });
  document.addEventListener('input',e=>{
    if(e.target.id==='rally-caption'&&!preview){frame().caption=e.target.value;save();syncTransport();}
    if(e.target.id==='rally-scrub'){halt();if(!preview){capture();baseSave();preview=true;pathMode=false;}time=+e.target.value;showPreview();lock();document.querySelectorAll('.rally-edit-tools button:not([data-rally="close"]),[data-rally="add"]').forEach(el=>el.disabled=true);const stop=document.querySelector('[data-rally="stop"]');if(stop)stop.disabled=false;}
  });
  document.addEventListener('change',e=>{
    if(e.target.id==='rally-speed'){rally().speed=+e.target.value;baseSave();}
    if(e.target.id==='rally-action'&&!preview){frame().action=actions[e.target.selectedIndex];save();syncTransport();}
    if(e.target.id==='rally-duration'&&!preview){frame().duration=+e.target.value;time=rally().frames.slice(1,rally().active+1).reduce((s,f)=>s+G.duration(f),0);save();syncTransport();}
  });
  function pathPosition(e){const rect=pathDrag.rect,b=pathDrag.box;return {x:Math.max(25,Math.min(975,b.start+(e.clientX-rect.left)/rect.width*b.size)),y:Math.max(25,Math.min(975,b.start+(e.clientY-rect.top)/rect.height*b.size))};}
  document.addEventListener('pointerdown',e=>{
    const handle=e.target.closest('.rally-path-handle');if(!handle||e.button!==0)return;const pair=pathPair();if(!pair)return;
    e.preventDefault();e.stopImmediatePropagation();stash();pathDrag={id:pair.id,pointer:e.pointerId,handle,box:B.range(),rect:document.querySelector('#wb-stage').getBoundingClientRect(),prior:copy(frame().paths||{})};handle.setPointerCapture(e.pointerId);handle.focus({preventScroll:true});
  },true);
  document.addEventListener('pointermove',e=>{if(!pathDrag||e.pointerId!==pathDrag.pointer)return;e.preventDefault();e.stopImmediatePropagation();frame().paths||={};frame().paths[pathDrag.id]=pathPosition(e);drawPaths();},{capture:true,passive:false});
  function finishPath(e){if(!pathDrag||e.pointerId!==pathDrag.pointer)return;e.stopImmediatePropagation();const d=pathDrag;pathDrag=null;if(e.type==='pointercancel')frame().paths=d.prior;save();if(d.handle.hasPointerCapture(e.pointerId))d.handle.releasePointerCapture(e.pointerId);drawPaths();}
  document.addEventListener('pointerup',finishPath,true);document.addEventListener('pointercancel',finishPath,true);
  document.addEventListener('keydown',e=>{if(!e.target.closest('.rally-path-handle'))return;const pair=pathPair();if(!pair)return;const step=e.shiftKey?25:5,delta={ArrowLeft:[-step,0],ArrowRight:[step,0],ArrowUp:[0,-step],ArrowDown:[0,step]}[e.key];if(!delta)return;e.preventDefault();e.stopImmediatePropagation();if(!e.repeat)stash();const mid=frame().paths?.[pair.id]||{x:(pair.a.x+pair.b.x)/2,y:(pair.a.y+pair.b.y)/2};frame().paths||={};frame().paths[pair.id]={x:Math.max(25,Math.min(975,mid.x+delta[0])),y:Math.max(25,Math.min(975,mid.y+delta[1]))};save();drawPaths();},true);
  // Never write a transient playback position when leaving the board.
  document.addEventListener('click',e=>{if(preview&&e.target.closest('[data-nav],[data-wb-mode],[data-role]')){halt();B.clearPreview();preview=false;}},true);
  window.addEventListener('pagehide',()=>{halt();B.clearPreview();preview=false;});
  window.OrbitRallyEditor={finishPreview(){if(preview)selectStep(rally().active);else capture();},isPreview:()=>preview};
  mount();
})();
