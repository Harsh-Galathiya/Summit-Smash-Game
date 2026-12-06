/* One deterministic flight and collision model for the guide, AI, and live throws. */
(function(root){
 const P={width:3600,height:1000,gravity:760,windForce:22,step:1/120};
 P.launch=(origin,direction,angle,power)=>{const a=angle*Math.PI/180,s=350+power*12;return{x:origin[0],y:origin[1],vx:Math.cos(a)*s*direction,vy:-Math.sin(a)*s,age:0};};
 P.ellipseHit=(a,b,t)=>{
  const x=(a.x-t.x)/t.rx,y=(a.y-t.y)/t.ry,dx=(b.x-a.x)/t.rx,dy=(b.y-a.y)/t.ry;
  const A=dx*dx+dy*dy,C=x*x+y*y-1;if(C<=0)return 0;if(A<1e-12)return null;
  const B=2*(x*dx+y*dy),D=B*B-4*A*C;if(D<0)return null;
  const r=(-B-Math.sqrt(D))/(2*A);return r>=0&&r<=1?r:null;
 };
 P.advance=(p,dt,wind,ground,target)=>{
  const ax=wind*P.windForce,b={x:p.x+p.vx*dt+.5*ax*dt*dt,y:p.y+p.vy*dt+.5*P.gravity*dt*dt};
  const enemy=target?P.ellipseHit(p,b,target):null;
  let terrain=null;const samples=Math.max(1,Math.ceil(Math.hypot(b.x-p.x,b.y-p.y)/8));
  for(let j=1;j<=samples;j++){const t=j/samples,x=p.x+(b.x-p.x)*t,y=p.y+(b.y-p.y)*t;if(x<0||x>P.width||y<ground(x))continue;
   let lo=(j-1)/samples,hi=t;for(let i=0;i<12;i++){const m=(lo+hi)/2,qx=p.x+(b.x-p.x)*m,qy=p.y+(b.y-p.y)*m;if(qy>=ground(qx))hi=m;else lo=m;}terrain=hi;break;
  }
  const type=enemy!==null&&(terrain===null||enemy<=terrain)?'fighter':terrain!==null?'ground':null;
  const f=type==='fighter'?enemy:type==='ground'?terrain:1;
  p.x+=(b.x-p.x)*f;p.y+=(b.y-p.y)*f;p.vx+=ax*dt*f;p.vy+=P.gravity*dt*f;p.age+=dt*f;
  if(type)return{type,x:p.x,y:p.y};
  if(p.x<-100||p.x>P.width+100||p.y>P.height+100||p.age>12)return{type:'miss',x:p.x,y:p.y};
  return null;
 };
 P.forecast=(origin,dir,angle,power,wind,ground,target)=>{
  const p=P.launch(origin,dir,angle,power),pts=[[p.x,p.y]];let hit=null;
  for(let n=0;n<1440;n++){hit=P.advance(p,P.step,wind,ground,target);if(n%5===0||hit)pts.push([p.x,p.y]);if(hit)break;}
  return{...p,pts,hit:hit||{type:'miss',x:p.x,y:p.y}};
 };
 // The visible guide needs only its first second, not a full AI collision search.
 P.guide=(origin,dir,angle,power,wind,ground,target,maxPoints=26)=>{
  const p=P.launch(origin,dir,angle,power),pts=[[p.x,p.y]];
  for(let n=0;n<1440&&pts.length<maxPoints;n++){
   const hit=P.advance(p,P.step,wind,ground,target);
   if(n%5===0||hit)pts.push([p.x,p.y]);if(hit)break;
  }return pts;
 };
 function shotHit(origin, direction, angle, power, wind, ground, target) {
  const shot = P.launch(origin, direction, angle, power);
  for (let step = 0; step < 1440; step++) {
   const hit = P.advance(shot, P.step, wind, ground, target);
   if (hit) return hit;
  }
  return null;
 }

 let lastPreferred;
 let lastOrder;
 function orderedCandidates(preferred) {
  if (lastOrder && preferred === lastPreferred) return lastOrder;
  const candidates = [];
  for (let angle = 30; angle <= 62; angle += 2) {
   for (let power = 28; power <= 100; power++) {
    const anglePenalty = Math.abs(angle - preferred) * 4;
    const powerPenalty = Math.abs(power - 72) * .08;
    candidates.push({ angle, power, anglePenalty, powerPenalty, rank: candidates.length });
   }
  }
  candidates.sort((a, b) =>
   (a.anglePenalty + a.powerPenalty) - (b.anglePenalty + b.powerPenalty) || a.rank - b.rank
  );
  lastPreferred = preferred;
  lastOrder = candidates;
  return candidates;
 }

 P.createSolver = (origin, direction, wind, ground, target, preferred = 44) => {
  const candidates = orderedCandidates(preferred);
  let bestScore = Infinity;
  let bestRank = Infinity;
  const task = { done: false, result: null, evaluated: 0, step(maxCandidates = 12, budgetMs = 2) {
   const started = budgetMs === Infinity ? 0 : performance.now();
   for (let n = 0; n < maxCandidates && !task.done; n++) {
    const candidate = candidates[task.evaluated];
    // Impact distance can only add to the score, so higher bounds cannot win.
    if (!candidate || candidate.anglePenalty + candidate.powerPenalty > bestScore + 1e-9) {
     task.done = true;
     break;
    }
    const { angle, power, anglePenalty, powerPenalty, rank } = candidate;
    const hit = shotHit(origin, direction, angle, power, wind, ground, target);
    if (hit?.type === 'fighter') {
     const score = anglePenalty + Math.abs(hit.y - target.y) * .05 + powerPenalty;
     if (score < bestScore || (score === bestScore && rank < bestRank)) {
      bestScore = score;
      bestRank = rank;
      task.result = { angle, power };
     }
    }
    task.evaluated++;
    if (task.evaluated === candidates.length) task.done = true;
    if (budgetMs !== Infinity && performance.now() - started >= budgetMs) break;
   }
   return task.done;
  }};
  return task;
 };
 P.solve=(origin,dir,wind,ground,target,preferred=44)=>{
  const task=P.createSolver(origin,dir,wind,ground,target,preferred);
  while(!task.done)task.step(128,Infinity);return task.result;
 };
 root.BattlePhysics=P;if(typeof module!=='undefined')module.exports=P;
})(typeof globalThis!=='undefined'?globalThis:this);
