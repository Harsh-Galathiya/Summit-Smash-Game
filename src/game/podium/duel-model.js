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
   const bounded=clamp(this.x,400,width-400);if(bounded!==this.x){this.x=bounded;this.vx*=-.12;}
   if(Math.abs(this.vx)<.5)this.vx=0;if(this.lift<.1&&Math.abs(this.vy)<5)this.vy=0;
  }
 }
 class FollowCamera{
  constructor(width,height){this.worldWidth=width;this.worldHeight=height;this.x=0;this.y=0;this.height=height;}
  reset(focus,aspect){this.height=this.worldHeight;this.x=clamp(focus-aspect*this.height*.28,0,this.worldWidth-aspect*this.height);this.y=0;}
  step(dt,{aspect,focus,direction=1,shotY=500,shotVY=0,groundY=780,phase='aim',intro=false,zoom=0,close=0}){
   let height=900+clamp(zoom,0,1)*550-clamp(close,0,1)*200,y=groundY-height*.8;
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
 const api={ImpactBody,FollowCamera,clamp};root.DuelModel=api;if(typeof module!=='undefined')module.exports=api;
})(typeof globalThis!=='undefined'?globalThis:this);
