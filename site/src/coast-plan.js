// Local metres, based on the owner's annotated overview and school satellite crop.
// Positive X points to the right of the entrance. Positive Z points away from campus.
export const mainRoad=[[0,6],[0,38],[1,42],[4,44],[20,44],[44,45],[65,45],[69,44],[71,41],[71,6]];
export const sideRoad=[[71,6],[71,-10],[72,-28]];
export const schoolRoad=[[71,41],[71,59],[73,77],[76,95],[80,116],[85,137],[89,155],[93,176]];
export const roads=[mainRoad,sideRoad,schoolRoad];
export const ground=[[78,61],[146,59],[147,121],[91,128],[84,103]];
export const houses=[
 ['cp',[[8,34.5],[15,34.5],[15,38],[8,38]]],
 ['mart',[[61,78],[68,78],[69,88],[62,88]]],
 [1101524509,[[91,131],[147,124],[148,135],[100,141],[102,157],[140,153],[139,138],[147,137],[149,162],[96,168]]]
];
// Leave a margin at the physical edge of the 3.6 km terrain.
export const worldLimit=1790;
export const ships=[],boats=[],seaBounds={half:worldLimit,end:worldLimit};
export const seaFit=()=>false,shipPier=()=>false,onPier=()=>false,seaWater=()=>false,berth=()=>null;
export const coastStops=[
 {id:49,name:'Seethi Sahib School',x:120,z:119,yaw:3.02,hint:'The school faces the parking ground.'},
 {id:50,name:'Seethi Sahib School Road',x:72,z:65,yaw:3.0,hint:'The parking entrance is on the left as you drive toward the school.'},
 {id:51,name:'CP Store',x:11.5,z:43,yaw:0,hint:'Red awning at the corner behind the pond.'},
 {id:52,name:'Life Line Mart',x:74,z:83,yaw:1.47,hint:'Seethi Sahib School Road · Kundamkuzhi.'}
];
export function coastLocation(x,z){
 if(x>5&&x<18&&z>37&&z<48)return 51;
 if(x>68&&x<78&&z>77&&z<89)return 52;
 if(x>88&&z>116)return 49;
 if(x>65&&z>=40)return 50;
}
function inside(x,z,poly){
 let hit=false;
 for(let i=0,j=poly.length-1;i<poly.length;j=i++){
  const [a,b]=poly[i],[c,d]=poly[j];
  if((b>z)!==(d>z)&&x<(c-a)*(z-b)/(d-b)+a)hit=!hit;
 }
 return hit;
}
const blocks=houses.map(([,poly])=>{
 const xs=poly.map(p=>p[0]),zs=poly.map(p=>p[1]);
 return {poly,l:Math.min(...xs),r:Math.max(...xs),t:Math.min(...zs),b:Math.max(...zs)};
});
export function inBuilding(x,z){
 return blocks.some(p=>x>=p.l&&x<=p.r&&z>=p.t&&z<=p.b&&inside(x,z,p.poly));
}
export function coastWalk(x,z){
 return ((z>=38&&x>=-5&&x<150)||coastRoad(x,z)||(x>=-70&&x<=-19&&z>9&&z<49))&&z<198&&Math.abs(x)<150&&!inBuilding(x,z);
}
export function coastRoad(x,z){
 if(z< -32||z>181||x< -4||x>97)return false;
 for(const line of roads)for(let i=1;i<line.length;i++){
  const [a,b]=line[i-1],dx=line[i][0]-a,dz=line[i][1]-b;
  const t=Math.min(1,Math.max(0,((x-a)*dx+(z-b)*dz)/(dx*dx+dz*dz)));
  if((x-a-dx*t)**2+(z-b-dz*t)**2<=16)return true;
 }
 return false;
}
export function localDrive(x,z,a,b){
 if(Math.abs(z)+b>worldLimit||Math.abs(x)+a>worldLimit)return false;
 for(const p of blocks){
  if(x+a<p.l||x-a>p.r||z+b<p.t||z-b>p.b)continue;
  if(inside(x,z,p.poly))return false;
  for(let i=0;i<p.poly.length;i++){
   const [u,v]=p.poly[i],[s,t]=p.poly[(i+1)%p.poly.length];
   const dx=s-u||1e-9,dz=t-v||1e-9;
   const l=(x-a-u)/dx,r=(x+a-u)/dx,f=(z-b-v)/dz,n=(z+b-v)/dz;
   if(Math.max(0,Math.min(l,r),Math.min(f,n))<=Math.min(1,Math.max(l,r),Math.max(f,n)))return false;
  }
 }
 return true;
}
