// Court geometry is in centimetre-like drawing units: 50 units = 1 metre.
// IRF July 2026 §1.2: boundary r=8.5 m, service r=2.6 m, no-hit r=1 m.
(() => {
  const guidedCourt = court;
  const clone = x => JSON.parse(JSON.stringify(x));
  const initial = () => ({tokens:[
    {id:'a1',label:'A1',team:'a',x:500,y:340},
    {id:'a2',label:'A2',team:'a',x:340,y:500},
    {id:'b1',label:'B1',team:'b',x:500,y:660},
    {id:'b2',label:'B2',team:'b',x:660,y:500},
    {id:'attack-ball',label:'PS',team:'attack',x:500,y:480}
  ],attackingTeam:'a',nextBall:2,annotations:[],nextAnnotation:1});
  let previewBoard=null;
  let selected='a1', zoom=true, mode='free', drag=null, history=[];
  let tool='move', ink='#294b80', annotationId=null, draft='', gesture=null;
  const valid=b=>b&&Array.isArray(b.tokens)&&b.tokens.length>=4&&['a1','a2','b1','b2'].every(id=>b.tokens.some(t=>t.id===id))&&b.tokens.every(t=>typeof t.id==='string'&&typeof t.label==='string'&&['a','b','ball','attack'].includes(t.team)&&Number.isFinite(t.x)&&Number.isFinite(t.y)&&t.x>=25&&t.x<=975&&t.y>=25&&t.y<=975)&&Number.isInteger(b.nextBall)&&b.nextBall>0;
  // Keep one movable ball. Migrate old boards and animation paths without
  // moving the attack marker or changing player positions and annotations.
  function singleBall(b,paths){
    const balls=b.tokens.filter(t=>['attack','ball'].includes(t.team));
    if(balls.length===1&&balls[0].id==='attack-ball'&&balls[0].team==='attack'&&balls[0].label==='PS')return;
    const previous=b.tokens.find(t=>t.team==='attack')||b.tokens.find(t=>t.team==='ball');
    const ball=previous?{...previous,id:'attack-ball',label:'PS',team:'attack'}:{id:'attack-ball',label:'PS',team:'attack',x:500,y:480};
    if(paths&&previous&&previous.id!=='attack-ball'&&paths[previous.id])paths['attack-ball']=clone(paths[previous.id]);
    b.tokens=[...b.tokens.filter(t=>!['ball','attack'].includes(t.team)),ball];
  }
  for(const frame of state.rally?.frames||[])if(valid(frame.board))singleBall(frame.board,frame.paths);
  function board(){if(!previewBoard&&!valid(state.whiteboard))state.whiteboard=initial();const b=previewBoard||state.whiteboard;singleBall(b);if(!Array.isArray(b.annotations))b.annotations=[];if(!Number.isInteger(b.nextAnnotation))b.nextAnnotation=1;
    if(!['a','b'].includes(b.attackingTeam))b.attackingTeam='a';
    for(const t of b.tokens)if(t.team==='a'||t.team==='b'){
      if(!Number.isFinite(t.lean)||(!t.leanCalibrationVersion&&Math.abs(t.lean-.25)<1e-9))t.lean=.5;
      t.leanCalibrationVersion=2;
      if(!['auto','defense','pass','serve'].includes(t.pose))t.pose='auto';
      t.services=RoundnetGeometry.serviceChoices(t.services);
      t.serviceAngles=RoundnetGeometry.serviceAngles(t.serviceAngles);
      if(!['left','right'].includes(t.serviceHand))t.serviceHand='right';
      if(typeof t.autoFaceNet!=='boolean')t.autoFaceNet=true;
      if(!Number.isFinite(t.heading))t.heading=0;
      if(t.autoFaceNet&&Math.hypot(500-t.x,500-t.y)>.001)t.heading=(Math.atan2(500-t.y,500-t.x)*180/Math.PI+450)%360;
    }
    for(const t of b.tokens)if((t.team==='a'||t.team==='b')&&!Number.isFinite(t.span))t.span=1.8;
    const servers=b.tokens.filter(t=>t.pose==='serve');for(const other of servers.slice(1))other.pose='auto';
    if(servers[0]){const ball=b.tokens.find(t=>t.team==='attack');Object.assign(ball,RoundnetGeometry.heldBall(servers[0]));}
    if(!b.attack)b.attack={};for(const [key,value] of Object.entries({player:'a1',fan:120,length:6,offReach:12,heatRadius:2.6,visible:true,display:'difficulty'}))if(b.attack[key]===undefined)b.attack[key]=value;return b}
  const range=()=>{if(zoom==='detail')return {start:350,size:300};if(zoom)return {start:250,size:500};return {start:0,size:1000}};
  const current=()=>board().tokens.find(t=>t.id===selected)||board().tokens[0];
  const name=t=>['attack','ball'].includes(t.team)?'Balle':t.label;
  const translated=s=>window.DemoI18n?.language==='fr'?window.DemoI18n.translate(s):s;
  const metric=()=>window.DemoI18n?.language==='fr';
  const distanceValue=metres=>metric()?metres:metres/.3048;
  const courtDistanceText=(metres,digits=1)=>new Intl.NumberFormat(metric()?'fr-FR':'en-GB',{maximumFractionDigits:digits}).format(distanceValue(metres))+(metric()?' m':' ft');
  const distanceText=(metres,digits=1)=>metric()?courtDistanceText(metres,digits):new Intl.NumberFormat('en-GB',{maximumFractionDigits:1}).format(metres*100)+' cm / '+new Intl.NumberFormat('en-GB',{maximumFractionDigits:2}).format(metres/.3048)+' ft';

  // Lateral lean is extra hand travel, not arm length or a step/lunge.
  // Ease out the extension between 1.4 m and the 1 m no-hit radius.
  // Quintic easing has zero first/second derivatives at both ends.
  function leanFactor(t){
    const x=Math.max(0,Math.min(1,(Math.hypot(500-t.x,500-t.y)-50)/20));
    return x*x*x*(x*(x*6-15)+10);
  }
  function leanReach(t){return Math.max(0,t.lean||0)*leanFactor(t)}
  const isAttacker=t=>t.team===(board().attackingTeam||'a');
  const posture=t=>t.pose&&t.pose!=='auto'?t.pose:isAttacker(t)?'attack':'defense';
  const server=()=>board().tokens.find(t=>t.pose==='serve');
  function releaseBall(){const t=server();if(t)t.pose='auto'}
  function blockingPose(t){
    if(posture(t)==='pass')return {amount:1,half:t.span*25,elbow:[24,-15],hand:[7,-28],depth:31,key:'pass:'+t.span};
    if(posture(t)==='serve')return {amount:1,half:t.span*25,elbow:[31,-5],hand:[36,-20],depth:23,key:'serve:'+t.span};
    if(posture(t)==='attack')return {amount:1,half:t.span*25,elbow:[21,-7],hand:[17,-21],depth:24,key:'attack:'+t.span};
    const d=Math.hypot(500-t.x,500-t.y),heading=(t.heading||0)*Math.PI/180;
    const facing=d>.001?((500-t.x)*Math.sin(heading)-(500-t.y)*Math.cos(heading))/d:1;
    const ease=x=>{x=Math.max(0,Math.min(1,x));return x*x*(3-2*x)};
    const amount=ease((55-d)/25)*ease((facing-.25)/.55);
    const half=t.span*25,length=Math.max(1,half-18),segment=length/2;
    // Follow a circle concentric with the rim through the shoulder. Rotate the
    // two arm segments progressively instead of pulling the hands inward.
    const radius=Math.hypot(18,d),start=Math.atan2(d,18);
    const step=2*Math.asin(Math.min(.99,segment/(2*radius)));
    const upper=(start-step/2-Math.PI/2)*amount;
    const lower=(start-1.5*step-Math.PI/2)*amount;
    const elbow=[18+segment*Math.cos(upper),segment*Math.sin(upper)];
    const hand=[elbow[0]+segment*Math.cos(lower),elbow[1]+segment*Math.sin(lower)];
    const depth=Math.max(15,-hand[1]+3);
    return {amount,half,hand,elbow,depth,key:[t.span,leanReach(t),d.toFixed(2),amount.toFixed(4),...elbow.map(v=>v.toFixed(3)),...hand.map(v=>v.toFixed(3))].join(':')};
  }

  function reachGuide(t,pose){
    const half=pose.hand[0],extra=leanReach(t)*50;
    const distance=Math.hypot(500-t.x,500-t.y);
    // A shallow forward arc follows the set's curvature. Near the set, ease
    // into the blocking-arm curve while keeping the guide just ahead of it.
    // Curvature decreases continuously with distance, approaching a straight
    // guide for deep defenders instead of holding a fixed near-net radius.
    const radius=pose.half*1.5+distance*distance/90;
    const bend=(1-pose.amount)/(2*radius)-pose.hand[1]/(half*half);
    const y=x=>-4-bend*x*x;
    const path=(a,b)=>`M${a} ${y(a)}Q${(a+b)/2} ${-4-bend*a*b} ${b} ${y(b)}`;
    return {half,extra,path,depth:Math.max(15,-y(half+extra))};
  }
  function labelOffset(t,r){if(posture(t)!=='defense')return `calc(${26/r.size*100}cqw + 12px)`;const a=(t.heading||0)*Math.PI/180,y=(Math.abs(Math.sin(a))*(t.span*25+leanReach(t)*50)+Math.abs(Math.cos(a))*reachGuide(t,blockingPose(t)).depth)/r.size*100;return t.id===selected?`max(calc(${y}cqw + 7px),calc(${-Math.cos(a)*15/r.size*100}cqw + ${-Math.cos(a)*34+22}px))`:`calc(${y}cqw + 7px)`}
  function remember(){history.push(clone(board()));if(history.length>40)history.shift()}
  // Small top-down versions of the two Roundnet Paris shirts supplied by the club.
  // Keep the artwork inside each silhouette so it follows every arm posture,
  // rotation, animation frame and exported image without external image assets.
  function jersey(t){
    const shape='M-4-5Q-9-6-13-4L-19-3-18 4-12 3-9 8Q0 11 9 8L12 3 18 4 19-3 13-4Q9-6 4-5Z';
    const clip='wb-shirt-'+t.id,white=t.team==='a';
    const artwork=white?`
      <path d="M-21-1Q-13-4-10 1T-2 6Q6 4 12 0T22-2V12H-22Z" fill="#064b91"/>
      <path d="M-21 1Q-12-2-10 3T1 7Q9 1 21 0" fill="none" stroke="#008bd2" stroke-width="2.3"/>
      <path d="M-22 4Q-13 0-9 6T2 9Q10 4 22 2" fill="none" stroke="#f2168a" stroke-width="2.4"/>
      <path d="M-17 7Q-10 3-5 9M7 9Q13 3 20 5" fill="none" stroke="#ee6545" stroke-width="1.5"/>
      <path d="M-12-4Q-9-2-10 0L-7 5Q-2 7 4 5L9 1 11-4Z" fill="#fcfcf7"/>
      <path d="M-12-3Q-10-1-11 1M12-3Q10-1 11 1" fill="none" stroke="#1066ae" stroke-width=".8"/>
      <path d="M-19 2L-13 2M13 2L19 2" stroke="#ef2785" stroke-width="1"/>
    `:`
      ${['#154eac','#2145a3','#303d99','#49328d','#68287f','#8a2076','#ad186b','#d01560','#ed1754'].map((color,i)=>`<rect x="-22" y="${-4+i*1.6}" width="44" height="1.8" fill="${color}"/>`).join('')}
      <g fill="none" stroke="#aac3f1" stroke-width=".28" opacity=".65">${Array.from({length:10},(_,i)=>{const x=-23+i*5;return `<path d="M${x}-7C${x+8}-3 ${x-5} 0 ${x+2} 4S${x+5} 8 ${x+1} 12M${x+1}-7C${x+9}-3 ${x-4} 0 ${x+3} 4S${x+6} 8 ${x+2} 12"/>`}).join('')}</g>
      <path d="M-19 3L-13 3M13 3L19 3" stroke="#f42a6a" stroke-width="1"/>
    `;
    return `<g class="wb-jersey" data-kit="${white?'paris-white':'paris-gradient'}"><defs><clipPath id="${clip}"><path d="${shape}"/></clipPath></defs><path d="${shape}" fill="${white?'#fcfcf7':'#154eac'}"/><g clip-path="url(#${clip})">${artwork}</g><path d="${shape}" fill="none" stroke="#203655" stroke-width=".6"/><path d="M-4-5Q0 0 4-5" fill="none" stroke="${white?'#135ba5':'#112e68'}" stroke-width="1.6"/><text x="0" y="4.4" text-anchor="middle" fill="${white?'#df167d':'#ffffff'}" stroke="${white?'#ffffff':'#263b8d'}" stroke-width=".25" paint-order="stroke" font-family="Arial,sans-serif" font-weight="800" font-size="6.5">${t.id.endsWith('2')?'2':'1'}</text></g>`;
  }
  function person(t){
    const pose=blockingPose(t),half=pose.half,elbow=18+(half-23)*.52;
    const skin={a1:'#dca779',a2:'#a96e4f',b1:'#efc49d',b2:'#bd8762'}[t.id]||'#dca779';
    // Standing wingspan remains the arm-length reference in both poses.
    const openArm=side=>`<g transform="scale(${side} 1)"><path d="M14-3Q${elbow-3} -1 ${elbow} 0L${half-5} -2Q${half-3} -4 ${half-1} -3L${half} -1Q${half} 1 ${half-2} 2L${half-6} 2L${elbow} 5Q${elbow-3} 5 14 3Z" fill="${skin}" stroke="#513c32" stroke-opacity=".3" stroke-width=".6"/><path d="M${elbow-2} 1l3 1M${half-5} -1l1 2" fill="none" stroke="#513c32" stroke-opacity=".25" stroke-width=".65"/></g>`;
    const arm=side=>{
      if(pose.amount<.001)return openArm(side);
      const [hx,hy]=pose.hand,[ex,ey]=pose.elbow;
      const lower=Math.max(.001,Math.hypot(hx-ex,hy-ey)),ux=(hx-ex)/lower,uy=(hy-ey)/lower;
      const wx=hx-ux*2,wy=hy-uy*2,angle=Math.atan2(uy,ux)*180/Math.PI;
      return `<g class="wb-blocking-arm" transform="scale(${side} 1)"><path d="M18 0L${ex} ${ey}L${wx} ${wy}" fill="none" stroke="#513c32" stroke-opacity=".3" stroke-width="5.7" stroke-linecap="round" stroke-linejoin="round"/><path d="M18 0L${ex} ${ey}" fill="none" stroke="${skin}" stroke-width="5.1" stroke-linecap="round"/><path d="M${ex} ${ey}L${wx} ${wy}" fill="none" stroke="${skin}" stroke-width="4.3" stroke-linecap="round"/><ellipse cx="${hx-ux*2.4}" cy="${hy-uy*2.4}" rx="2.4" ry="1.8" transform="rotate(${angle} ${hx-ux*2.4} ${hy-uy*2.4})" fill="${skin}"/></g>`;
    };
    const guide=reachGuide(t,pose),extra=guide.extra;
    const reach=posture(t)==='defense'&&extra>0?`<g class="wb-lean-reach" data-extra-metres="${leanReach(t)}" opacity="${leanFactor(t)}" fill="none" stroke="var(--wb-reach-ink, #754ca5)" stroke-width="1.6" stroke-linecap="round" stroke-dasharray="1 3"><path d="${guide.path(-guide.half-extra,-guide.half)}${guide.path(guide.half,guide.half+extra)}"/></g>`:'';
    return `<svg class="wb-player-figure" style="overflow:visible" data-role="${posture(t)}" data-pose="${pose.key}" data-blocking="${pose.amount.toFixed(3)}" viewBox="${-half} -15 ${half*2} 30" aria-hidden="true">
      ${reach}
      ${posture(t)!=='defense'?'':`<path class="wb-wingspan-guide" d="${guide.path(-guide.half,guide.half)}" fill="none" stroke="var(--wb-guide-ink, #34496c)" stroke-width=".8" stroke-linecap="round" stroke-dasharray="1 3" opacity=".6"/>`}
      <g stroke-linejoin="round">
        <path d="M-8 8-9 12Q-8 14-4 13L-1 10M8 8 9 12Q8 14 4 13L1 10" fill="#f8f5e9" stroke="#273943" stroke-width=".8"/>
        <path d="M-9 5H9L8 10 2 11 0 8-2 11-8 10Z" fill="${t.team==='a'?'#064b91':'#20232c'}"/>
        ${arm(-1)}${arm(1)}
        ${jersey(t)}
        <path d="M-2-7v3Q0-2 2-4v-3" fill="${skin}"/>
        <ellipse cx="-4.5" cy="-8" rx="1" ry="1.5" fill="${skin}"/><ellipse cx="4.5" cy="-8" rx="1" ry="1.5" fill="${skin}"/>
        <path d="M-4.5-8Q-5-12 0-13Q5-12 4.5-8L2-5H-2Z" fill="${skin}" stroke="#513c32" stroke-opacity=".4" stroke-width=".6"/>
        <path d="M-4.4-8Q-6-13 0-14Q6-13 4.4-8L3-7Q0-9-3-7Z" fill="#3c302a"/>
        <path d="M-2-12Q0-13 2-12" fill="none" stroke="#756050" stroke-width=".7"/>
        <path d="M-.9-13 .0-14.8 .9-13" fill="${skin}"/>
      </g>
    </svg>`;
  }
  function visibleSize(size,r,ball){const scaled=size/r.size*100+'cqw';return ball&&zoom!=='detail'?`max(16px, ${scaled})`:scaled}
  function tokenHTML(t){const r=range(),ball=t.team==='ball'||t.team==='attack',w=ball?RoundnetGeometry.BALL_DIAMETER:t.span*50,h=ball?w:30;const style=`left:${(t.x-r.start)/r.size*100}%;top:${(t.y-r.start)/r.size*100}%;--object-width:${visibleSize(w,r,ball)};--object-height:${visibleSize(h,r,ball)};--heading:${t.heading||0}deg;--label-offset:${ball?'0px':labelOffset(t,r)}`;return `<button type="button" class="wb-token wb-${t.team}${t.id===selected?' selected':''}" data-wb-token="${esc(t.id)}" aria-label="${esc(name(t))}" aria-pressed="${t.id===selected}" aria-describedby="wb-help" style="${style}"><span class="wb-object" aria-hidden="true">${ball?'<span class="wb-ball-surface"><span class="wb-ball-mark">PS</span></span>':person(t)}</span>${ball?'':'<span class="wb-facing" aria-hidden="true"></span>'}${ball?'':`<b>${esc(t.label)}</b>`}</button>${ball?'':`<button type="button" class="wb-rotate-handle" data-wb-rotate="${t.id}" aria-label="${translated('Rotate player')} ${t.label}" title="Glissez pour tourner ; double-cliquez pour faire face au filet" style="${style}" ${selected!==t.id?'hidden':''}><span aria-hidden="true">↻</span></button>`}`}
  function ground(){const r=range();return `<svg class="wb-ground" viewBox="${r.start} ${r.start} ${r.size} ${r.size}" role="img" aria-label="${metric()?'Roundnet court: outer boundary 8.5 metres, service line 2.6 metres, no-hit zone 1 metre from the centre':'Roundnet court: outer boundary 27.9 feet, service line 8.5 feet, no-hit zone 3.3 feet from the centre'}"><defs><pattern id="wb-grid" width="50" height="50" patternUnits="userSpaceOnUse"><circle cx="0" cy="0" r="1.6" fill="var(--court-grid, #b6c7c5)"/></pattern><pattern id="wb-mesh" width="6" height="6" patternUnits="userSpaceOnUse"><path d="M6 0H0V6" fill="none" stroke="#b9c6c7" stroke-width=".55"/></pattern></defs><rect x="-1000" y="-1000" width="3000" height="3000" fill="var(--court-outside, #eee9df)"/><circle cx="500" cy="500" r="425" fill="var(--court-surface, #e5eeea)"/><rect x="-1000" y="-1000" width="3000" height="3000" fill="url(#wb-grid)"/><circle data-court-line="boundary" cx="500" cy="500" r="425" fill="none" stroke="var(--court-boundary, #294b80)" stroke-width="3"/><path d="M500 75V925M75 500H925" stroke="var(--court-axis, #6a8b9b35)" stroke-dasharray="5 8"/><circle data-court-line="service" cx="500" cy="500" r="130" fill="none" stroke="var(--court-service, #438775)" stroke-width="3" stroke-dasharray="9 6"/><path d="M500 360v20M500 620v20M360 500h20M620 500h20" stroke="var(--court-service, #438775)" stroke-width="4"/><circle data-court-line="no-hit" cx="500" cy="500" r="50" fill="none" stroke="var(--court-no-hit, #b65d40)" stroke-width="2"/><g aria-label="Roundnet set" transform="translate(500 500) scale(0.8160714286)"><ellipse cy="3" rx="37" ry="37" fill="#21303b20"/>${[0,72,144,216,288].map(angle=>`<g transform="rotate(${angle})"><path d="M-4-30-7-41Q0-46 7-41L4-30" fill="#202b32"/><path d="M-2-35v-5" stroke="#6e7982" stroke-width="2"/></g>`).join('')}<circle r="34" fill="#fefdf5" stroke="#b8c6cf" stroke-width="1.5"/><circle r="28" fill="#192a32"/><circle r="28" fill="url(#wb-mesh)" stroke="#6d7f89" stroke-width="1"/>${[0,72,144,216,288].map(angle=>`<g transform="rotate(${angle})"><path d="M-2-28v-6" stroke="#a5b9c8" stroke-width="1.5"/><rect x="-5" y="-33" width="10" height="3" rx="1" fill="#3973b5"/></g>`).join('')}</g></svg>`}
  function tools(){const t=current();return `<div class="wb-tools-inner">
    <section class="wb-team-controls"><h2>Équipe en attaque</h2><div class="wb-team-switch" role="group" aria-label="Équipe en attaque">${['a','b'].map(team=>`<button class="wb-pick wb-${team}" data-attacking-team="${team}" aria-pressed="${(board().attackingTeam||'a')===team}">Équipe ${team.toUpperCase()}</button>`).join('')}</div></section>
    <div class="wb-roster">${['a','b'].map(team=>`<span class="wb-small-heading" data-team-role="${team}">Équipe ${team.toUpperCase()} · ${(board().attackingTeam||'a')===team?'Attaque':'Défense'}</span><div>${board().tokens.filter(t=>t.team===team).map(picker).join('')}</div>`).join('')}</div>
    ${rangeControls()}<div class="wb-selected"><span class="wb-small-heading">Sélection</span><strong data-wb-selected>${esc(name(t))}</strong></div><div id="wb-pose-controls">${poseControls()}</div><section class="wb-advanced-section"><button type="button" class="wb-advanced-toggle" data-wb="advanced" aria-expanded="${!!state.whiteboardAdvanced}" aria-controls="wb-advanced-panel">${icon("settings")} Mode avancé <span aria-hidden="true">${state.whiteboardAdvanced?"−":"+"}</span></button><div id="wb-advanced-panel" ${state.whiteboardAdvanced?"":"hidden"}>${state.whiteboardAdvanced?advancedControls():""}</div></section><div class="wb-bottom-actions"><button class="text-btn" data-wb="undo" ${!history.length?'disabled':''}>Annuler</button><button class="text-btn" data-wb="reset">Réinitialiser</button></div><p class="wb-storage">Enregistré dans ce navigateur.</p></div>`}
  function picker(t){return `<button class="wb-pick wb-${t.team}${t.id===selected?' selected':''}" data-wb-pick="${esc(t.id)}" aria-pressed="${t.id===selected}" aria-label="Select ${esc(name(t))}">${t.team==='attack'?'<span>Attack ball</span>':(t.team==='ball'?'<span>Ball</span> ':'')+esc(t.label)}</button>`}
  const courtTheme=()=>state.whiteboardTheme==='outdoor'?'outdoor':'classic';
  const themeControls=()=>`<div class="wb-theme" role="group" aria-label="Couleur du terrain">${[['classic','Classique'],['outdoor','Extérieur']].map(([value,label])=>`<button type="button" data-court-theme="${value}" aria-pressed="${courtTheme()===value}">${label}</button>`).join('')}</div>`;
  const tabs=()=>`<div class="wb-mode" aria-label="Tactics board mode"><button data-wb-mode="free" class="${mode==='free'?'active':''}" aria-pressed="${mode==='free'}">Free whiteboard</button></div>`;
  court=function(){if(mode==='guided')return tabs()+guidedCourt();board();if(!board().tokens.some(t=>t.id===selected))selected='a1';return `<div class="wb-layout"><section class="wb-sheet" aria-label="Roundnet whiteboard"><div class="wb-top">${themeControls()}<div class="wb-zoom" aria-label="Court view"><button data-wb="full" aria-pressed="${!zoom}" class="${!zoom?'active':''}">Full court</button><button data-wb="close" aria-pressed="${zoom===true}" class="${zoom===true?'active':''}">Around the net</button><button data-wb="detail" aria-pressed="${zoom==='detail'}" class="${zoom==='detail'?'active':''}">Set detail</button></div></div>${drawingToolbar()}<div class="wb-stage wb-scaled wb-tool-${tool}" id="wb-stage" data-surface="${courtTheme()}">${ground()}${coneGraphic()}${annotationLayer()}<span class="wb-area-label">${zoom?'NET CLOSE-UP':'OUT OF BOUNDS'}</span><div class="wb-token-layer">${board().tokens.map(tokenHTML).join('')}</div></div><p class="wb-help" id="wb-help">Déplacez les joueurs et la balle. Glissez la poignée ↻ pour tourner ; double-cliquez dessus pour faire face au filet.</p></section><aside id="wb-tools" aria-label="Whiteboard tools">${tools()}</aside></div>`};
  function redraw(){render()}
  function sync(){const r=range();document.querySelectorAll('.wb-ground,.wb-cone-layer,.wb-drawing-layer').forEach(el=>el.setAttribute('viewBox',`${r.start} ${r.start} ${r.size} ${r.size}`));document.querySelectorAll('[data-wb-annotation]').forEach(el=>{const a=board().annotations.find(a=>a.id===el.dataset.wbAnnotation);if(a?.type==='text'){el.style.left=(a.x-r.start)/r.size*100+'%';el.style.top=(a.y-r.start)/r.size*100+'%'}});document.querySelectorAll('[data-wb-token]').forEach(el=>{const t=board().tokens.find(t=>t.id===el.dataset.wbToken);if(!t)return;const ball=t.team==='ball'||t.team==='attack',w=ball?RoundnetGeometry.BALL_DIAMETER:t.span*50,h=ball?w:30;el.style.setProperty('--object-width',visibleSize(w,r,ball));el.style.setProperty('--object-height',visibleSize(h,r,ball));if(!ball){const svg=el.querySelector('.wb-object svg');if(svg?.getAttribute('data-pose')!==blockingPose(t).key)el.querySelector('.wb-object').innerHTML=person(t)}el.style.left=(t.x-r.start)/r.size*100+'%';el.style.top=(t.y-r.start)/r.size*100+'%';el.classList.toggle('selected',t.id===selected);el.setAttribute('aria-pressed',String(t.id===selected))});document.querySelectorAll('[data-wb-pick]').forEach(el=>{el.classList.toggle('selected',el.dataset.wbPick===selected);el.setAttribute('aria-pressed',String(el.dataset.wbPick===selected))});const label=document.querySelector('[data-wb-selected]');if(label)label.textContent=translated(name(current()));document.querySelectorAll('[data-wb="undo"]').forEach(el=>el.disabled=!history.length);syncDrawingControls();syncRange();syncRotationHandles();window.dispatchEvent(new Event('roundnet-board-sync'))}
  function move(dx,dy){const t=current();if(t.team==='attack')releaseBall();t.x=Math.max(25,Math.min(975,t.x+dx));t.y=Math.max(25,Math.min(975,t.y+dy));sync()}
  function commit(){save();sync()}
  document.addEventListener('click',e=>{
    const b=e.target.closest('button');if(!b)return;
    if(['classic','outdoor'].includes(b.dataset.courtTheme)){state.whiteboardTheme=b.dataset.courtTheme;save();redraw();return}
    if(b.dataset.attackingTeam){remember();board().attackingTeam=b.dataset.attackingTeam;board().attack.player=b.dataset.attackingTeam+'1';save();redraw();return}
    if(b.dataset.playerPose){const t=current();if(!['a','b'].includes(t.team)||!['auto','defense','pass','serve'].includes(b.dataset.playerPose))return;remember();if(b.dataset.playerPose==='serve')releaseBall();t.pose=b.dataset.playerPose;sync();save();redraw();return}
    if(['left','right'].includes(b.dataset.serviceHand)){const t=current();if(t.pose!=='serve')return;remember();t.serviceHand=b.dataset.serviceHand;sync();save();redraw();return}
    if(b.dataset.serviceChoice){const t=current();if(!['a','b'].includes(t.team)||!RoundnetGeometry.SERVICE_KEYS.includes(b.dataset.serviceChoice))return;remember();t.services[b.dataset.serviceChoice]=!t.services[b.dataset.serviceChoice];if(t.services[b.dataset.serviceChoice])t.serviceHand=b.dataset.serviceChoice.split('-')[0];sync();save();redraw();return}
    if(b.dataset.wbMode){mode=b.dataset.wbMode;redraw();return}
    if(b.dataset.action==='confirmreset'){tool='move';annotationId=null;draft='';history=[];selected='a1';zoom=true;mode='free';return}
    if(b.dataset.wbPick){annotationId=null;tool='move';selected=b.dataset.wbPick;const t=current();const r=range();if(zoom&&(t.x<r.start+15||t.x>r.start+r.size-15||t.y<r.start+15||t.y>r.start+r.size-15))zoom=false;redraw();return}
    if(b.dataset.wbToken){annotationId=null;selected=b.dataset.wbToken;sync();return}
    if(b.dataset.wbMove){remember();const n=zoom==='detail'?1:zoom?2.5:10,d={left:[-n,0],up:[0,-n],down:[0,n],right:[n,0]}[b.dataset.wbMove];move(...d);commit();return}
    const action=b.dataset.wb;if(!action)return;
    if(action==='advanced'){state.whiteboardAdvanced=!state.whiteboardAdvanced;save();redraw();document.querySelector('[data-wb="advanced"]')?.focus();return}
    if(action==='full'||action==='close'||action==='detail'){zoom=action==='detail'?'detail':action==='close';redraw();return}
    if(action==='undo'){if(history.length){state.whiteboard=history.pop();selected=board().tokens.some(t=>t.id===selected)?selected:'a1';save();redraw()}return}
    if(action==='reset'){remember();annotationId=null;tool='move';state.whiteboard=initial();selected='a1';zoom=true;save();redraw();toast('Whiteboard reset. Undo restores your previous layout.');return}
  });
  document.addEventListener('pointerdown',e=>{const el=e.target.closest('[data-wb-token]');if(!el||e.button!==0||tool!=='move')return;annotationId=null;selected=el.dataset.wbToken;const stage=document.querySelector('#wb-stage'),rect=stage.getBoundingClientRect(),r=range(),t=current();drag={pointer:e.pointerId,el,rect,r,start:clone(board()),offsetX:t.x-(r.start+(e.clientX-rect.left)/rect.width*r.size),offsetY:t.y-(r.start+(e.clientY-rect.top)/rect.height*r.size),moved:false};el.setPointerCapture(e.pointerId);el.focus({preventScroll:true});sync();e.preventDefault()});
  document.addEventListener('pointermove',e=>{if(!drag||e.pointerId!==drag.pointer)return;const t=current(),{r,rect}=drag;const x=Math.max(25,Math.min(975,r.start+(e.clientX-rect.left)/rect.width*r.size+drag.offsetX)),y=Math.max(25,Math.min(975,r.start+(e.clientY-rect.top)/rect.height*r.size+drag.offsetY));if(Math.abs(t.x-x)+Math.abs(t.y-y)>.1){drag.moved=true;if(t.team==='attack')releaseBall();}t.x=x;t.y=y;sync();e.preventDefault()},{passive:false});
  function finish(e){if(!drag||e.pointerId!==drag.pointer)return;const d=drag;drag=null;if(d.moved){history.push(d.start);if(history.length>40)history.shift();commit()}if(d.el.hasPointerCapture(e.pointerId))d.el.releasePointerCapture(e.pointerId)}
  document.addEventListener('pointerup',finish);document.addEventListener('pointercancel',finish);document.addEventListener('lostpointercapture',finish);
  document.addEventListener('keydown',e=>{const el=e.target.closest('[data-wb-token]');if(!el)return;const d={ArrowLeft:[-1,0],ArrowRight:[1,0],ArrowUp:[0,-1],ArrowDown:[0,1]}[e.key];if(!d)return;e.preventDefault();selected=el.dataset.wbToken;if(!e.repeat)remember();const step=e.shiftKey?50:zoom==='detail'?1:zoom?2.5:10;move(d[0]*step,d[1]*step);commit()});
  const palette=[['Blue','#294b80'],['Terracotta','#ad573e'],['Green','#27785d'],['Graphite','#29343a']];
  const annotation=()=>board().annotations.find(a=>a.id===annotationId);
  function drawingToolbar(){
    const a=annotation();if(!a)annotationId=null;
    return `<div class="wb-drawing-tools"><div class="wb-tool-buttons" role="group" aria-label="Drawing tools">${[['move','↖','Move'],['line','╱','Line'],['arrow','↗','Arrow'],['pen','∿','Pen'],['text','T','Text']].map(([id,symbol,label])=>`<button type="button" data-wb-tool="${id}" aria-pressed="${tool===id}" class="${tool===id?'active':''}"><i aria-hidden="true">${symbol}</i><span>${label}</span></button>`).join('')}</div><div class="wb-drawing-options"><div class="wb-colors" role="group" aria-label="Drawing colour">${palette.map(([name,color])=>`<button type="button" data-wb-ink="${color}" style="--ink-choice:${color}" aria-label="${name}" aria-pressed="${ink===color}" class="${ink===color?'active':''}"></button>`).join('')}</div><button type="button" class="text-btn" data-wb="undo" ${!history.length?'disabled':''}>Undo</button><button type="button" class="text-btn" data-wb-delete ${!a?'disabled':''}>Delete selected</button></div><p class="wb-tool-tip">${tool==='move'?'Drag players, balls or annotations. Select a drawing to move or delete it.':tool==='text'?'Type a label, then click the court to place it.':tool==='pen'?'Drag on the court to draw freely.':'Drag from the start to the end of your line.'}</p>${tool==='text'||a?.type==='text'?`<div class="wb-text-editor"><label for="wb-label-input">Text label</label><div><input id="wb-label-input" type="text" maxlength="120" value="${esc(draft)}" placeholder="e.g. Cover the short angle" autocomplete="off"><button type="button" class="btn sm" data-wb-text="${a?.type==='text'?'update':'place'}">${a?.type==='text'?'Update text':'Place in centre'}</button></div></div>`:''}<span class="wb-sr" id="wb-drawing-status" role="status"></span></div>`;
  }
  function pathData(a){return a.points.map(([x,y],i)=>`${i?'L':'M'}${x} ${y}`).join(' ')}
  function strokeHTML(a,preview=false){return `<g class="wb-stroke ${a.id===annotationId?'selected':''}" ${preview?'':`data-wb-annotation="${a.id}" tabindex="0" role="button" aria-label="${a.type==='pen'?'Freehand drawing':a.type==='arrow'?'Arrow annotation':'Line annotation'}" aria-pressed="${a.id===annotationId}"`} transform="translate(${a.x||0} ${a.y||0})"><path class="wb-stroke-halo" d="${pathData(a)}"/><path class="wb-stroke-hit" d="${pathData(a)}"/><path class="wb-stroke-ink" d="${pathData(a)}" stroke="${a.color}" ${a.type==='arrow'?`marker-end="url(#wb-arrow-${palette.findIndex(p=>p[1]===a.color)})"`:''}/></g>`}
  function annotationLayer(){const r=range();return `<svg class="wb-drawing-layer" viewBox="${r.start} ${r.start} ${r.size} ${r.size}" aria-label="Drawn lines"><defs>${palette.map(([,color],i)=>`<marker id="wb-arrow-${i}" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="5" markerHeight="5" orient="auto-start-reverse"><path d="M1 1 9 5 1 9" fill="none" stroke="${color}" stroke-width="2" stroke-linejoin="round"/></marker>`).join('')}</defs><g id="wb-strokes">${board().annotations.filter(a=>a.type!=='text').map(a=>strokeHTML(a)).join('')}</g><g id="wb-draft-stroke"></g></svg><div class="wb-label-layer">${board().annotations.filter(a=>a.type==='text').map(a=>`<button type="button" class="wb-text-label ${a.id===annotationId?'selected':''}" data-wb-annotation="${a.id}" data-i18n-skip aria-label="${esc(a.text)}" aria-pressed="${a.id===annotationId}" style="left:${(a.x-r.start)/r.size*100}%;top:${(a.y-r.start)/r.size*100}%;color:${a.color}">${esc(a.text)}</button>`).join('')}</div>`}
  function refreshToolbar(){const old=document.querySelector('.wb-drawing-tools');if(old)old.outerHTML=drawingToolbar()}
  function syncDrawingControls(){document.querySelectorAll('[data-wb-annotation]').forEach(el=>{const on=el.dataset.wbAnnotation===annotationId;el.classList.toggle('selected',on);el.setAttribute('aria-pressed',String(on))});const del=document.querySelector('[data-wb-delete]');if(del)del.disabled=!annotation()}
  function announce(s){const el=document.querySelector('#wb-drawing-status');if(el)el.textContent=translated(s)}
  function pickAnnotation(id,showEditor=true){annotationId=id;const a=annotation();if(a){ink=a.color;draft=a.type==='text'?a.text:''}sync();if(showEditor)refreshToolbar()}
  function removeAnnotation(){if(!annotation())return;remember();board().annotations=board().annotations.filter(a=>a.id!==annotationId);annotationId=null;save();redraw()}
  function newText(x,y){const value=draft.trim();if(!value){announce('Write a label first.');document.querySelector('#wb-label-input')?.focus();return}remember();const b=board();annotationId='note-'+b.nextAnnotation++;b.annotations.push({id:annotationId,type:'text',text:value,color:ink,x,y});tool='move';save();redraw()}
  function locate(e,rect,r){return {x:Math.max(12,Math.min(988,r.start+(e.clientX-rect.left)/rect.width*r.size)),y:Math.max(12,Math.min(988,r.start+(e.clientY-rect.top)/rect.height*r.size))}}
  document.addEventListener('input',e=>{if(e.target.id==='wb-label-input')draft=e.target.value});
  document.addEventListener('click',e=>{const b=e.target.closest('button');if(!b)return;
    if(b.dataset.wbTool){tool=b.dataset.wbTool;annotationId=null;redraw();if(tool==='text')document.querySelector('#wb-label-input')?.focus();return}
    if(b.dataset.wbInk){ink=b.dataset.wbInk;const a=annotation();if(a){remember();a.color=ink;save()}redraw();return}
    if(b.hasAttribute('data-wb-delete')){removeAnnotation();return}
    if(b.dataset.wbText){if(b.dataset.wbText==='update'&&annotation()?.type==='text'){if(!draft.trim()){announce('Write a label first.');return}remember();annotation().text=draft.trim();annotation().color=ink;save();redraw()}else newText(500,420);return}
    if(b.dataset.wbAnnotation&&tool==='move')pickAnnotation(b.dataset.wbAnnotation);
  });
  document.addEventListener('pointerdown',e=>{
    const stage=e.target.closest('#wb-stage');if(!stage||e.button!==0||e.defaultPrevented)return;
    const el=e.target.closest('[data-wb-annotation]');const rect=stage.getBoundingClientRect(),r=range(),point=locate(e,rect,r);
    if(tool==='text'){newText(point.x,point.y);e.preventDefault();return}
    if(tool==='move'&&!el){annotationId=null;sync();refreshToolbar();return}
    if(tool==='move'){pickAnnotation(el.dataset.wbAnnotation,false);const a=annotation();gesture={kind:'move',id:e.pointerId,stage,rect,r,point,before:clone(board()),start:clone(a),moved:false};el.focus?.({preventScroll:true})}
    else{annotationId=null;gesture={kind:'draw',id:e.pointerId,stage,rect,r,point,before:clone(board()),item:{id:'draft',type:tool,color:ink,x:0,y:0,points:[[point.x,point.y],[point.x,point.y]]},moved:false};sync()}
    stage.setPointerCapture(e.pointerId);e.preventDefault();
  });
  document.addEventListener('pointermove',e=>{
    if(!gesture||gesture.id!==e.pointerId)return;const g=gesture,p=locate(e,g.rect,g.r);g.moved=g.moved||Math.hypot(p.x-g.point.x,p.y-g.point.y)>3;
    if(g.kind==='draw'){if(g.item.type==='pen'){const last=g.item.points.at(-1);if(Math.hypot(p.x-last[0],p.y-last[1])>2&&g.item.points.length<1500)g.item.points.push([p.x,p.y])}else g.item.points[1]=[p.x,p.y];const preview=document.querySelector('#wb-draft-stroke');if(preview)preview.innerHTML=strokeHTML(g.item,true)}
    else{const a=annotation();if(!a)return;let dx=p.x-g.point.x,dy=p.y-g.point.y;const pts=a.type==='text'?[[g.start.x,g.start.y]]:g.start.points.map(([x,y])=>[x+g.start.x,y+g.start.y]);dx=Math.max(12-Math.min(...pts.map(p=>p[0])),Math.min(988-Math.max(...pts.map(p=>p[0])),dx));dy=Math.max(12-Math.min(...pts.map(p=>p[1])),Math.min(988-Math.max(...pts.map(p=>p[1])),dy));a.x=g.start.x+dx;a.y=g.start.y+dy;const el=document.querySelector(`[data-wb-annotation="${a.id}"]`);if(a.type==='text'){el.style.left=(a.x-g.r.start)/g.r.size*100+'%';el.style.top=(a.y-g.r.start)/g.r.size*100+'%'}else el.setAttribute('transform',`translate(${a.x} ${a.y})`)}e.preventDefault();
  },{passive:false});
  function finishAnnotation(e){if(!gesture||gesture.id!==e.pointerId)return;const g=gesture;gesture=null;if(g.stage.hasPointerCapture(e.pointerId))g.stage.releasePointerCapture(e.pointerId);
    if(e.type==='pointercancel'){state.whiteboard=g.before;redraw();return}
    if(g.moved){history.push(g.before);if(history.length>40)history.shift();if(g.kind==='draw'){const b=board();g.item.id='note-'+b.nextAnnotation++;b.annotations.push(g.item);annotationId=g.item.id}save();redraw()}else{document.querySelector('#wb-draft-stroke')?.replaceChildren();sync();refreshToolbar()}
  }
  document.addEventListener('pointerup',finishAnnotation);document.addEventListener('pointercancel',finishAnnotation);document.addEventListener('lostpointercapture',finishAnnotation);
  document.addEventListener('keydown',e=>{
    if(e.target.id==='wb-label-input'&&e.key==='Enter'){e.preventDefault();document.querySelector('[data-wb-text]')?.click();return}
    if(e.target.closest('input,textarea,[contenteditable]'))return;
    const el=e.target.closest('[data-wb-annotation]');if(!el)return;annotationId=el.dataset.wbAnnotation;
    if(e.key==='Delete'||e.key==='Backspace'){e.preventDefault();removeAnnotation();return}
    if(e.key==='Enter'||e.key===' '){e.preventDefault();pickAnnotation(annotationId);return}
    const step=e.shiftKey?50:10,d={ArrowLeft:[-step,0],ArrowRight:[step,0],ArrowUp:[0,-step],ArrowDown:[0,step]}[e.key];if(!d)return;e.preventDefault();remember();const a=annotation(),pts=a.type==='text'?[[a.x,a.y]]:a.points.map(([x,y])=>[x+a.x,y+a.y]);a.x+=Math.max(12-Math.min(...pts.map(p=>p[0])),Math.min(988-Math.max(...pts.map(p=>p[0])),d[0]));a.y+=Math.max(12-Math.min(...pts.map(p=>p[1])),Math.min(988-Math.max(...pts.map(p=>p[1])),d[1]));save();const id=annotationId;redraw();document.querySelector(`[data-wb-annotation="${id}"]`)?.focus({preventScroll:true});
  });

  function rangeState(){return board().attack}
  function attackBall(){return board().tokens.find(t=>t.team==='attack')}
  function attackGeometry(){const a=rangeState(),b=attackBall(),p=board().tokens.find(t=>t.id===a.player)||board().tokens[0];return b?RoundnetGeometry.cone(b,p,a.fan,a.length*50):{offNet:false}}
  function coneGraphic(){const r=range();return `<svg class="wb-cone-layer" viewBox="${r.start} ${r.start} ${r.size} ${r.size}" aria-label="Automatic attack range"><g id="wb-cone-shape">${coneShape()}</g></svg>`}
  function coneShape(){
    if(!attackBall()||!rangeState().visible)return '';
    if(server())return serviceGraphic(server());
    const ball=attackBall(),a=rangeState(),envelope=RoundnetGeometry.attackEnvelope(ball,a.heatRadius*50,a.offReach*50),outlinePoints=envelope.points;
    // Subdivide straight edges without bending them, so their colour stays a gradient.
    const points=outlinePoints.flatMap((p,i)=>{const q=outlinePoints[(i+1)%outlinePoints.length],n=Math.max(1,Math.ceil(Math.hypot(q[0]-p[0],q[1]-p[1])/10));return Array.from({length:n},(_,j)=>[p[0]+(q[0]-p[0])*j/n,p[1]+(q[1]-p[1])*j/n])});
    const segments=a.display==='outline'?'':points.map((p,i)=>{
      const q=points[(i+1)%points.length],x=(p[0]+q[0])/2-ball.x,y=(p[1]+q[1])/2-ball.y;
      if(Math.abs((p[0]-ball.x)*(q[1]-ball.y)-(p[1]-ball.y)*(q[0]-ball.x))<1e-8)return '';
      const angle=Math.atan2(y,x),score=RoundnetGeometry.shotDifficulty(ball,angle),color=RoundnetGeometry.difficultyColor(score);
      return `<path class="wb-heat-sector" data-difficulty="${score.toFixed(3)}" data-reach="${Math.hypot(x,y).toFixed(3)}" fill="${color}" stroke="${color}" stroke-width="0.25" d="M${ball.x} ${ball.y}L${p[0]} ${p[1]}L${q[0]} ${q[1]}Z"/>`;
    }).join('');
    const outline='M'+points.map(p=>p.join(' ')).join('L')+'Z';
    // Show the complete attack angle, including the net and no-hit zone.
    return `<g class="wb-visible-attack-range">${a.display==='outline'?'':`<g class="wb-heat-map" opacity="0.62">${segments}</g>`}<path class="wb-heat-outline${a.display==='outline'?' wb-outline-only':''}" d="${outline}"/></g>`;
  }
  function serviceGraphic(t){
    const sectors=RoundnetGeometry.serviceSectors(t),hands=[...new Set(sectors.map(s=>s.hand))];
    const polygon=points=>'M'+points.map(p=>p.join(' ')).join('L')+'Z';
    const color=hand=>hand==='right'?'#3977ae':'#a463b3';
    return `<g class="wb-service-range">${hands.map(hand=>{const s=sectors.find(s=>s.hand===hand);return `<path data-service-incoming="${hand}" d="${polygon(s.incoming)}" fill="${color(hand)}" fill-opacity=".19" stroke="${color(hand)}" stroke-width="1"/><circle data-service-origin="${hand}" cx="${s.origin.x}" cy="${s.origin.y}" r="3" fill="${color(hand)}" stroke="white" stroke-width="1"/>`}).join('')}${sectors.map(s=>`<path data-service-sector="${s.key}" d="${polygon([...s.contacts,...s.points.slice().reverse()])}" fill="${color(s.hand)}" fill-opacity=".17" stroke="${color(s.hand)}" stroke-opacity=".8" stroke-width="1"/>`).join('')}</g>`;
  }
  function serviceAngleControls(t,hand){return ['cut','reverse'].filter(type=>t.services[hand+'-'+type]).map(type=>{const key=hand+'-'+type;return `<label>Angle ${type} (°)<input type="number" inputmode="numeric" min="0" max="45" step="1" data-service-angle="${key}" aria-label="Angle ${type}, main ${hand==='right'?'droite':'gauche'}" value="${t.serviceAngles[key]}"></label>`}).join('')}
  document.addEventListener('focusin',e=>{if(e.target.dataset?.serviceAngle)delete e.target.dataset.angleEditing});
  document.addEventListener('input',e=>{
    const key=e.target.dataset?.serviceAngle;if(!RoundnetGeometry.SERVICE_ANGLE_KEYS.includes(key))return;
    const t=current(),value=Number(e.target.value);if(t.pose!=='serve'||e.target.value.trim()===''||!Number.isFinite(value)||value<0||value>45)return;
    if(!e.target.dataset.angleEditing){remember();e.target.dataset.angleEditing='true'}
    t.serviceAngles[key]=value;const panel=document.querySelector('#wb-pose-controls');if(panel)panel._markup=poseControls();sync();save();
  });
  document.addEventListener('change',e=>{
    const key=e.target.dataset?.serviceAngle;if(!RoundnetGeometry.SERVICE_ANGLE_KEYS.includes(key))return;
    const t=current(),value=Number(e.target.value);if(t.pose!=='serve')return;
    if(e.target.value.trim()===''||!Number.isFinite(value)){e.target.value=t.serviceAngles[key];return}
    if(!e.target.dataset.angleEditing&&t.serviceAngles[key]!==Math.max(0,Math.min(45,value)))remember();t.serviceAngles[key]=Math.max(0,Math.min(45,value));e.target.value=t.serviceAngles[key];const panel=document.querySelector('#wb-pose-controls');if(panel)panel._markup=poseControls();sync();save();
  });
  function poseControls(){const t=current();if(!['a','b'].includes(t.team))return server()?'<p class="wb-pose-note">Déplacez la balle pour la libérer du serveur.</p>':'';
    return `<section class="wb-poses"><span class="wb-small-heading">Posture</span><div class="wb-pose-options" role="group" aria-label="Posture de ${t.label}">${[['auto','Selon l’équipe'],['defense','Défense'],['pass','Passe'],['serve','Service']].map(([value,label])=>`<button type="button" data-player-pose="${value}" aria-pressed="${t.pose===value}">${label}</button>`).join('')}</div>${t.pose==='serve'?`<div class="wb-services"><span class="wb-small-heading">Main de la balle</span><div class="wb-ball-hand" role="group" aria-label="Main de la balle">${[['right','Droite'],['left','Gauche']].map(([hand,label])=>`<button data-service-hand="${hand}" aria-pressed="${t.serviceHand===hand}">${label}</button>`).join('')}</div><span class="wb-small-heading">Services possibles</span>${[['right','Main droite'],['left','Main gauche']].map(([hand,label])=>`<div class="wb-service-hand"><b>${label}</b><div role="group" aria-label="${label}">${[['straight','Droit'],['cut','Cut'],['reverse','Reverse']].map(([type,name])=>`<button type="button" data-service-choice="${hand+'-'+type}" aria-pressed="${t.services[hand+'-'+type]}">${name}</button>`).join('')}</div></div>`).join('')}<p class="wb-pose-note">Sablier : départ de la main → largeur utile du filet → rebond. Bleu : droite · violet : gauche. Les angles se règlent dans le mode avancé.</p><p class="wb-pose-note">Déplacez la balle pour lancer le service.</p></div>`:''}</section>`;
  }
  const advancedFields={span:{label:'Envergure du joueur (m)',min:1.2,max:2.4,step:.05},lean:{label:'Extension latérale en défense (m)',min:0,max:1,step:.05},heading:{label:'Orientation du joueur (°)',min:0,max:359,step:1},heatRadius:{label:'Portée de la zone près du filet (m)',min:1,max:4,step:.1},offReach:{label:'Portée de la zone hors filet (m)',min:6,max:20,step:.5}};
  function advancedInput(key,value){const f=advancedFields[key];return `<label>${f.label}<input type="number" data-advanced-field="${key}" min="${f.min}" max="${f.max}" step="${f.step}" value="${Math.round(value*100)/100}"></label>`;}
  function advancedControls(){const t=current(),a=rangeState(),player=['a','b'].includes(t.team);return `<div class="wb-advanced-content"><p class="wb-pose-note">Réglages conservés même lorsque le mode avancé est masqué.</p>${player?`<fieldset><legend>Joueur ${esc(t.label)}</legend>${advancedInput('span',t.span)}${advancedInput('lean',t.lean)}<p class="wb-pose-note">L’envergure règle la longueur des bras en défense. L’extension ajoute une portée latérale indicative.</p>${advancedInput('heading',t.heading)}${orientationControls()}</fieldset>${t.pose==='serve'?`<fieldset><legend>Angles de service · ${esc(t.label)}</legend>${['right','left'].map(hand=>`<strong>Main ${hand==='right'?'droite':'gauche'}</strong><div class="wb-service-angles">${serviceAngleControls(t,hand)||'<small>Activez un cut ou un reverse dans les services possibles.</small>'}</div>`).join('')}<p class="wb-pose-note">De 0 à 45° par rapport au trajet entrant. Chaque main possède ses propres angles.</p></fieldset>`:'<p class="wb-pose-note">Choisissez la posture Service pour régler les angles de cut et de reverse.</p>'}`:'<p class="wb-pose-note">Sélectionnez un joueur pour régler son gabarit, son orientation et ses services.</p>'}<fieldset><legend>Zone d’attaque</legend>${advancedInput('heatRadius',a.heatRadius)}${advancedInput('offReach',a.offReach)}<div class="wb-advanced-display" role="group" aria-label="Affichage de la zone d’attaque">${[['difficulty','Couleurs'],['outline','Contour seul']].map(([value,label])=>`<button type="button" data-range-display="${value}" aria-pressed="${a.display===value}">${label}</button>`).join('')}</div><p class="wb-pose-note">Ces portées concernent l’attaque, pas le sablier de service. Les zones restent indicatives.</p></fieldset></div>`;}
  function syncAdvanced(){const panel=document.querySelector('#wb-advanced-panel');if(!panel||!state.whiteboardAdvanced)return;const active=document.activeElement?.dataset;if(active?.advancedField||active?.serviceAngle)return;const markup=advancedControls();if(panel._markup!==markup){panel.innerHTML=markup;panel._markup=markup;}}
  function updateAdvanced(e,finish=false){const el=e.target,key=el.dataset?.advancedField,f=advancedFields[key];if(!f||previewBoard)return;const target=['span','lean','heading'].includes(key)?current():rangeState();if(['span','lean','heading'].includes(key)&&!['a','b'].includes(target.team))return;
    const value=Number(el.value);if(el.value.trim()===''||!Number.isFinite(value)){if(finish)el.value=target[key];return;}
    if(!finish&&(value<f.min||value>f.max))return;
    const n=Math.max(f.min,Math.min(f.max,value));if(n!==target[key]){if(!el.dataset.advancedEditing){remember();el.dataset.advancedEditing='true';}target[key]=n;if(key==='heading')target.autoFaceNet=false;sync();save();}if(finish){el.value=target[key];delete el.dataset.advancedEditing;}
  }
  document.addEventListener('focusin',e=>{if(e.target.dataset?.advancedField)delete e.target.dataset.advancedEditing;});
  document.addEventListener('input',e=>updateAdvanced(e));
  document.addEventListener('change',e=>updateAdvanced(e,true));
  function rangeControls(){if(!attackBall())return '';const a=rangeState();return `<section class="wb-range-controls"><button class="wb-range-toggle" data-range-action="toggle" aria-pressed="${a.visible}">${a.visible?'Masquer':'Afficher'} la zone ${server()?'de service':'d’attaque'}</button><small>Zone indicative.</small></section>`}
  function orientationControls(){const t=current(),player=['a','b'].includes(t.team);return `<div class="wb-orientation" id="wb-orientation" ${!player?'hidden':''}><button type="button" class="wb-auto-face" data-auto-face aria-label="Automatically face the net" aria-pressed="${t.autoFaceNet!==false}">Automatically face the net</button><div class="wb-turn-buttons"><button data-turn="-15" aria-label="Rotate player left">↶ 15°</button><button data-turn="15" aria-label="Rotate player right">↷ 15°</button></div></div>`}
  function syncRange(){
    syncAdvanced();
    const controls=document.querySelector('#wb-pose-controls');if(controls){const markup=poseControls();if(controls._markup!==markup&&!document.activeElement?.dataset?.serviceAngle){controls.innerHTML=markup;controls._markup=markup;}}
    const rangeButton=document.querySelector('[data-range-action="toggle"]');if(rangeButton)rangeButton.textContent=`${rangeState().visible?'Masquer':'Afficher'} la zone ${server()?'de service':'d’attaque'}`;
    const shape=document.querySelector('#wb-cone-shape');if(shape)shape.innerHTML=coneShape();
    const t=current(),panel=document.querySelector('#wb-orientation');if(panel)panel.hidden=!['a','b'].includes(t.team);
    const auto=document.querySelector('[data-auto-face]');if(auto)auto.setAttribute('aria-pressed',String(t.autoFaceNet!==false));
    document.querySelectorAll('[data-wb-token]').forEach(el=>{const token=board().tokens.find(t=>t.id===el.dataset.wbToken);if(!token)return;el.style.setProperty('--heading',(token.heading||0)+'deg');if(['a','b'].includes(token.team))el.style.setProperty('--label-offset',labelOffset(token,range()))});
    document.querySelectorAll('[data-team-role]').forEach(el=>{const team=el.dataset.teamRole;el.textContent=`Équipe ${team.toUpperCase()} · ${team===(board().attackingTeam||'a')?'Attaque':'Défense'}`});
    document.querySelectorAll('[data-attacking-team]').forEach(el=>el.setAttribute('aria-pressed',String(el.dataset.attackingTeam===(board().attackingTeam||'a'))));
  }
  document.addEventListener('click',e=>{const b=e.target.closest('button');if(!b)return;
    if(b.dataset.rangeDisplay){remember();rangeState().display=b.dataset.rangeDisplay;save();redraw();return}
    if(b.dataset.rangeAction==='toggle'){remember();rangeState().visible=!rangeState().visible;save();redraw();return}
    if(b.hasAttribute('data-auto-face')){const t=current();if(!['a','b'].includes(t.team))return;remember();t.autoFaceNet=!t.autoFaceNet;sync();save();return}
    if(b.dataset.turn){const t=current();if(t.team!=='a'&&t.team!=='b')return;remember();t.autoFaceNet=false;if(b.dataset.turn==='ball'){const ball=attackBall();if(!ball)return;t.heading=(Math.atan2(ball.y-t.y,ball.x-t.x)*180/Math.PI+90+360)%360;t.heading=Math.round(t.heading/5)*5%360}else t.heading=(t.heading+ +b.dataset.turn+360)%360;save();sync()}
  });

  function syncRotationHandles(){const r=range();document.querySelectorAll('[data-wb-rotate]').forEach(el=>{const t=board().tokens.find(t=>t.id===el.dataset.wbRotate);el.hidden=t.id!==selected||tool!=='move';el.style.left=(t.x-r.start)/r.size*100+'%';el.style.top=(t.y-r.start)/r.size*100+'%';el.style.setProperty('--object-height',30/r.size*100+'cqw');el.style.setProperty('--heading',t.heading+'deg')})}
  document.addEventListener('dblclick',e=>{
    const handle=e.target.closest('[data-wb-rotate]');
    if(!handle||tool!=='move'||previewBoard)return;
    const player=board().tokens.find(t=>t.id===handle.dataset.wbRotate);
    if(!player||!['a','b'].includes(player.team))return;
    e.preventDefault();selected=player.id;annotationId=null;
    if(player.autoFaceNet===true)return;
    remember();player.autoFaceNet=true;sync();save();
  });
  let rotation=null;
  document.addEventListener('pointerdown',e=>{const el=e.target.closest('[data-wb-rotate]');if(!el||e.button!==0||tool!=='move')return;e.preventDefault();selected=el.dataset.wbRotate;annotationId=null;const t=current(),rect=document.querySelector('#wb-stage').getBoundingClientRect(),r=range();rotation={pointer:e.pointerId,el,before:clone(board()),x:rect.left+(t.x-r.start)/r.size*rect.width,y:rect.top+(t.y-r.start)/r.size*rect.height};el.setPointerCapture(e.pointerId);el.focus({preventScroll:true})},true);
  document.addEventListener('pointermove',e=>{if(!rotation||rotation.pointer!==e.pointerId)return;e.preventDefault();const dx=e.clientX-rotation.x,dy=e.clientY-rotation.y;if(Math.hypot(dx,dy)<8)return;const t=current();t.autoFaceNet=false;t.heading=(Math.round((Math.atan2(dy,dx)*180/Math.PI+90+360)/5)*5)%360;sync()},{passive:false});
  function finishRotation(e){if(!rotation||rotation.pointer!==e.pointerId)return;const prior=rotation;rotation=null;if(e.type==='pointercancel'){state.whiteboard=prior.before;sync()}else if(JSON.stringify(board())!==JSON.stringify(prior.before)){history.push(prior.before);if(history.length>40)history.shift();save();sync()}if(prior.el.hasPointerCapture(e.pointerId))prior.el.releasePointerCapture(e.pointerId)}
  document.addEventListener('pointerup',finishRotation);document.addEventListener('pointercancel',finishRotation);document.addEventListener('lostpointercapture',finishRotation);
  document.addEventListener('keydown',e=>{const handle=e.target.closest('[data-wb-rotate]'),token=e.target.closest('[data-wb-token]');if(!handle&&!token)return;const key=e.key.toLowerCase();let turn=0;if(handle){turn=['arrowright','arrowup','enter',' '].includes(key)?1:['arrowleft','arrowdown'].includes(key)?-1:0;selected=handle.dataset.wbRotate}else if(['q','e'].includes(key)){selected=token.dataset.wbToken;turn=key==='e'?1:-1}const t=current();if(!turn||!['a','b'].includes(t.team))return;e.preventDefault();if(!e.repeat)remember();t.autoFaceNet=false;t.heading=(t.heading+turn*(e.shiftKey?15:5)+360)%360;save();sync()});
  // The language switch updates labels first; rebuild units without changing saved metre values.
  document.addEventListener('click',e=>{if(e.target.closest('[data-language]')&&document.getElementById('wb-stage'))redraw()});
  // Animation previews are transient; editable snapshots stay in state.whiteboard.
  window.RoundnetBoard={
    snapshot:()=>clone(board()),range,selected:()=>selected,
    isPreview:()=>!!previewBoard,
    load(data){previewBoard=null;state.whiteboard=clone(data);history=[];annotationId=null;tool='move';if(!board().tokens.some(t=>t.id===selected))selected='a1';},
    preview(data){
      previewBoard=data;
      const layer=document.querySelector('.wb-token-layer');if(!layer)return;
      const ids=[...layer.querySelectorAll('[data-wb-token]')].map(e=>e.dataset.wbToken).join('|');
      if(ids!==board().tokens.map(t=>t.id).join('|'))layer.innerHTML=board().tokens.map(tokenHTML).join('');
      const stage=document.querySelector('#wb-stage'),annotations=JSON.stringify(board().annotations);
      if(stage.dataset.rallyAnnotations!==annotations){stage.querySelector('.wb-drawing-layer')?.remove();stage.querySelector('.wb-label-layer')?.remove();stage.insertAdjacentHTML('beforeend',annotationLayer());stage.dataset.rallyAnnotations=annotations;}
      sync();
    },
    clearPreview(){previewBoard=null;},
    setView(value){zoom=value==='full'?false:value==='detail'?'detail':true;},
    prepareAnimation(){zoom=true;tool='move';mode='free';},
  };
  render();
})();
