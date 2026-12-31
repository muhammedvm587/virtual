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
