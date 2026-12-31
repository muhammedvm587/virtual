// Run with node tests/public-room.mjs for local traffic or with the explicit
// --redis flag to use a random, short-lived test key on the configured Redis.
import {randomUUID} from 'node:crypto';
import assert from 'node:assert/strict';
import {publicRoom} from '../server/public-room.mjs';
import {handlePlayers,localPlayers} from '../server/players.mjs';

const real=process.argv.includes('--redis');
const key='campus:simulation:'+randomUUID(), hash=new Map();
let commands=0;
async function command(...args){
 commands++;
 if(real){
   const res=await fetch(process.env.KV_REST_API_URL,{method:'POST',headers:{authorization:'Bearer '+process.env.KV_REST_API_TOKEN,'Content-Type':'application/json'},body:JSON.stringify(args),signal:AbortSignal.timeout(6000)});
   const data=await res.json();
   if(!res.ok||data.error)throw Error('Test store rejected a command');
   return data.result;
 }
 await new Promise(done=>setTimeout(done,5));
 if(args[0]==='HGETALL')return [...hash].flat();
 assert.equal(args[0],'EVAL');
 const next=new Map(hash);
 for(let i=4;i<args.length;i+=3){
   if((hash.get(args[i])||'').slice(0,36)!==args[i+1])return 0;
   if(args[i+2])next.set(args[i],args[i+2]);else next.delete(args[i]);
 }
 if(next.size>101)return 0;
 hash.clear();for(const [k,v] of next)hash.set(k,v);
 return 1;
}
const workers=Array.from({length:3},()=>publicRoom({command,key,fast:real,grade:async()=>({coins:0}),restore:async()=>{},persist:async()=>{}}));
const tokens=Array.from({length:101},()=>randomUUID().replaceAll('-',''));
const known=tokens.map(()=>({v:1})),origin='https://test.invalid';
const ms=[],sizes=[];let round=0;
function request(i,extra={}){
 return new Request(origin+'/api/players',{method:'POST',headers:{origin,'Content-Type':'application/json'},
 body:JSON.stringify({name:'Sim '+i,token:tokens[i],wire:{...known[i],roster:undefined},pose:'walk',x:i%10+round*.1,z:Math.floor(i/10),speed:2,y:0,yaw:1,outfit:'visitor',...extra})});
}
async function send(i,extra={},status=200){
 const t=performance.now();
 const r=await workers[(i+round)%workers.length](request(i,extra));
 const body=await r.text(),data=JSON.parse(body);
 assert.equal(r.status,status,'player '+i+': '+(data.error||r.status));
 if(r.ok&&!extra.leave){
   assert(!body.includes(tokens[i]));
   if(data.roster)known[i].roster=data.roster;
   assert(known[i].roster.some(([id])=>id===data.id));
   known[i].members=data.members;known[i].traffic=data.traffic;
   if(round>0&&!extra.quizAction){
     assert.equal(data.moves.length,100);
     ms.push(performance.now()-t);sizes.push(Buffer.byteLength(body));
   }
 }
 return data;
}
const group=Array.from({length:100},(_,i)=>i);
try{
 await Promise.all(group.map(i=>send(i)));
 if(!real){
   const pilot={pose:'ride',vehicle:'liner',x:-78,z:232,y:.04,yaw:Math.PI,speed:0};
   await send(0,pilot);
   const guests=group.slice(1);
   await Promise.all(guests.map(i=>{
     const dx=(i%5-2)*.8,dz=Math.floor(i/5)*2-24;
     return send(i,{pose:'walk',deck:[dx,dz,0],x:-78+dx,z:232+dz,y:6.02});
   }));
   const cruise=await send(0,{...pilot,z:350,speed:10});
   assert.equal(cruise.moves.filter(row=>row[8]?.length===3).length,99);
   assert.equal(cruise.vehicles.find(v=>v.id==='liner').z,350);
   const joined=await send(1,{pose:'walk',deck:[1,5,0],x:-77,z:355,y:6.02});
   assert.equal(joined.moves.filter(row=>row[6]==='liner').length,1);
   const a=await send(2,{pose:'walk',x:69,y:6.02,z:210,deck:[0,-22,0,'cargo1']});
   const b=await send(3,{pose:'walk',x:124,y:6.02,z:210,deck:[0,-22,0,'cargo2']});
   for(const [id,ship] of [[a.id,'cargo1'],[b.id,'cargo2']]){
     const index=known[3].roster.findIndex(([key])=>key===id);
     assert.equal(b.moves[index][8][3],ship);
   }
   console.log('Separate ship identifiers preserved for identical cabin positions');
   await send(0);
   console.log('One pilot and 99 deck passengers synchronized in public packets');
 }
 const full=await send(100,{},503);
 assert.match(full.error,/full/);
 const turns=real?5:24;
 for(round=1;round<=turns;round++){
   const t=performance.now();
   await Promise.all(group.map(async i=>{
     if(!real)await new Promise(r=>setTimeout(r,i%25*5));
     const d=await send(i);
     const index=known[i].roster.findIndex(([id])=>id===d.id);
     assert(Math.abs(d.moves[index][0]-(i%10+round*.1))<.01);
   }));
   await new Promise(r=>setTimeout(r,Math.max(0,240-(performance.now()-t))));
 }
 ms.sort((a,b)=>a-b);
 console.log(JSON.stringify({backend:real?'redis':'simulated',concurrent:100,extraRejected:true,updates:ms.length,p50ms:Math.round(ms[Math.floor(ms.length*.5)]),p95ms:Math.round(ms[Math.floor(ms.length*.95)]),maxMs:Math.round(ms.at(-1)),avgBytes:Math.round(sizes.reduce((a,b)=>a+b)/sizes.length),commands}));
 await send(44,{leave:true});
 await send(100);
 assert.equal((await send(3,{quizAction:{type:'scores'}})).quiz.coins,0);
 console.log('Freed slot reused and score request passed');
 const claims=await Promise.all([10,11].map(i=>send(i,{vehicle:'car',pose:'ride',x:7,z:5.1,yaw:Math.PI/2,speed:0})));
 const winner=claims.findIndex(row=>row.vehicles?.find(v=>v.id==='car')?.owner===row.id);
 assert(winner>=0,'No car owner');
 assert.equal(claims.filter(row=>row.vehicles?.find(v=>v.id==='car')?.owner===row.id).length,1);
 const released=await send(10+winner);
 assert.equal(released.vehicles.find(v=>v.id==='car').owner,null);
 console.log('Contested ride and release passed');
 if(!real){
   const room=localPlayers('site','room-ABCDEF123456',{distributed:true,grade:async()=>({})});
   for(let i=0;i<33;i++)assert.equal((await handlePlayers(request(i),room)).status,i===32?503:200);
   console.log('Private limit preserved');
 }
}finally{if(real)await command('DEL',key)}

