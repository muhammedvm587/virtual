// Shared coastline coordinates in metres. Keep the original race circuit intact.
export const seaBounds={half:450,shore:181,end:1081};
export const ships=[
 {id:'liner',label:'Malabar Star',cruise:true,x:-78,width:16,length:78,height:22,paint:0x123968},
 {id:'cargo1',label:'Coral Trader',x:69,width:14,length:66,height:17,paint:0x0b606c},
 {id:'cargo2',label:'Monsoon Express',x:124,width:14,length:66,height:17,paint:0x943736}
].map((v,i)=>({...v,ship:true,boat:true,type:'Boat',z:232,yaw:Math.PI,
 dock:v.x-Math.sign(v.x)*(v.width/2+3.5),place:57+i,
 maxSpeed:i?12:14,boostSpeed:i?17:20}));
export const shipPier=(x,z)=>z>=177&&z<=236&&ships.find(v=>Math.abs(x-v.dock)<1.85);
export const boats=[-1,1].map((side,i)=>({
 id:'launch'+i,type:'Boat',boat:true,label:i?'Coral launch':'Lagoon launch',
 x:side*3.45,z:190,yaw:Math.PI,width:2.18,length:5.1,height:1.7,
 maxSpeed:11,boostSpeed:16,paint:i?0xe65d37:0x037d8b
}));
boats.push(...ships);
export function berth(v){
 if(v.ship)return {x:v.dock+Math.sign(v.x)*1.35,z:v.z,yaw:-Math.sign(v.x)*Math.PI/2,pitch:.16,floor:.36};
 return {x:Math.sign(v.x)*1.23,z:190,yaw:-Math.sign(v.x)*Math.PI/2,pitch:-.25,floor:.36};
}
export function seaFit(x,z,w,d){
 const edge=z-d/2;
 return Math.abs(x)+w/2<seaBounds.half && edge>seaBounds.shore && z+d/2<seaBounds.end &&
   (edge>195 || Math.abs(x)-w/2>1.91) &&
   (edge>236.3 || ships.every(v=>Math.abs(x-v.dock)>w/2+2.1));
}
export function onPier(x,z){
 return !!shipPier(x,z)||(Math.abs(x)<1.65&&z>=177&&z<=194.7);
}
export function seaWater(x,z){
 return z>179.5&&z<seaBounds.end&&Math.abs(x)<seaBounds.half&&!onPier(x,z);
}
export function coastWalk(x,z){
 if(z>179)return z<seaBounds.end&&Math.abs(x)<(z<184?154:seaBounds.half);
 return !!shipPier(x,z) || (z>=54&&z<=179&&Math.abs(x)<154) || (z>=179&&z<=194.7&&Math.abs(x)<1.65);
}
// Two sweeping S bends and two 28 m radius hairpins link the seafront to campus.
const left=[[-60,54],[-60,75]];
function arc(cx,cz,r,start,end,n){
 for(let i=1;i<=n;i++){
   const angle=start+(end-start)*i/n;
   left.push([cx+r*Math.cos(angle),cz+r*Math.sin(angle)]);
 }
}
arc(-81,75,21,0,Math.PI/2,22);
left.push([-115,96]);
arc(-115,124,28,-Math.PI/2,-Math.PI*1.5,44);
export const boulevard=[...left,...left.slice().reverse().map(([x,z])=>[-x,z])];
export function coastRoad(x,z){
 if(z<49||z>164)return false;
 const a=Math.abs(x);
 if(a<=60&&z<=73)return true;
 if(Math.abs(x-18)<=12&&z<=152)return true;
 if(z<=75)return Math.abs(a-60)<=12;
 if(z>=140&&a<=115)return true;
 if(a>=115)return Math.abs(Math.hypot(a-115,z-124)-28)<=12;
 if(a>=81)return Math.abs(z-96)<=12;
 return z<=108&&Math.abs(Math.hypot(a-81,z-75)-21)<=12;
}
export const coastStops=[
 {id:51,name:'Coast Market',x:-20,z:139.6,yaw:0,hint:'Walk through the striped entrance to explore the fruit market.'},
 {id:52,name:'Sunset Beach',x:10,z:172,yaw:Math.PI,hint:'Drive onto the sand and park beside the pier. Walk into the waves to swim, or board a boat from the pier.'},
 {id:53,name:'Boat pier',x:0,z:190,yaw:Math.PI,hint:'Stand beside a boat and tap Ride or press R. Dock returns you to the pier.'}
];
export function coastLocation(x,z){
 const port=shipPier(x,z);if(port)return port.place;
 if(seaWater(x,z))return 60;
 if(z>179)return 53;
 if(z>164)return 52;
 if(z>121&&z<140&&x>-36&&x<-6)return 51;
 if(z>=60)return 56;
}


export const coastLamps=[];
let nextLamp=8;
for(let i=1;i<boulevard.length;i++){
 const [x,z]=boulevard[i-1],[u,v]=boulevard[i];
 if((z+v)/2<75)continue;
 const d=Math.hypot(u-x,v-z),s=(u-x)/d,c=(v-z)/d;
 for(;nextLamp<d;nextLamp+=22){
   const px=x+nextLamp*s+c*13,pz=z+nextLamp*c-s*13;
   if(Math.abs(px-18)<13||pz<75||Math.abs(pz-152)<13||pz>154||Math.abs(px)<33)continue;
   coastLamps.push([px,pz,Math.atan2(s,c)]);
 }
 nextLamp-=d;
}

// Keep the central approach clear for turning buses and the walking route to the pier.
export const beachGroves=[];
for(let i=-12;i<=12;i++){
 if(Math.abs(i)<5)continue;
 beachGroves.push({i,x:i*8+Math.sin(i)*2,z:166+Math.sin(i*3)*.55,
   px:i*7.1,pz:171+Math.cos(i)*1.35});
}
export const beachSignPosts=[-33,-28.6];
export const sandLimit=178.7;
