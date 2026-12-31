// Local extract © OpenStreetMap contributors (ODbL 1.0).
// https://www.openstreetmap.org/copyright — local metres from 12.0441,75.36646.
// Southern approach aligned to the existing game circuit (+4 m). Approximate heights. Road bends adjusted for vehicle clearance.
export const {houses,ground,roads}={"houses":[[1101524509,[[-38,139],[-132,152],[-134,141],[-32,127],[0,175],[-10,181],[-22,163],[-28,167],[-33,159],[-27,155]]],[1101524510,[[-77,144],[-59,143],[-56,189],[-137,194],[-137,184],[-75,180]]],[1101702416,[[60,87],[68,87],[68,96],[61,96]]],[1101702434,[[115,88],[115,75],[130,76],[129,88]]],[1101702435,[[131,111],[144,111],[144,123],[131,124]]],[1101702440,[[124,148],[133,148],[134,166],[124,166]]],[1101702441,[[109,153],[120,152],[122,165],[111,166]]],[1101702442,[[95,161],[105,161],[105,173],[95,172]]],[1101702443,[[79,153],[90,153],[91,166],[80,167]]],[1101702444,[[59,138],[71,137],[72,147],[60,147]]],[1101702445,[[63,151],[74,151],[73,168],[62,168]]],[1101702460,[[-64,62],[-52,62],[-52,74],[-63,74]]],[1101702461,[[-50,83],[-40,82],[-39,90],[-49,91]]],[1101702462,[[31,84],[41,83],[41,96],[31,97]]],[1101702463,[[16,82],[26,82],[27,97],[17,97]]],[1101702464,[[19,121],[26,120],[29,131],[21,132]]],[1101702465,[[9,107],[23,105],[24,118],[11,120]]],[1101702466,[[69,83],[82,82],[83,95],[70,96]]],[1101702467,[[85,104],[97,103],[98,118],[86,119]]],[1101702468,[[67,104],[80,103],[81,118],[68,119]]],[1101702469,[[51,103],[63,102],[65,120],[53,122]]],[1101702470,[[31,116],[42,116],[43,130],[32,131]]],[1101702471,[[32,136],[42,134],[45,148],[35,150]]],[1101702472,[[1,150],[19,150],[18,166],[1,166]]],[1101702473,[[-23,118],[-14,114],[-10,124],[-19,128]]],[1101702474,[[-13,129],[3,123],[8,134],[-8,141]]],[1101702475,[[-31,97],[-17,94],[-14,106],[-28,109]]],[1101702476,[[-50,64],[-38,62],[-36,77],[-48,78]]],["cp",[[46.55,12],[50,12],[50,19],[46.55,19]]]],"ground":[[-143,139],[-122,138],[-100,134],[-78,132],[-55,129],[-34,124],[-37,112],[-46,100],[-56,86],[-56,70],[-83,61],[-114,64],[-141,66],[-162,73],[-156,94],[-153,102],[-147,124]],"roads":[[[-42,54],[-34,60],[-12,91],[9,125],[34,163],[13,172],[-4,185],[-13,185],[-31,192]],[[34,163],[43,171],[87,177],[97,179],[116,183],[125,184],[138,184]],[[138,134],[114,127],[83,122],[62,131]],[[-139,54],[-131,57],[-70,52],[-42,54],[-9,56],[4,57],[18,55],[27,53],[42,50],[53,48],[56,46],[58,43],[58,31],[57,25],[55,12],[54,6]],[[57,25],[80,24],[105,20],[133,17],[145,15]],[[-139,54],[-135,41],[-130,15],[-126,1],[-124,-3],[-120,-5],[-111,-4],[-92,0],[-84,-1],[-81,-2],[-79,-5]]]};
export const ships=[],boats=[],seaBounds={half:151,end:199};
export const seaFit=()=>false,shipPier=()=>false,onPier=()=>false,seaWater=()=>false,berth=()=>null;
export const coastStops=[
 {id:49,name:'Seethi Sahib School',x:-83,z:123,yaw:3.01,hint:'The school overlooks the parking ground.'},
 {id:50,name:'Kundamkuzhi road',x:-12,z:91,yaw:-2.59,hint:'Follow the local road back to the college entrance.'},
 {id:51,name:'CP Store',x:56.6,z:15.5,yaw:Math.PI/2,hint:'The red awning beside the masjid.'},
 {id:52,name:'Life Line Mart',x:3.2,z:114.6,yaw:-1.42,hint:'Seethi Sahib School Road · Kundamkuzhi.'}
];
export function coastLocation(x,z){
 if(x>=46&&x<57&&z>10&&z<22)return 51;
 if(Math.abs(x-6)<5&&Math.abs(z-114)<6)return 52;
 if(x< -38&&z>120&&z<145)return 49;
 if(z>=60||Math.abs(x)>76)return 50;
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
export function coastWalk(x,z){
 return (z>=49||coastRoad(x,z)||(x>=-70&&x<=-19&&z>9&&z<49))&&z<198&&Math.abs(x)<150&&!blocks.some(p=>x>=p.l&&x<=p.r&&z>=p.t&&z<=p.b&&inside(x,z,p.poly));
}
export function coastRoad(x,z){
 if(z< -10)return false;
 for(const line of roads)for(let i=1;i<line.length;i++){
  const [a,b]=line[i-1],dx=line[i][0]-a,dz=line[i][1]-b;
  const t=Math.min(1,Math.max(0,((x-a)*dx+(z-b)*dz)/(dx*dx+dz*dz)));
  if((x-a-dx*t)**2+(z-b-dz*t)**2<=16)return true;
 }
 return false;
}
export function localDrive(x,z,a,b){
 if(z+b>=198||Math.abs(x)+a>=150)return false;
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
