import assert from 'node:assert/strict';
import {deckOpen,deckPose,aboard,walkDeck,followDeck} from '../site/src/deck.js';
import {ships} from '../site/src/coast-plan.js';
import {localPlayers,handlePlayers} from '../server/players.mjs';
const liner={...ships[0]};
const passenger={keys:new Set(),spawn(x,z,floor,yaw){Object.assign(this,{x,z,floor,yaw})}};
aboard(passenger,liner);
assert(!deckOpen(4,13));
assert(!deckOpen(1,31));
assert(!deckOpen(4,23));
assert(deckOpen(0,23));
passenger.deck.x=0;
walkDeck(passenger,2,0,1);
const saved=passenger.deck.z;
liner.z=450;liner.yaw+=Math.PI/2;followDeck(passenger);
assert(Math.abs(passenger.x-liner.x-saved)<.001);
assert(Math.abs(passenger.z-liner.z)<.001);
walkDeck(passenger,12,0,1);
assert(passenger.deck.z>30&&passenger.deck.z<=30.4);
walkDeck(passenger,22,0,-1);
assert(passenger.deck.z< -34&&passenger.deck.z>=-34.6);
const engine=localPlayers('site','',{distributed:true,grade:async()=>({})});
async function send(i,state){
 const req=new Request('https://test.invalid/api/players',{method:'POST',headers:{'content-type':'application/json',origin:'https://test.invalid'},
 body:JSON.stringify({name:'Passenger '+i,token:String(i).padStart(32,'0'),outfit:'student',x:-78,y:.04,z:232,yaw:Math.PI,speed:0,pose:'ride',vehicle:'liner',...state})});
 const res=await handlePlayers(req,engine);
 assert.equal(res.status,200);return res.json();
}
const captain=await send(1,{});
const visitor=await send(2,{...deckPose(ships[0],1,-3,0),deck:[1,-3,0],vehicle:null,pose:'walk'});
assert.deepEqual(visitor.players.find(p=>p.id===visitor.id).deck,[1,-3,0]);
const conflict=await send(3,{});
assert(!conflict.players.find(p=>p.id===conflict.id).vehicle);
const moving=await send(1,{z:350,speed:10});
assert.equal(moving.vehicles.find(v=>v.id==='liner').z,350);
assert.equal(moving.vehicles.find(v=>v.id==='liner').owner,captain.id);
console.log('Cabin, railings, passenger movement, ship turn, ownership and travel passed');

// Run separate voyages. Cabin coordinates must stay relative to their own ship.
for(const home of ships.slice(1)){
 const vessel={...home};
 const walker={keys:new Set(),spawn:passenger.spawn};
 aboard(walker,vessel);
 const d=walker.deck;
 assert(deckOpen(d.x,d.z,vessel.id));
 d.x=0;d.z=-22;
 walkDeck(walker,1,0,1);
 assert(Math.abs(d.z+18.3)<.01);
 walkDeck(walker,1.56,-1,0);
 assert(d.x>5.28&&d.x<6.28);
 walkDeck(walker,10.3,0,1);
 assert(d.z>19.1&&d.z<21);
 walkDeck(walker,1.56,1,0);
 walkDeck(walker,3,0,1);
 assert(d.z>27&&d.z<=27.5);
 assert(!deckOpen(1,8,vessel.id));
 vessel.z=480;vessel.yaw=Math.PI*1.5;followDeck(walker);
 assert(Math.abs(walker.x-vessel.x-d.z)<.01);
 const i=home.place*10;
 const pilot=await send(i,{vehicle:home.id,x:home.x,z:home.z});
 const rider=await send(i+1,{vehicle:null,pose:'walk',...deckPose(home,0,-22,0),deck:[0,-22,0,home.id]});
 assert.equal(rider.players.find(p=>p.id===rider.id).deck[3],home.id);
 const competing=await send(i+2,{vehicle:home.id,x:home.x,z:home.z});
 assert.equal(competing.players.find(p=>p.id===competing.id).vehicle,null);
 const moved=await send(i,{vehicle:home.id,x:home.x,z:400,speed:8});
 const row=moved.vehicles.find(v=>v.id===home.id);
 assert.equal(row.owner,pilot.id);
 assert.equal(row.z,400);
 console.log(home.label,'crew cabin, side passage, bow and exclusive pilot passed');
}
