import assert from 'node:assert/strict';
import {coastStops,roads,coastWalk,localDrive} from '../site/src/coast-plan.js';
import {canDrive} from '../site/src/drive-zone.js';
import {CampusCollision} from '../site/src/collision.js';
const terrain=new CampusCollision(null);
for(const stop of coastStops)assert(coastWalk(stop.x,stop.z));
for(const line of roads)for(let i=1;i<line.length;i++){
 const [x,z]=line[i-1],[u,v]=line[i];
 for(let j=0;j<50;j++){
  const a=x+(u-x)*j/50,b=z+(v-z)*j/50;
  assert(coastWalk(a,b),'walk '+[a,b]);
  assert(canDrive(a,b,4.6,4.6),'drive '+[a,b]);
 }
}
assert(!localDrive(11,36,1,1));
assert(!coastWalk(11,36));
assert(!terrain.inPond(0,190));
for(const [x,z] of [[0,210],[-120,70],[86,-43],[200,50],[-53,-121],[108,211]]){
 assert(canDrive(x,z,2,4));
 const end=terrain.move(x,z,2,2);
 assert(Math.hypot(end.x-x-2,end.z-z-2)<.001);
}
assert(!canDrive(1801,1));
assert(!canDrive(3.2,0,1,1));
assert(!canDrive(0,-48,2,4));
assert(!canDrive(24,22));
assert(!canDrive(53,22));
assert(terrain.inPond(24,22));
assert(!terrain.inPond(0,22));
for(let x=76;x<=115;x++)assert(canDrive(x,94,4.6,2.2));
console.log('Local stops, walking, vehicle clearances and building collisions passed');
