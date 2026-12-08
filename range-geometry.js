/* One drawing unit = 2 cm. IRF July 2026 §1.1–1.2.
   This is a planar coaching guide, not a bounce or shot-feasibility simulation. */
(function(root){
  const NET_RADIUS=22.85, BALL_DIAMETER=33/Math.PI/2, BALL_RADIUS=BALL_DIAMETER/2;
  // Inset the playing surface by the ball radius so the whole ball clears the rim.
  const CLEARANCE_RADIUS=NET_RADIUS-BALL_RADIUS;
  // Default centred attack radius: 5.5 m, between service and outer boundary.
  const CENTER_REACH_SCALE=5.5/2.6;
  function cone(ball,attacker,fanDegrees=120,length=300){
    const dx=500-ball.x,dy=500-ball.y,d=Math.hypot(dx,dy),offNet=d>CLEARANCE_RADIUS+1e-6;
    let angle,half,tangents=[];
    if(offNet){angle=Math.atan2(dy,dx);half=Math.asin(CLEARANCE_RADIUS/d);const phi=Math.atan2(ball.y-500,ball.x-500),alpha=Math.acos(CLEARANCE_RADIUS/d);tangents=[phi-alpha,phi+alpha].map(a=>[500+CLEARANCE_RADIUS*Math.cos(a),500+CLEARANCE_RADIUS*Math.sin(a)])}
    else{const ax=ball.x-attacker.x,ay=ball.y-attacker.y;angle=Math.hypot(ax,ay)>.001?Math.atan2(ay,ax):((attacker.heading||0)-90)*Math.PI/180;half=Math.max(10,Math.min(170,fanDegrees))/2*Math.PI/180}
    const ends=[angle-half,angle+half].map(a=>[ball.x+length*Math.cos(a),ball.y+length*Math.sin(a)]);
    return {offNet,angle,opening:half*360/Math.PI,tangents,ends,path:`M${ball.x} ${ball.y}L${ends[0][0]} ${ends[0][1]}A${length} ${length} 0 0 1 ${ends[1][0]} ${ends[1][1]}Z`};
  }
  // Directional difficulty is a coaching heuristic based on remaining rim clearance.
  function rimClearance(ball,angle){
    const x=ball.x-500,y=ball.y-500,d=Math.hypot(x,y),dot=x*Math.cos(angle)+y*Math.sin(angle);
    const travel=-dot+Math.sqrt(Math.max(0,dot*dot+CLEARANCE_RADIUS*CLEARANCE_RADIUS-d*d));
    return Math.max(0,Math.min(2,travel/CLEARANCE_RADIUS));
  }
  function difficulty(ball,angle){return Math.max(0,1-rimClearance(ball,angle))}
  const clamp01=x=>Math.max(0,Math.min(1,x));
  const smooth=x=>{const t=clamp01(x);return t*t*(3-2*t)};
  function convexHull(points){
    const sorted=points.slice().sort((a,b)=>a[0]-b[0]||a[1]-b[1]);
    const cross=(a,b,c)=>(b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0]);
    const half=items=>{const out=[];for(const p of items){while(out.length>1&&cross(out.at(-2),out.at(-1),p)<=1e-9)out.pop();out.push(p)}return out.slice(0,-1)};
    return half(sorted).concat(half(sorted.slice().reverse()));
  }
  // Close off-set shots keep a broad, powerful edge; only distant balls lose
  // substantial reach on rim-grazing directions.
  function offSetEnvelope(ball,baseRadius=130,centralReach=600){
    const d=Math.hypot(500-ball.x,500-ball.y),angle=d>1e-9?Math.atan2(500-ball.y,500-ball.x):0;
    const t=clamp01(d/CLEARANCE_RADIUS),blend=smooth(t),offNet=d>CLEARANCE_RADIUS;
    const half=offNet?Math.asin(CLEARANCE_RADIUS/d):Math.PI/2;
    const farReach=baseRadius+(centralReach+d-baseRadius)*blend;
    const nearRadius=baseRadius*Math.pow(1-t,1.2);
    // A circular cap stays inside the geometric tangent cone as that cone narrows.
    const capLimit=farReach*Math.sin(half)/(1+Math.sin(half));
    const farRadius=(1-blend)*baseRadius+blend*Math.min(farReach*.28,capLimit*.9);
    const capCentre=farReach-farRadius;
    const grazingReach=(1-blend)*baseRadius+blend*(Math.max(0,d*Math.cos(half))+.18*centralReach);
    const points=[[0,0],[grazingReach*Math.cos(half),grazingReach*Math.sin(half)],[grazingReach*Math.cos(half),-grazingReach*Math.sin(half)]];
    for(let i=0;i<120;i++){
      const a=i*Math.PI/60,c=Math.cos(a),s=Math.sin(a);
      points.push([nearRadius*c,nearRadius*s],[capCentre+farRadius*c,farRadius*s]);
    }
    const c=Math.cos(angle),s=Math.sin(angle);
    const target={offNet,angle,half,farReach,points:convexHull(points).map(([x,y])=>[ball.x+x*c-y*s,ball.y+x*s+y*c])};
    const closeWeight=1-smooth((d/CLEARANCE_RADIUS-1)/2.5);
    if(closeWeight===0)return target;
    const angles=Array.from({length:181},(_,i)=>-half+2*half*i/180);
    for(const p of target.points)if(Math.hypot(p[0]-ball.x,p[1]-ball.y)>1e-8){const a=Math.atan2(p[1]-ball.y,p[0]-ball.x)-angle;angles.push(Math.max(-half,Math.min(half,Math.atan2(Math.sin(a),Math.cos(a)))))}
    angles.sort((a,b)=>a-b);
    const broadPoints=[[ball.x,ball.y]];
    for(const relative of angles){
      const a=angle+relative,impact=clamp01(Math.abs(Math.sin(relative))/Math.sin(half));
      // A rounded cap joins the long grazing rays without a sudden inward turn.
      const broadReach=Math.max(0,d*Math.cos(relative))+centralReach*(.68+.32*Math.sqrt(impact>1-1e-12?0:Math.max(0,1-impact*impact)));
      const reach=broadReach*closeWeight+envelopeReach(ball,a,target)*(1-closeWeight);
      broadPoints.push([ball.x+reach*Math.cos(a),ball.y+reach*Math.sin(a)]);
    }
    return {...target,points:convexHull(broadPoints)};
  }
  // Give the whole easy sector power, rather than just its central direction.
  // The lateral term also prevents close-to-rim shots from abruptly folding in.
  function onSetReach(ball,angle,baseRadius){
    const clearance=rimClearance(ball,angle),d=Math.hypot(500-ball.x,500-ball.y),offset=clamp01(d/CLEARANCE_RADIUS);
    const axis=Math.atan2(500-ball.y,500-ball.x),relative=angle-axis;
    const original=clearance<=1?.35+.65*clearance:1+3.5*Math.pow(clearance-1,1.2);
    const easyPower=2.2*offset*smooth(clearance/.9)*Math.exp(-Math.pow((clearance-1)/.75,2));
    const lateralPower=1.1*offset*offset*Math.pow(Math.sin(relative),2);
    // Fade the central power boost locally; retain the established near-rim range.
    const centralPower=(CENTER_REACH_SCALE-1)*(1-smooth(offset/.6));
    return baseRadius*(original+easyPower+lateralPower+centralPower);
  }
  function rimTransition(d){return smooth((d/CLEARANCE_RADIUS-1)/.5)}
  function attackEnvelope(ball,baseRadius=130,centralReach=600){
    const d=Math.hypot(500-ball.x,500-ball.y),axis=d>1e-9?Math.atan2(500-ball.y,500-ball.x):0;
    if(d<=CLEARANCE_RADIUS){
      // Close the backward side only at the rim. Taking the outer convex outline
      // joins the near and far lobes tangentially, with no inward notch.
      const closeBack=smooth((d/CLEARANCE_RADIUS-.9)/.1);
      const points=Array.from({length:360},(_,i)=>{
        const relative=i*Math.PI/180,angle=axis+relative;
        const r=onSetReach(ball,angle,baseRadius)*(Math.cos(relative)<-1e-9?1-closeBack:1);
        return [ball.x+r*Math.cos(angle),ball.y+r*Math.sin(angle)];
      });
      return {offNet:false,angle:axis,half:Math.PI,farReach:onSetReach(ball,axis,baseRadius),points:convexHull(points)};
    }
    const target=offSetEnvelope(ball,baseRadius,centralReach),blend=rimTransition(d);
    if(blend===1)return target;
    // Continue the rim's wide power profile into the available tangent fan, then
    // ease toward the accepted off-set shape over the next ~20 cm of ball travel.
    const rimBall={x:500-CLEARANCE_RADIUS*Math.cos(axis),y:500-CLEARANCE_RADIUS*Math.sin(axis)};
    const points=[[ball.x,ball.y]];
    // Include the cap's exact corners so resampling cannot pop at the bridge end.
    const angles=Array.from({length:181},(_,i)=>-target.half+2*target.half*i/180);
    for(const p of target.points)if(Math.hypot(p[0]-ball.x,p[1]-ball.y)>1e-8){const a=Math.atan2(p[1]-ball.y,p[0]-ball.x)-axis;angles.push(Math.max(-target.half,Math.min(target.half,Math.atan2(Math.sin(a),Math.cos(a)))))}
    angles.sort((a,b)=>a-b);
    for(const relative of angles){
      const angle=axis+relative;
      const rimAngle=relative;
      const bridge=onSetReach(rimBall,axis+rimAngle,baseRadius)+Math.max(0,d*Math.cos(relative)-CLEARANCE_RADIUS*Math.cos(rimAngle));
      const reach=bridge*(1-blend)+envelopeReach(ball,angle,target)*blend;
      points.push([ball.x+reach*Math.cos(angle),ball.y+reach*Math.sin(angle)]);
    }
    return {...target,farReach:(onSetReach(rimBall,axis,baseRadius)+d-CLEARANCE_RADIUS)*(1-blend)+target.farReach*blend,points:convexHull(points)};
  }
  function shotDifficulty(ball,angle){
    const d=Math.hypot(500-ball.x,500-ball.y);
    if(d<=CLEARANCE_RADIUS)return difficulty(ball,angle);
    const axis=Math.atan2(500-ball.y,500-ball.x),relative=Math.atan2(Math.sin(angle-axis),Math.cos(angle-axis));
    const half=Math.asin(CLEARANCE_RADIUS/d),blend=rimTransition(d);
    const rimBall={x:500-CLEARANCE_RADIUS*Math.cos(axis),y:500-CLEARANCE_RADIUS*Math.sin(axis)};
    const rimAngle=Math.max(-half,Math.min(half,relative));
    const impact=clamp01(d*Math.abs(Math.sin(relative))/CLEARANCE_RADIUS);
    return difficulty(rimBall,axis+rimAngle)*(1-blend)+.36*impact*impact*blend;
  }
  function envelopeReach(ball,angle,envelope){
    const u=[Math.cos(angle),Math.sin(angle)];let reach=0;
    for(let i=0;i<envelope.points.length;i++){
      const p=envelope.points[i],q=envelope.points[(i+1)%envelope.points.length];
      const x=p[0]-ball.x,y=p[1]-ball.y,vx=q[0]-p[0],vy=q[1]-p[1],den=u[0]*vy-u[1]*vx;
      if(Math.abs(den)<1e-10)continue;
      const distance=(x*vy-y*vx)/den,fraction=(x*u[1]-y*u[0])/den;
      if(distance>=0&&fraction>=-1e-8&&fraction<=1+1e-8)reach=Math.max(reach,distance);
    }
    return reach;
  }
  function attackReach(ball,angle,baseRadius,centralReach=600){return envelopeReach(ball,angle,attackEnvelope(ball,baseRadius,centralReach))}
  function offSetShot(ball,angle,centralReach){return {reach:attackReach(ball,angle,130,centralReach),difficulty:shotDifficulty(ball,angle)}}
  function difficultyColor(value){
    const stops=[[105,203,177],[227,183,101],[189,99,86],[64,35,69]],t=Math.max(0,Math.min(1,value))*3,i=Math.min(2,Math.floor(t)),f=t-i;
    return 'rgb('+stops[i].map((v,k)=>Math.round(v+(stops[i+1][k]-v)*f)).join(',')+')';
  }
  // Deliberately schematic service sectors, not measured spin or player ability.
  const SERVICE_KEYS=['right-straight','right-cut','right-reverse','left-straight','left-cut','left-reverse'];
  function serviceChoices(raw){return Object.fromEntries(SERVICE_KEYS.map(key=>[key,typeof raw?.[key]==='boolean'?raw[key]:key==='right-straight']))}
  const SERVICE_ANGLE_KEYS=['right-cut','right-reverse','left-cut','left-reverse'];
  function serviceAngles(raw){return Object.fromEntries(SERVICE_ANGLE_KEYS.map(key=>[key,Number.isFinite(raw?.[key])?Math.max(0,Math.min(45,raw[key])):15]))}
  function serviceOrigin(player,hand){
    const a=(player.heading||0)*Math.PI/180,side=hand==='left'?-1:1;
    // The same local coordinates as the serving silhouette's hands.
    return {x:Math.max(25,Math.min(975,player.x+side*36*Math.cos(a)+20*Math.sin(a))),y:Math.max(25,Math.min(975,player.y+side*36*Math.sin(a)-20*Math.cos(a)))};
  }
  function heldBall(player){return serviceOrigin(player,player.serviceHand==='left'?'left':'right')}
  function serviceSectors(player){
    const choices=serviceChoices(player.services),angles=serviceAngles(player.serviceAngles);
    return SERVICE_KEYS.filter(key=>choices[key]).flatMap(key=>{
      const [hand,type]=key.split('-'),sign=hand==='right'?1:-1,origin=serviceOrigin(player,hand);
      const distance=Math.hypot(500-origin.x,500-origin.y);if(distance<1)return [];
      // Screen coordinates: positive rotation is the incoming trajectory's right.
      // Left-hand cut goes right; left-hand reverse goes left (mirrored for right hand).
      const axis=Math.atan2(500-origin.y,500-origin.x),offset=(type==='straight'?0:angles[key]*(type==='cut'?-1:1)*sign)*Math.PI/180;
      // Aim across the usable width of the net, not a single centre point.
      // Keep the whole ball inside the rim; each impact has its own incoming
      // direction, then applies the selected cut/reverse deflection.
      const contacts=Array.from({length:25},(_,i)=>{
        const lateral=CLEARANCE_RADIUS*(2*i/24-1);
        return [500-Math.sin(axis)*lateral,500+Math.cos(axis)*lateral];
      });
      const points=contacts.map(([x,y])=>{
        const direction=Math.atan2(y-origin.y,x-origin.x)+offset;
        return [x+360*Math.cos(direction),y+360*Math.sin(direction)];
      });
      return [{key,hand,origin,axis,offset,contacts,incoming:[[origin.x,origin.y],...contacts],points}];
    });
  }
  const api={SERVICE_KEYS,SERVICE_ANGLE_KEYS,serviceChoices,serviceAngles,serviceOrigin,heldBall,serviceSectors,CENTER_REACH_SCALE,NET_RADIUS,BALL_DIAMETER,BALL_RADIUS,CLEARANCE_RADIUS,cone,difficulty,difficultyColor,attackEnvelope,onSetReach,shotDifficulty,envelopeReach,attackReach,offSetShot};if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.RoundnetGeometry=api;
})(globalThis);
