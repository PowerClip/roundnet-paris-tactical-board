/* Pure rally playback: board snapshots remain immutable. */
(function(root){
  const copy=x=>JSON.parse(JSON.stringify(x));
  const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
  const duration=f=>clamp(Number(f.duration)||1.5,.4,6);
  const total=frames=>frames.slice(1).reduce((sum,f)=>sum+duration(f),0);
  function locate(frames,time){
    const end=total(frames);time=clamp(time,0,end);
    if(frames.length<2)return {from:0,to:0,progress:1,time,end};
    let start=0;
    for(let i=1;i<frames.length;i++){
      const seconds=duration(frames[i]);
      if(time<start+seconds||i===frames.length-1)return {from:i-1,to:i,progress:clamp((time-start)/(seconds*.85),0,1),time,end};
      start+=seconds;
    }
  }
  function control(a,b,mid){return mid?{x:2*mid.x-(a.x+b.x)/2,y:2*mid.y-(a.y+b.y)/2}:{x:(a.x+b.x)/2,y:(a.y+b.y)/2}}
  function point(a,b,mid,t){const c=control(a,b,mid),s=1-t;return {x:clamp(s*s*a.x+2*s*t*c.x+t*t*b.x,25,975),y:clamp(s*s*a.y+2*s*t*c.y+t*t*b.y,25,975)}}
  function sample(frames,time){
    const loc=locate(frames,time),a=frames[loc.from].board,b=frames[loc.to].board,t=loc.progress;
    if(t>=1)return {board:copy(b),...loc};
    const board=copy(a),target=new Map(b.tokens.map(v=>[v.id,v]));
    board.tokens=board.tokens.map(old=>{
      const next=target.get(old.id);if(!next)return old;
      const ball=['ball','attack'].includes(old.team),u=ball?t:t*t*(3-2*t),position=point(old,next,frames[loc.to].paths?.[old.id],u);
      const token={...old,...position};
      if(!ball){
        // Once the service leaves the hand, interpolate the free ball normally.
        if(t>0&&old.pose==='serve'&&next.pose!=='serve')token.pose='auto';
        token.autoFaceNet=old.autoFaceNet!==false&&next.autoFaceNet!==false;
        if(token.autoFaceNet)token.heading=(Math.atan2(500-token.y,500-token.x)*180/Math.PI+450)%360;
        else{const diff=((next.heading-old.heading+540)%360)-180;token.heading=((old.heading+diff*u)%360+360)%360;}
      }
      return token;
    });
    return {board,...loc};
  }
  const api={duration,total,locate,point,control,sample};
  if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.RoundnetRally=api;
})(globalThis);
