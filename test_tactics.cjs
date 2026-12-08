const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const rally = require('./rally-geometry.js');
function harness(saved={}) {
  const events = {};
  const ctx = {state:structuredClone(saved), court:()=>'', save(){},render(){ctx.html=ctx.court()},toast(){},icon:()=>'',esc:s=>String(s),title:()=>'', Event:class{},
    document:{addEventListener:(name,fn)=>(events[name]??=[]).push(fn),querySelector:()=>null,querySelectorAll:()=>[],getElementById:()=>null}};
  ctx.window=ctx;ctx.dispatchEvent=()=>{};vm.createContext(ctx);
  vm.runInContext(fs.readFileSync(__dirname+'/range-geometry.js','utf8'),ctx);
  vm.runInContext(fs.readFileSync(__dirname+'/whiteboard.js','utf8'),ctx);
  ctx.click=dataset=>events.click.forEach(fn=>fn({target:{closest:s=>s==='button'?{dataset,hasAttribute:()=>false}:null}}));
  ctx.doubleRotate=id=>events.dblclick.forEach(fn=>fn({preventDefault(){},target:{closest:s=>s==='[data-wb-rotate]'?{dataset:{wbRotate:id}}:null}}));
  ctx.angle=(key,value)=>events.change.forEach(fn=>fn({target:{dataset:{serviceAngle:key},value:String(value)}}));
  ctx.advanced=(key,value)=>events.change.forEach(fn=>fn({target:{dataset:{advancedField:key},value:String(value)}}));
  ctx.snapshot=()=>JSON.parse(JSON.stringify(ctx.RoundnetBoard.snapshot()));
  return ctx;
}
const c=harness();
assert.equal(c.snapshot().tokens.length,5);
assert.equal((c.html.match(/data-role="attack"/g)||[]).length,2);
assert.equal((c.html.match(/data-role="defense"/g)||[]).length,2);
assert(!c.html.includes('type="range"'));
assert(!c.html.includes('wb-ball-section'));
assert(!c.html.includes('Balle normale'));
assert(c.html.includes('wb-ball-mark'));
assert.equal(c.RoundnetBoard.range().size,500);
assert(!c.html.includes('wb-heat-mask'));
const originalBall=c.snapshot().tokens.find(t=>t.team==='attack');
c.click({rangeAction:'toggle'});
assert.equal(c.snapshot().attack.visible,false);
assert(!c.html.includes('wb-visible-attack-range'));
assert.deepEqual(c.snapshot().tokens.find(t=>t.team==='attack'),originalBall);
const reloaded=harness(c.state);
assert.equal(reloaded.snapshot().attack.visible,false);
assert.equal(reloaded.snapshot().tokens.length,5);
c.click({rangeAction:'toggle'});assert(c.html.includes('wb-visible-attack-range'));
c.click({attackingTeam:'b'});assert.equal(c.snapshot().attackingTeam,'b');
c.click({wb:'undo'});assert.equal(c.snapshot().attackingTeam,'a');
// Double-click restores automatic facing and supports undo and reload.
c.click({wbPick:'b2'});c.click({turn:'15'});
const manual=c.snapshot().tokens.find(t=>t.id==='b2');assert.equal(manual.autoFaceNet,false);
c.doubleRotate('b2');
let restored=c.snapshot().tokens.find(t=>t.id==='b2');assert.equal(restored.autoFaceNet,true);assert.equal(restored.heading,270);
assert.equal(harness(c.state).snapshot().tokens.find(t=>t.id==='b2').autoFaceNet,true);
c.click({wb:'undo'});assert.equal(c.snapshot().tokens.find(t=>t.id==='b2').heading,manual.heading);
c.doubleRotate('b2');c.click({wbMove:'down'});
restored=c.snapshot().tokens.find(t=>t.id==='b2');assert.notEqual(restored.heading,270);assert.equal(restored.autoFaceNet,true);
// All old ball configurations migrate to one ball, retaining the preferred position.
const base=c.snapshot(),players=base.tokens.filter(t=>['a','b'].includes(t.team));
const normal={id:'ball-3',team:'ball',label:'3',x:700,y:600};
const attack={id:'attack-ball',team:'attack',label:'R',x:410,y:450};
for(const balls of [[],[normal],[attack],[normal,attack]]) {
 const legacy={...base,tokens:[...players,...balls]};
 const app=harness({whiteboard:legacy,rally:{frames:[{board:structuredClone(legacy),paths:{'ball-3':{x:650,y:550}}}]}});
 const actual=app.snapshot(),ball=actual.tokens.find(t=>t.team==='attack');
 assert.equal(actual.tokens.length,5);
 assert.equal(ball.id,'attack-ball');assert.equal(ball.label,'PS');
 const preferred=balls.find(t=>t.team==='attack')||balls[0];
 assert.equal(ball.x,preferred?.x??500);assert.equal(ball.y,preferred?.y??480);
 assert.equal(app.state.rally.frames[0].board.tokens.length,5);
 if(balls.length===1&&balls[0]===normal)assert.deepEqual(JSON.parse(JSON.stringify(app.state.rally.frames[0].paths['attack-ball'])),{x:650,y:550});
 app.click({wbPick:'attack-ball'});app.click({wbMove:'right'});
 assert.equal(app.snapshot().tokens.find(t=>t.team==='attack').x,ball.x+2.5);
}
const last=c.snapshot();last.tokens.find(t=>t.team==='attack').x+=100;last.attackingTeam='b';
const frames=[{board:base,duration:1},{board:last,duration:1}];
for(const time of [0,.5,1]) {
 const sampled=rally.sample(frames,time).board;c.RoundnetBoard.preview(sampled);c.court();
 assert.equal(c.snapshot().tokens.length,5);
}
c.RoundnetBoard.clearPreview();
console.log('Tactics: single-ball migration, movement, zone toggle, persistence, roles and animation passed.');
// Individual postures override team defaults and survive reload/undo.
const poses=harness();
poses.click({playerPose:'defense'});assert(poses.html.includes('data-role="defense"'));
assert.equal(poses.snapshot().tokens[0].pose,'defense');
poses.click({playerPose:'pass'});assert(poses.html.includes('data-role="pass"'));
poses.click({playerPose:'serve'});
let serving=poses.snapshot(),server=serving.tokens[0],held=serving.tokens.find(t=>t.team==='attack');
assert.equal(server.pose,'serve');assert.equal(held.x,464);assert.equal(held.y,360);
assert(poses.html.includes('data-service-sector="right-straight"'));
poses.click({serviceChoice:'right-cut'});poses.click({serviceChoice:'left-reverse'});
assert(poses.html.includes('data-service-sector="right-cut"'));
assert(poses.html.includes('data-service-sector="left-reverse"'));
poses.click({turn:'15'});serving=poses.snapshot();server=serving.tokens[0];held=serving.tokens.find(t=>t.team==='attack');
assert(Math.abs(Math.hypot(held.x-server.x,held.y-server.y)-Math.hypot(36,20))<1e-6);
poses.click({wbMove:'right'});assert.equal(poses.snapshot().tokens[0].x,502.5);
assert.equal(harness(poses.state).snapshot().tokens[0].services['right-cut'],true);
const resource=require('./resource-core.js').validate({version:1,kind:'image',board:poses.snapshot()});
assert.equal(resource.board.tokens[0].pose,'serve');assert.equal(resource.board.tokens[0].services['left-reverse'],true);
poses.click({wbPick:'b1'});poses.click({playerPose:'serve'});
assert.equal(poses.snapshot().tokens.filter(t=>t.pose==='serve').length,1);
assert.equal(poses.snapshot().tokens.find(t=>t.id==='b1').pose,'serve');
poses.click({wb:'undo'});assert.equal(poses.snapshot().tokens[0].pose,'serve');
const beforeRelease=poses.snapshot();poses.click({wbPick:'attack-ball'});poses.click({wbMove:'down'});
const afterRelease=poses.snapshot();assert(!afterRelease.tokens.some(t=>t.pose==='serve'));
const mid=rally.sample([{board:beforeRelease,duration:1},{board:afterRelease,duration:1}],.4).board;
assert(!mid.tokens.some(t=>t.pose==='serve'));
const geometry=require('./range-geometry.js');
const none=Object.fromEntries(geometry.SERVICE_KEYS.map(k=>[k,false]));
assert.equal(geometry.serviceSectors({x:500,y:340,services:none}).length,0);
const right=geometry.serviceSectors({x:500,y:340,services:{...none,'right-cut':true}})[0];
const left=geometry.serviceSectors({x:500,y:340,services:{...none,'left-cut':true}})[0];
right.points.forEach((p,i)=>{const q=left.points.at(-1-i);assert(Math.abs(p[0]+q[0]-1000)<1e-6);assert(Math.abs(p[1]-q[1])<1e-6)});
const played=harness();played.RoundnetBoard.preview(mid);assert(!played.snapshot().tokens.some(t=>t.pose==='serve'));
console.log('PASS player postures, held ball, service choices/mirroring, undo, resource persistence and service release playback');

// Handed service origins rotate with the player, and both hourglass halves share the net.
const handPlayer={x:500,y:340,heading:180,services:{...none,'right-straight':true,'left-straight':true}};
const handSectors=geometry.serviceSectors(handPlayer);
assert.equal(handSectors.length,2);assert.equal(handSectors[0].origin.x,464);assert.equal(handSectors[1].origin.x,536);
for(const s of handSectors){
 assert.deepEqual(s.incoming[0],[s.origin.x,s.origin.y]);
 assert.deepEqual(s.contacts[12],[500,500]);
 for(const p of s.contacts)assert(Math.hypot(p[0]-500,p[1]-500)<=geometry.CLEARANCE_RADIUS+1e-6);
 assert(Math.hypot(s.contacts[0][0]-s.contacts.at(-1)[0],s.contacts[0][1]-s.contacts.at(-1)[1])>40);
 s.contacts.forEach((p,i)=>{
   const ux=p[0]-s.origin.x,uy=p[1]-s.origin.y,vx=s.points[i][0]-p[0],vy=s.points[i][1]-p[1];
   assert(Math.abs(ux*vy-uy*vx)<1e-6);assert(ux*vx+uy*vy>0);
 });
 const edge=s.points[0], oldHalfWidth=360*Math.sin(8*Math.PI/180);
 assert(Math.abs((edge[0]-500)*-Math.sin(s.axis)+(edge[1]-500)*Math.cos(s.axis))>oldHalfWidth);
 const vx=500-s.origin.x,vy=500-s.origin.y,ox=s.points[12][0]-500,oy=s.points[12][1]-500;
 assert(Math.abs(vx*oy-vy*ox)<1e-6);assert(vx*ox+vy*oy>0);
}
const rotation=geometry.serviceOrigin({x:500,y:340,heading:90},'right');assert.equal(rotation.x,520);assert.equal(rotation.y,376);
const adjustable=harness();adjustable.click({playerPose:'serve'});adjustable.click({serviceChoice:'right-cut'});
adjustable.angle('right-cut',7);assert.equal(adjustable.snapshot().tokens[0].serviceAngles['right-cut'],7);
adjustable.click({serviceHand:'left'});assert.equal(adjustable.snapshot().tokens.find(t=>t.team==='attack').x,536);
const persisted=harness(adjustable.state).snapshot();assert.equal(persisted.tokens[0].serviceHand,'left');assert.equal(persisted.tokens[0].serviceAngles['right-cut'],7);
const validated=require('./resource-core.js').validate({version:1,kind:'animation',board:persisted,frames:[{board:persisted},{board:persisted}]});assert.equal(validated.frames[1].board.tokens[0].serviceAngles['right-cut'],7);assert.equal(validated.board.tokens[0].serviceHand,'left');
adjustable.angle('right-cut',90);assert.equal(adjustable.snapshot().tokens[0].serviceAngles['right-cut'],45);
adjustable.click({wb:'undo'});assert.equal(adjustable.snapshot().tokens[0].serviceAngles['right-cut'],7);
const zero=geometry.serviceSectors({...handPlayer,services:{...none,'right-straight':true,'right-cut':true},serviceAngles:{'right-cut':0}});assert.deepEqual(zero[0].points,zero[1].points);
assert(Math.abs(geometry.serviceSectors({...handPlayer,services:{...none,'right-cut':true}})[0].offset+15*Math.PI/180)<1e-9);
console.log('PASS handed hourglass geometry, angle limits, rotation, undo and saved animation settings');

// Verify physical deflection relative to the incoming direction, on every side of the net.
for(const [x,y,heading] of [[500,660,0],[340,500,90],[500,340,180],[660,500,270]]){
 for(const [key,direction] of [['left-cut',1],['left-reverse',-1],['right-cut',-1],['right-reverse',1]]){
  const sector=geometry.serviceSectors({x,y,heading,services:{...none,[key]:true}})[0];
  sector.contacts.forEach((contact,i)=>{
   const dx=contact[0]-sector.origin.x,dy=contact[1]-sector.origin.y;
   const outX=sector.points[i][0]-contact[0],outY=sector.points[i][1]-contact[1];
   assert((dx*outY-dy*outX)*direction>0,`${key} bends to the correct side at heading ${heading}`);
  });
 }
}
console.log('PASS cut/reverse directions for both hands, all net positions and impact points');

// Advanced settings affect only the selected player, survive hiding/reload and undo.
const advanced=harness();
assert(advanced.html.includes('Mode avancé'));
assert(!advanced.html.includes('data-advanced-field="span"'));
advanced.click({wb:'advanced'});
assert(advanced.html.includes('data-advanced-field="span"'));
advanced.advanced('span',2.1);advanced.advanced('lean',.7);advanced.advanced('heading',123);
assert.equal(advanced.snapshot().tokens[0].span,2.1);
assert.equal(advanced.snapshot().tokens[1].span,1.8);
assert.equal(advanced.snapshot().tokens[0].heading,123);
assert.equal(advanced.snapshot().tokens[0].autoFaceNet,false);
advanced.advanced('heatRadius',3.2);advanced.advanced('offReach',18);
advanced.click({wb:'advanced'});
assert(!advanced.html.includes('data-advanced-field="span"'));
assert.equal(advanced.snapshot().tokens[0].span,2.1);
const savedAdvanced=harness(advanced.state);
assert.equal(savedAdvanced.snapshot().attack.heatRadius,3.2);
assert.equal(savedAdvanced.snapshot().attack.offReach,18);
advanced.click({wb:'undo'});assert.equal(advanced.snapshot().attack.offReach,12);
advanced.advanced('span',99);assert.equal(advanced.snapshot().tokens[0].span,2.4);
advanced.click({playerPose:'serve'});advanced.click({serviceChoice:'left-cut'});
assert(!advanced.html.includes('data-service-angle="left-cut"'));
advanced.click({wb:'advanced'});assert(advanced.html.includes('data-service-angle="left-cut"'));
const serialized=require('./resource-core.js').validate({version:1,kind:'image',board:advanced.snapshot()});
assert.equal(serialized.board.tokens[0].span,2.4);
assert.equal(serialized.board.attack.heatRadius,3.2);
console.log('PASS advanced controls: toggle, per-player settings, bounds, undo, persistence and resource export');
