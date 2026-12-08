const assert=require('node:assert/strict'),T=require('./resource-core.js');
const board={tokens:['a1','a2','b1','b2','attack-ball'].map((id,i)=>({id,x:350+i*30,y:450,team:id[0],heading:90})),annotations:[{id:'evil" onclick="alert(1)',type:'text',text:'<script>alert(1)</script>',x:300,y:300,color:'url(https://bad.invalid)'}],privateNote:'secret'};
const raw={version:1,kind:'image',theme:'outdoor',view:'close',board,privateNote:'secret'};
const image=T.validate(raw);assert.equal(image.board.tokens.length,5);assert(!JSON.stringify(image).includes('secret'));assert.equal(image.board.annotations[0].id,'note-1');assert.equal(image.board.annotations[0].color,'#294b80');assert.equal(raw.board.annotations[0].id,'evil" onclick="alert(1)');
assert.throws(()=>T.validate({...raw,kind:'animation',frames:[]}),/2 et 40/);
const animation=T.validate({...raw,kind:'animation',frames:[{board,caption:'Passe'},{board,caption:'Attaque',paths:{a1:{x:550,y:300}}}]});assert.equal(animation.frames.length,2);assert.equal(animation.frames[1].paths.a1.x,550);
assert.throws(()=>T.validate({...raw,board:{...board,annotations:[{type:'pen',points:[[1,'<svg>'],[2,3]]}]}}),/Tracé/);
console.log('PASS tactical resource validation and snapshots');
