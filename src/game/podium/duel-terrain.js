/* Terrain geometry is shared by rendering, feet, AI and projectile collision. */
(function(root){
 const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
 const profiles={
  valley:[[0,755],[3600,755]],
  global:[[0,790],[250,790],[380,755],[740,755],[1010,815],[1250,660],[1530,525],[1790,475],[1950,475],[2210,670],[2460,795],[2710,665],[2900,600],[3300,600],[3600,700]],
  dunes:[[0,730],[250,730],[380,700],[740,700],[990,780],[1220,680],[1470,555],[1740,435],[1930,435],[2150,610],[2440,750],[2710,640],[2890,545],[3300,545],[3600,650]],
  pines:[[0,800],[240,800],[390,770],[740,770],[1000,820],[1240,670],[1480,515],[1720,420],[1930,420],[2180,635],[2440,780],[2680,640],[2890,560],[3300,560],[3600,690]]
 };
 function create(id){const points=profiles[id]||profiles.global;return{points,start:[520,3080],height(x){x=clamp(x,0,3600);for(let i=1;i<points.length;i++){if(x<=points[i][0]){const a=points[i-1],b=points[i],u=(x-a[0])/(b[0]-a[0]),s=u*u*(3-2*u);return a[1]+(b[1]-a[1])*s;}}return points.at(-1)[1];}};}
 // Finger travel for full power. The aiming ring on screen uses the same length.
 const pullRadius=height=>clamp(height*.36,95,165);
 class SlingAim{
  begin(x,y,height){this.start=[x,y];this.tip=[x,y];this.radius=pullRadius(height);this.value={valid:false,power:0,angle:44,dx:0,dy:0};return this.value;}
  move(x,y){if(!this.start)return{valid:false};const dx=this.start[0]-x,dy=y-this.start[1],length=Math.hypot(dx,dy),scale=Math.min(1,this.radius/Math.max(1,length));this.tip=[this.start[0]-dx*scale,this.start[1]+dy*scale];return this.value={valid:dx>=8&&length>=18,angle:Math.round(clamp(Math.atan2(dy,dx)*180/Math.PI,18,78)),power:Math.round(clamp(length/this.radius*100,20,100)),dx,dy};}
  release(x,y){const value=this.move(x,y);this.cancel();return value;}
  cancel(){this.start=null;this.tip=null;}
 }
 const api={create,profiles,SlingAim,pullRadius};root.DuelTerrain=api;if(typeof module!=='undefined')module.exports=api;
})(typeof globalThis!=='undefined'?globalThis:this);
