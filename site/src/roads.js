// Shared by the walking surface, ride physics, scenery and multiplayer server.
// X/Z are metres in the game. Positive yaw turns a rider towards the left.
const halfPi=Math.PI/2;
export const raceColors=[0xed463f,0x268af5,0xffc23c,0x18bf90,0x9d67e5,0xff762c];
// Set the dashboard speeds in km/h. Physics and network packets use m/s.
const speeds=(normal,boost)=>({maxSpeed:normal/3.6,boostSpeed:boost/3.6});
export const raceSpeeds={car:speeds(70,100),bike:speeds(66,96)};
export const coastDeceleration=16;
export const fleet=[
  {id:'aurora',type:'Car',label:'Aurora GT',paint:0xe6a633,x:24,z:5.1,yaw:halfPi,width:2.09,length:4.24,...speeds(74,108)},
  {id:'comet',type:'Bike',label:'Comet bike',paint:0xbd354f,x:30,z:5.1,yaw:-halfPi,width:.73,length:1.94,...speeds(68,102)},
  {id:'car',type:'Car',label:'City hatchback',x:7,z:5.1,yaw:halfPi,width:2.09,length:4.24,...speeds(54,80)},
  {id:'bike',type:'Bike',label:'Road bike',x:14,z:5.1,yaw:-halfPi,width:.73,length:1.94,...speeds(58,88)},
  {id:'suv',type:'Car',label:'Trail SUV',x:-10,z:7.8,yaw:-halfPi,width:2.22,length:4.61,...speeds(56,82)},
  {id:'scooter',type:'Bike',label:'Mint scooter',x:-17,z:7.8,yaw:halfPi,width:.73,length:1.94,...speeds(48,72)},
  {id:'sport',type:'Car',label:'Sport coupe',x:48,z:7.8,yaw:halfPi,width:2.14,length:4.47,...speeds(70,100)},
  {id:'tourer',type:'Bike',label:'Touring bike',x:55,z:7.8,yaw:-halfPi,width:.93,length:2.06,...speeds(64,96)},
  // GLB vehicle meshes face +Z. Yaws here use the game's forward axis (-Z).
  // Dimensions include mirrors and overhangs. Leave clearance to get aboard
  // in front of each school bus, between the planter and the flatbed.
  ...[-18.36,-15.3,-12.24,-9.18].map((x,i)=>({
    id:'bus'+(i+1),type:'Bus',heavy:true,source:'School_bus'+(i?'00'+i:''),
    label:'School bus '+(i+1),x,z:-23.17,yaw:0,width:2.79,length:8.325,height:3.117,...speeds(26,38)
  })),
  ...[[11.72,-29.64,0],[15.64,-29.64,0],[23.75,-34.3,90]].map(([x,z,heading],i)=>({
    id:'mini'+(i+1),type:'Bus',heavy:true,source:'Minibus'+(i?'00'+i:''),
    label:'Minibus '+(i+1),x,z,yaw:heading*Math.PI/180,width:2.54,length:6.425,height:2.837,...speeds(32,46)
  })),
  {id:'truck',type:'Truck',heavy:true,source:'Box_truck',label:'Box truck',
    x:25.7,z:-40,yaw:halfPi,width:2.42,length:7.03,height:3.386,...speeds(28,42)},
  {id:'flatbed',type:'Truck',heavy:true,source:'Flatbed_lorry',label:'Flatbed lorry',
    x:-13.1,z:-35.8,yaw:-halfPi,width:2.416,length:7.03,height:2.68,...speeds(28,42)},
];
// West of the pond, inside the loop. Leave a central drive for the buses.
export const parking={left:-73,right:-19,front:9.25,back:49,x:-46,z:22};
export function inParking(x,z){
  return x>=parking.left&&x<=parking.right+4&&z>=parking.front&&z<=parking.back;
}
for(const [i,v] of fleet.entries()){
  v.x=i<8?[-68,-64,-60,-56,-36,-32,-28,-24][i]:[-70,-65.6,-61.2,-56.8,-52.4,-39.6,-35.2,-30.8,-26.4][i-8];
  v.z=i<8?16:39;
  v.yaw=i<8?Math.PI:0;
}
import {boats} from './coast-plan.js';
export const allRides=[...fleet,...boats];
export const roadHeight=.04;
// The centre line is exactly 15 m from a rectangle. Reduce road width at
// the original campus frontage to clear the gate, pond and masjid compound.
const west=-69,east=71,north=21,south=39,r=15;
const horizontal=east-west,vertical=south-north,bend=halfPi*r;
export const lapLength=2*(horizontal+vertical)+4*bend;
function halfWidth(x,z){
  const base=z>=north?5.4:3.4+Math.min(2,Math.max(0,-31-x,x-47)/8);
  // At 45 degrees the school bus's collision box spans 5.63 m on either
  // side of the centre line. Flare the outer bends without changing the
  // straight frontage at the pond, masjid or main gate.
  return base+.35*Math.min(1,Math.max(0,west-x,x-east)/4);
}
function gap(x,z){
  return Math.hypot(Math.max(0,west-x,x-east),Math.max(0,north-z,z-south));
}
export function onRoad(x,z,padding=0){
  return Math.abs(gap(x,z)-r)+padding<=halfWidth(x,z)+1e-8;
}

// Position, outward normal, and local half-width at any distance around
// the loop. Start in the northwest and travel east past the blue gate.
export function roadPoint(distance){
  let t=(distance%lapLength+lapLength)%lapLength;
  const point=(x,z,nx,nz)=>({x,z,nx,nz,width:halfWidth(x,z)});
  const arc=(x,z,angle)=>{
    const nx=Math.cos(angle),nz=Math.sin(angle);
    return point(x+r*nx,z+r*nz,nx,nz);
  };
  if(t<horizontal)return point(west+t,north-r,0,-1);
  if((t-=horizontal)<bend)return arc(east,north,t/r-halfPi);
  if((t-=bend)<vertical)return point(east+r,north+t,1,0);
  if((t-=vertical)<bend)return arc(east,south,t/r);
  if((t-=bend)<horizontal)return point(east-t,south+r,0,1);
  if((t-=horizontal)<bend)return arc(west,south,t/r+halfPi);
  if((t-=bend)<vertical)return point(west-r,south-t,-1,0);
  return arc(west,north,(t-vertical)/r+Math.PI);
}

// Bound the axis-aligned vehicle box by the closest and farthest points
// from the rectangle, including a small margin for the tessellated arcs.
// Project the centre slightly inwards when pivoting with a wheel at a kerb.
export function roadFit(x,z,w,d){
  const a=w/2,b=d/2;
  for(let pass=0;pass<4;pass++){
    const width=Math.min(halfWidth(x-a,z),halfWidth(x+a,z))-.08;
    const dx=Math.max(0,west-x,x-east),dz=Math.max(0,north-z,z-south);
    const inner=Math.hypot(Math.max(0,dx-a),Math.max(0,dz-b));
    const outer=Math.hypot(Math.max(0,west-x+a,x-east+a),Math.max(0,north-z+b,z-south+b));
    const shift=Math.max(0,r-width-inner)-Math.max(0,outer-r-width);
    if(Math.abs(shift)<1e-6)break;
    const len=Math.hypot(dx,dz);
    if(!len)break;
    x+=shift*(x<west?-dx:dx)/len;
    z+=shift*(z<north?-dz:dz)/len;
  }
  return {x,z};
}

// Two pedestrian stops on the inside of the loop road, outside the gates.
export const gardens=[
 {id:49,name:'Pond View Garden',x:-2,z:43,left:-19,right:12,near:38,far:49,
  hint:'Walk east from West parking to the garden seats overlooking the pond.'},
 {id:50,name:'Palm Court',x:62,z:26,left:53,right:71,near:10,far:49,
  hint:'Follow the road beyond the masjid to the palm-lined rest area.'}
];
export const gardenAt=(x,z)=>gardens.find(g=>x>=g.left&&x<=g.right&&z>=g.near&&z<=g.far);

export const serviceBays=[
  ['Generator_lorry',-63,45.6,3.6,2.1],
  ['Generator_lorry001',-56,45.6,3.6,2.1],
  ['Green_van',-21.5,39,2.4,4.5]
];

// Link the open verges between the loop, parking, gardens and pond paths.
export function footLink(x,z){
  return z>=9.24&&z<=49&&x>=-73&&x<=71;
}
