import assert from 'node:assert/strict';
import {CampusCollision} from '../site/src/collision.js';
import {registerHooks} from 'node:module';
registerHooks({resolve(id,ctx,next){
 if(id==='three')return {url:new URL('../site/vendor/three.module.js',import.meta.url).href,shortCircuit:true};
 return next(id,ctx);
}});
const {Visitor}=await import('../site/src/tour.js');
const t=new CampusCollision(null);
const v=new Visitor(t,[]);
for(const hz of [10,30,60]){
 for(const [x,z,yaw] of [[-21.5,-14.3,0],[-28.7,-22.5,-Math.PI/2]]){
  v.spawn(x,z,.43,yaw,0);
  v.keys.add('KeyW');
  for(let i=0;i<hz*.4;i++)v.step(1/hz);
  assert.equal(v.floor,0);
  v.yaw+=Math.PI;
  for(let i=0;i<hz*.4;i++)v.step(1/hz);
  assert.equal(v.floor,.43);
 }
}
assert.equal(t.cameraRange(-21.5,-14.3,2.1,0,-1),2.76);
assert(t.cameraRange(-20,-14.3,2.1,0,-1)<.6);
v.spawn(-20,-14,.43,0,0);
v.keys.add('KeyW');v.step(.25);v.step(.1);
assert.equal(v.speed,0);assert(v.z>-14.76);
assert.equal(t.move(-12,-73,0,3,4.05).z< -70,true);
console.log('Veranda crossings, blocked movement, upper floor and camera checks passed');

