import assert from 'node:assert/strict';
import {fleet} from '../site/src/roads.js';
import {canDrive} from '../site/src/drive-zone.js';
import {CampusCollision} from '../site/src/collision.js';
import {localPlayers} from '../server/players.mjs';
import {validDrive} from '../site/src/drive-rules.js';
const t=new CampusCollision(null);
for(const v of fleet){
 assert(canDrive(v.x,v.z,v.width,v.length),v.id);
 assert(validDrive(v,v,fleet,[]),v.id+' bay overlaps');
 assert.equal(t.floor(v.x,v.z),.04);
 for(let z=v.z;v.heavy?z>=93:z<=93;z+=v.heavy?-.25:.25)
   assert(canDrive(v.x,z,v.width,v.length),v.id+' exit');
}
for(let z=93;z>=55;z-=.25)assert(canDrive(115,z,2.79,8.325));
for(const occupied of [false,true]){
 const engine=localPlayers('site','',{distributed:true,grade:async()=>({})});
 const saved=engine.snapshot();saved.fleetAt=Date.now();
 const home=fleet.find(v=>v.id==='bus1');
 const bus=saved.fleet.find(([k])=>k==='bus1')[1];
 Object.assign(bus,{owner:'a',x:0,z:4});
 if(occupied)Object.assign(saved.fleet.find(([k])=>k==='car')[1],{x:home.x,z:home.z});
 saved.sessions.push(['driver',{id:'a',at:Date.now(),player:{id:'a',vehicle:'bus1'}}]);
 engine.resume(saved);await engine({token:'driver',leave:true});
 assert.equal(engine.view().vehicles.find(v=>v.id==='bus1').x,occupied?0:home.x);
}
console.log(fleet.length,'bays, exits, bus aisle, free and occupied returns passed');

const upgraded=localPlayers('site','',{distributed:true,grade:async()=>({})});
const [a,b]=fleet;
upgraded.restore({parkingVersion:3,vehicles:[{...a,x:a.x-161,z:a.z-67},{...b,x:3,z:6}]});
const now=upgraded.view().vehicles;
assert.equal(now.find(v=>v.id===a.id).x,a.x);
assert.equal(now.find(v=>v.id===b.id).x,3);
console.log('Default bays migrated, custom parking retained');
