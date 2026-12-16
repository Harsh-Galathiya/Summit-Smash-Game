/* DOM-free camera and impact bodies, kept portable for a future native renderer. */
(function(root){
 const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
 class ImpactBody{
  constructor(x){this.reset(x);}
  reset(x){this.x=x;this.lift=0;this.vx=0;this.vy=0;this.angle=0;this.spin=0;}
  impulse(velocity,damage){const dir=velocity<0?-1:1;this.vx+=dir*clamp(Math.abs(velocity)*.2,100,340)*(damage/26);this.vy=Math.max(this.vy,120+damage*2);this.spin=dir*95;}
  step(dt,width,ground){const oldGround=ground?ground(this.x):0,oldY=oldGround-this.lift,airborne=this.lift>.01||this.vy>0,drag=airborne?2.6:8;
   this.x+=this.vx*(1-Math.exp(-drag*dt))/drag;this.vx*=Math.exp(-drag*dt);
   this.lift=(ground?ground(this.x):0)-(oldY-this.vy*dt+650*dt*dt);this.vy-=1300*dt;
   if(this.lift<0){this.lift=0;this.vy=Math.abs(this.vy)>80?-this.vy*.16:0;}
   this.spin+=(-this.angle*48-this.spin*12)*dt;this.angle+=this.spin*dt;
   const bounded=clamp(this.x,200,width-200);if(bounded!==this.x){this.x=bounded;this.vx*=-.12;}
   if(Math.abs(this.vx)<.5)this.vx=0;if(this.lift<.1&&Math.abs(this.vy)<5)this.vy=0;
  }
 }
 /*
  Joint spring rig: every joint chases its animated target pose through a damped spring,
  and the body's own motion pushes on the springs, so limbs lag, overshoot and settle.
  Angles are degrees in the fighter's local (facing-right) space; positive turns clockwise,
  so a hanging limb swings backward and an upright part (torso, head) leans forward.
  squatY is the hip drop in pixels. Step it with a fixed dt.
  f: natural frequency (Hz), z: damping ratio, gx: kick per px/s of local horizontal
  velocity change (legs use gxAir while airborne), gy: kick per px/s of upward velocity change,
  gs: kick per deg/s of body spin change, air: stiffness kept while airborne (floppier in flight).
 */
 // Tuned close to critical damping: joints settle in about 0.2 s with at most one small
 // rebound. Legs ignore horizontal knockback while grounded, so the feet stay planted.
 const RIG_JOINTS={
  torso:{f:7,z:.75,gx:-.06,gy:0,gs:-.06,air:.85,min:-18,max:18},
  head:{f:6.5,z:.65,gx:-.12,gy:.05,gs:-.1,air:.8,min:-25,max:25},
  armL:{f:10,z:.65,gx:1,gy:-.1,gs:-.12,air:.8,min:-180,max:180,circular:true},
  armR:{f:7,z:.7,gx:.8,gy:-.12,gs:-.15,air:.75,min:-180,max:180,circular:true},
  elbowL:{f:11,z:.85,gx:.12,gy:-.03,gs:-.03,air:.85,min:-145,max:25},
  elbowR:{f:9,z:.85,gx:.12,gy:-.03,gs:-.03,air:.85,min:-100,max:8},
  wristL:{f:10,z:1,gx:0,gy:0,gs:0,air:1,min:-110,max:20},
  legL:{f:9,z:.85,gx:0,gxAir:.25,gy:0,gs:-.08,air:.75,min:-30,max:30},
  legR:{f:9,z:.85,gx:0,gxAir:.25,gy:0,gs:-.08,air:.75,min:-30,max:30},
  squatY:{f:7,z:.7,gx:0,gy:.5,gs:0,air:.85,min:-10,max:12},
 };
 const RIG_KEYS=Object.keys(RIG_JOINTS);
 class JointRig{
  constructor(){this.joints={};for(const k of RIG_KEYS)this.joints[k]={a:0,w:0};this.primed=false;this.vx=0;this.vy=0;this.spin=0;}
  snap(target,body){for(const k of RIG_KEYS){const j=this.joints[k],p=RIG_JOINTS[k],a=Number.isFinite(target[k])?target[k]:0;j.a=p.circular?((a+180)%360+360)%360-180:clamp(a,p.min,p.max);j.w=0;}
   this.vx=body?body.vx:0;this.vy=body?body.vy:0;this.spin=body?body.spin:0;this.primed=true;}
  kick(key,velocity){const j=this.joints[key];if(j&&Number.isFinite(velocity))j.w+=velocity;}
  // A cup strike lands on the upper body: head and chest snap back first (this beats the
  // forward lean from knockback inertia), arms fling forward, hips buckle.
  hit(damage){const s=clamp(damage/26,0,1.5);this.kick('head',-620*s);this.kick('torso',-300*s);this.kick('armL',-260*s);this.kick('armR',-200*s);this.kick('squatY',90*s);}
  step(dt,target,body,facing){
   if(!this.primed||!(dt>0)){if(!this.primed)this.snap(target,body);return;}
   const dvx=(body.vx-this.vx)*facing,dvy=body.vy-this.vy,dspin=(body.spin-this.spin)*facing;
   this.vx=body.vx;this.vy=body.vy;this.spin=body.spin;
   const air=clamp(body.lift/26,0,1);
   for(const k of RIG_KEYS){
    const p=RIG_JOINTS[k],j=this.joints[k],goal=Number.isFinite(target[k])?target[k]:j.a;
    const gx=p.gxAir===undefined?p.gx:p.gx+(p.gxAir-p.gx)*air;
    j.w+=gx*dvx+p.gy*dvy+p.gs*dspin;
    const om=2*Math.PI*p.f*Math.sqrt(1-air*(1-p.air));
    const error=p.circular?((goal-j.a)%360+540)%360-180:goal-j.a;
    j.w+=(om*om*error-2*p.z*om*j.w)*dt;
    j.a+=j.w*dt;
    if(p.circular)j.a=((j.a+180)%360+360)%360-180;
    if(j.a<p.min){j.a=p.min;if(j.w<0)j.w*=-.2;}else if(j.a>p.max){j.a=p.max;if(j.w>0)j.w*=-.2;}
    if(!Number.isFinite(j.a)||!Number.isFinite(j.w)){j.a=clamp(Number.isFinite(goal)?goal:0,p.min,p.max);j.w=0;}
   }
  }
  pose(){const o={};for(const k of RIG_KEYS)o[k]=this.joints[k].a;return o;}
 }
 class FollowCamera{
  constructor(width,height){this.worldWidth=width;this.worldHeight=height;this.x=0;this.y=0;this.height=height;}
  reset(focus,aspect){this.height=this.worldHeight;this.x=clamp(focus-aspect*this.height*.28,0,this.worldWidth-aspect*this.height);this.y=0;}
  step(dt,{aspect,focus,direction=1,shotY=500,shotVY=0,groundY=780,phase='aim',intro=false}){
   let height=900,y=groundY-height*.8;
   if(intro){height=this.worldWidth/aspect;y=-(height-this.worldHeight)*.6;}
   else if(phase==='flight'){height=1100;y=shotY+shotVY*.1-height*.48;}
   const width=height*aspect;
   const x=clamp(focus-width*(phase==='aim'?(direction>0 ? .28 : .72):.5),0,Math.max(0,this.worldWidth-width));
   const t=1-Math.exp(-dt*(phase==='impact'?9:6));this.height+=(height-this.height)*t;this.x+=(x-this.x)*t;this.y+=(y-this.y)*t;
   this.x=clamp(this.x,0,Math.max(0,this.worldWidth-this.height*aspect));
   // Smoothing must never let a fast rising cup leave the visible safe area.
   // No vertical world clamp: a valid ballistic arc can be above y=0.
   if(phase==='flight'&&!intro){this.y=clamp(this.y,shotY-this.height*.76,shotY-this.height*.22);}
   return this.snapshot(aspect);
  }
  snapshot(aspect){return{x:this.x,y:this.y,width:this.height*aspect,height:this.height};}
 }
 const api={ImpactBody,JointRig,RIG_JOINTS,FollowCamera,clamp};root.DuelModel=api;if(typeof module!=='undefined')module.exports=api;
})(typeof globalThis!=='undefined'?globalThis:this);
