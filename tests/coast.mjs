import assert from 'node:assert/strict';
import {fleet,allRides} from '../site/src/roads.js';
import {boats,boulevard,seaFit} from '../site/src/coast-plan.js';
import {extents,validDrive} from '../site/src/drive-rules.js';
import {canDrive} from '../site/src/drive-zone.js';
import {CampusCollision} from '../site/src/collision.js';
let length=0,count=0;
for(let i=1;i<boulevard.length;i++){
 const [x,z]=boulevard[i-1],[u,v]=boulevard[i];
 const d=Math.hypot(u-x,v-z),s=(u-x)/d,c=(v-z)/d;
 length+=d;
 for(const model of fleet)for(const side of [-1,1]){
  const {w,d:depth}=extents(model,Math.atan2(s,c)+(side<0?Math.PI:0));
  for(let k=0;k<=d;k+=.35){
   const a=x+s*k+side*c*6,b=z+c*k-side*s*6;
   assert(canDrive(a,b,w,depth),[model.id,a,b,side].join(' '));count++;
  }
 }
}
for(const v of fleet){
 for(let x=-60;x<=60;x+=.25)for(const z of [55,67])assert(canDrive(x,z,v.length,v.width),v.id+' return '+x);
 for(let z=54;z<=152;z+=.25)for(const x of [12,24])assert(canDrive(x,z,v.width,v.length));
 for(let a=0;a<=Math.PI/2;a+=.01){
  const {w,d}=extents(v,a);assert(canDrive(0,4.94,w,d),v.id+' pivot '+a);
 }
 for(let z=4.94;z>=-36;z-=.15)assert(canDrive(0,z,v.width,v.length),v.id+' gate '+z);
 assert(!canDrive(3,0,v.width,v.length));
}
const terrain=new CampusCollision(null);
assert.equal(terrain.floor(0,190),.36);
for(const boat of boats.filter(v=>!v.ship)){
 assert(validDrive(boat,{...boat,z:216},allRides,[]));
 assert(!validDrive(boat,{...boat,x:-boat.x},[boat],[]));
 assert(!seaFit(boat.x,179,boat.width,boat.length));
}
assert(!canDrive(0,190));assert(!canDrive(-20,133));
console.log(count,'lane samples, both gates, dock and sea passed. Loop',Math.round(length+120-14),'m');


for(const v of fleet){
 let last={...v,x:-46,z:6,yaw:Math.PI};
 for(let z=6;z<=63;z+=.5){
   const next={...last,z};
   assert(validDrive(last,next,allRides,[]),v.id+' parking aisle '+z);
   last=next;
 }
}
let z=6;
for(let i=0;i<520;i++)z=terrain.move(-46,z,0,.1,.04).z;
assert(z>57,'parking walk');
console.log('Parking aisle open for all vehicles and walkers');

import {visitors} from '../site/src/visitors.js';
for(const v of fleet){
 for(let x=-46;x<=0;x+=.25)assert(canDrive(x,7.1,v.length,v.width),v.id+' approach '+x);
 for(let z=4.94;z>=-35;z-=.45){
  const pose={...v,x:0,z,yaw:0};
  for(let t=0;t<12000;t+=400)assert(validDrive(pose,pose,allRides,visitors(t)),v.id+' visitor at '+z);
 }
}
console.log('Parking to college, including the moving visitor routes, passed');

assert.equal(visitors(0).length,0);
for(let z=62;z<157;z+=.5)assert(canDrive(-5,z,2.09,4.24),'coast grass '+z);
assert(canDrive(-20,143,2.09,4.24));
assert(!canDrive(-20,138,2.09,4.24));
assert(!canDrive(0,22,2,4));
assert(!canDrive(33,21,2,4));

import {beachGroves,sandLimit} from '../site/src/coast-plan.js';
for(const model of fleet){
 for(const x of [-18,0,18]){
  let old={...model,x,z:152,yaw:Math.PI};
  for(let z=152;z<=172;z+=.25){
   const next={...old,z};
   assert(validDrive(old,next,allRides,[]),model.id+' sand '+x+' '+z);
   old=next;
  }
  assert(!canDrive(x,sandLimit,model.width,model.length));
 }
}
for(const {x,z} of beachGroves)assert(!canDrive(x,z));
assert(!canDrive(0,177.5));
assert(canDrive(8,177.5));
let walkZ=151;
for(let i=0;i<390;i++)walkZ=terrain.move(0,walkZ,0,.1,terrain.floor(0,walkZ)).z;
assert(Math.abs(walkZ-190)<.01,'walk to boats '+walkZ);
assert(!validDrive(fleet[0],{...fleet[0],z:190},allRides,[]));
console.log('Beach entry, walking to pier and shoreline protections passed');

import {ships,berth,shipPier} from '../site/src/coast-plan.js';
assert.equal(ships.length,3);
for(const v of ships){
 const b=berth(v);
 assert.equal(shipPier(b.x,b.z),v);
 assert.equal(terrain.floor(b.x,b.z),.36);
 assert(validDrive(v,{...v,z:960},allRides,[]),v.id);
 assert(!validDrive(v,{...v,x:v.dock},allRides,[]));
 assert(!validDrive(v,{...v,z:1078},allRides,[]));
 assert(!seaFit(451,680,1,1));
 assert(seaFit(401,975,v.width,v.length));
}
console.log('Cruise and cargo routes, jetties and enlarged sea passed');

import {registerHooks} from 'node:module';
registerHooks({resolve(id,ctx,next){
 if(id==='three')return {url:new URL('../site/vendor/three.module.js',import.meta.url).href,shortCircuit:true};
 return next(id,ctx);
}});
const {Visitor,places,pickups}=await import('../site/src/tour.js');
assert.equal(places[55][0],'Coast loop');
for(const ship of ships)assert.equal(pickups.get(ship.place).id,ship.id);
const swimmer=new Visitor(terrain,[]);
swimmer.spawn(15,175,0,Math.PI,0);
swimmer.keys.add('KeyW');
for(let i=0;i<90;i++)swimmer.step(.05);
assert(swimmer.swimming && swimmer.z>187 && swimmer.eye>.25);
swimmer.yaw=0;
for(let i=0;i<120;i++)swimmer.step(.05);
assert(!swimmer.swimming && swimmer.z<179);
assert(terrain.move(0,195,0,-1,-1.25).z<194.7);
assert(terrain.move(0,194,0,1,.36).z>194.7);
assert(terrain.swimming(400,1070));
assert(!validDrive(boats[0],{...boats[0],z:211},allRides,[{x:-3.45,y:-1.25,z:205,pose:'swim'}]));
console.log('Swim out and back, jetty climbing and swimmer collision passed');
