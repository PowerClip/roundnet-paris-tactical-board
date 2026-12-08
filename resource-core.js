(function(root){
'use strict';
const copy=x=>JSON.parse(JSON.stringify(x));
const num=(x,a,b,f)=>Number.isFinite(x)&&x>=a&&x<=b?x:f;
function board(raw){
 if(!raw||!Array.isArray(raw.tokens))throw Error('Terrain absent.');
 const tokens=['a1','a2','b1','b2','attack-ball'].map(id=>{
  const t=raw.tokens.find(t=>t.id===id);if(!t||!Number.isFinite(t.x)||!Number.isFinite(t.y))throw Error('Position de joueur ou de balle invalide.');
  return {id,label:id==='attack-ball'?'PS':id.toUpperCase(),team:id==='attack-ball'?'attack':id[0],x:num(t.x,25,975,500),y:num(t.y,25,975,500),span:num(t.span,1.2,2.4,1.8),lean:num(t.lean,0,1,.5),leanCalibrationVersion:2,heading:num(t.heading,0,360,0),autoFaceNet:t.autoFaceNet!==false,serviceHand:t.serviceHand==='left'?'left':'right',serviceAngles:Object.fromEntries(['right-cut','right-reverse','left-cut','left-reverse'].map(key=>[key,num(t.serviceAngles?.[key],0,45,15)])),pose:['auto','defense','pass','serve'].includes(t.pose)?t.pose:'auto',services:Object.fromEntries(['right-straight','right-cut','right-reverse','left-straight','left-cut','left-reverse'].map(key=>[key,typeof t.services?.[key]==='boolean'?t.services[key]:key==='right-straight']))};
 });
 const annotations=(raw.annotations||[]);if(!Array.isArray(annotations)||annotations.length>100)throw Error('Trop d’annotations (100 maximum).');
 const safe=annotations.map((a,i)=>{
  if(!['text','line','arrow','pen'].includes(a.type))throw Error('Annotation inconnue.');
  const row={id:'note-'+(i+1),type:a.type,color:['#294b80','#ad573e','#27785d','#29343a'].includes(a.color)?a.color:'#294b80',x:num(a.x,-1000,1000,0),y:num(a.y,-1000,1000,0)};
  if(a.type==='text')row.text=String(a.text||'').slice(0,120);
  else{if(!Array.isArray(a.points)||a.points.length>1500||a.points.length<2)throw Error('Tracé invalide.');row.points=a.points.map(p=>{if(!Array.isArray(p)||p.length!==2||p.some(v=>!Number.isFinite(v)||v<0||v>1000))throw Error('Tracé invalide.');return [...p]});}
  return row;
 });
 const a=raw.attack||{};
 return {tokens,annotations:safe,nextAnnotation:safe.length+1,nextBall:2,attackingTeam:raw.attackingTeam==='b'?'b':'a',attack:{player:raw.attackingTeam==='b'?'b1':'a1',fan:120,length:6,offReach:num(a.offReach,6,20,12),heatRadius:num(a.heatRadius,1,4,2.6),visible:a.visible!==false,display:a.display==='outline'?'outline':'difficulty'}};
}
function validate(raw){
 if(!raw||raw.version!==1||!['image','animation'].includes(raw.kind))throw Error('Support tactique invalide.');
 if(JSON.stringify(raw).length>220000)throw Error('Cette séquence est trop volumineuse. Réduisez les étapes ou les dessins.');
 const result={version:1,kind:raw.kind,theme:raw.theme==='outdoor'?'outdoor':'classic',view:['full','close','detail'].includes(raw.view)?raw.view:'close',board:board(raw.board)};
 if(raw.kind==='animation'){
  if(!Array.isArray(raw.frames)||raw.frames.length<2||raw.frames.length>40)throw Error('Une animation doit contenir entre 2 et 40 étapes.');
  result.frames=raw.frames.map(f=>{
   const paths={};for(const id of ['a1','a2','b1','b2','attack-ball']){const p=f.paths?.[id];if(p&&Number.isFinite(p.x)&&Number.isFinite(p.y))paths[id]={x:num(p.x,0,1000,500),y:num(p.y,0,1000,500)};}
   return {board:board(f.board),caption:String(f.caption||'').slice(0,160),action:['None','Serve','Pass','Set','Hit','Bounce'].includes(f.action)?f.action:'None',duration:num(f.duration,.4,6,1.5),paths};
  });
 }
 return copy(result);
}
const api={validate};if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.OrbitTactics=api;
})(globalThis);
