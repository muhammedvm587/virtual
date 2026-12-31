// Metres in each ship's own frame. Positive Z points towards the bow.
export const deckHeight=6.02;
export const loungeRows=[-22,-12,4,13];
export function deckOpen(x,z,id='liner'){
 if(id!=='liner'){
   if(!['cargo1','cargo2'].includes(id)||!Number.isFinite(x)||!Number.isFinite(z))return false;
   const a=Math.abs(x);
   if(z< -26.1||z>27.5||a>(z>21?4.8:6.28))return false;
   if(z< -19.1){
     if(a>4.55)return false;
     if(z< -24.5&&a<3.6)return false;
   }
   if(Math.abs(z+19.5)<.45&&a>1.55)return false;
   if(a<5.28&&((z> -17.3&&z<1.52)||(z>3.84&&z<19.1)))return false;
   return true;
 }
 if(!Number.isFinite(x)||!Number.isFinite(z)||z< -34.6||z>30.4)return false;
 const a=Math.abs(x);
 if(a>(z>23?4.95:z< -31?6.1:6.45))return false;
 if((Math.abs(z+31)<.42||Math.abs(z-23)<.42)&&a>1.8)return false;
 if(a>2.61&&a<6.1&&loungeRows.some(row=>Math.abs(z-row)<2.36))return false;
 return true;
}
export function deckPose(v,x,z,angle){
 const a=v.yaw+Math.PI,c=Math.cos(a),s=Math.sin(a);
 return {x:v.x+c*x+s*z,z:v.z-s*x+c*z,y:deckHeight,yaw:angle+a};
}
export function aboard(player,v){
 const x=(Math.random()-.5)*(v.cruise?4.6:7.8),z=v.cruise?-26+Math.random()*44:-24.1+Math.random()*3.7;
 player.spawn(v.x,v.z,deckHeight,v.yaw,-.08);
 player.deck={v,x,z,heading:v.yaw};
 followDeck(player);
}
export function followDeck(player){
 const d=player.deck;
 if(!d)return false;
 const p=deckPose(d.v,d.x,d.z,0);
 const changed=player.x!==p.x||player.z!==p.z||d.heading!==d.v.yaw;
 player.x=p.x;player.z=p.z;player.yaw+=d.v.yaw-d.heading;
 d.heading=d.v.yaw;
 return changed;
}
export function walkDeck(player,dt,a,f){
 const d=player.deck,angle=player.yaw-d.heading-Math.PI;
 const c=Math.cos(angle),s=Math.sin(angle),m=Math.hypot(a,f);
 const distance=dt*(player.run||player.keys.has('ShiftLeft')||player.keys.has('ShiftRight')?6:3.7)/Math.max(1,m);
 const n=Math.max(1,Math.ceil(distance/.1)),dx=(c*a-s*f)*distance/n,dz=(-s*a-c*f)*distance/n;
 const x=d.x,z=d.z,wasMoving=!!player.speed;
 for(let i=0;i<n;i++){
   if(deckOpen(d.x+dx,d.z,d.v.id))d.x+=dx;
   if(deckOpen(d.x,d.z+dz,d.v.id))d.z+=dz;
 }
 player.speed=dt?Math.hypot(d.x-x,d.z-z)/dt:0;
 return followDeck(player)||wasMoving||!!player.speed;
}
