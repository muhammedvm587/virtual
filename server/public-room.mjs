import {randomUUID,createHash} from 'node:crypto';
import {localPlayers,handlePlayers,fleetVersion} from './players.mjs';

// Redis holds one field per session and one for shared vehicle/race state.
// Compare just the affected revisions. Unrelated walkers can commit independently.
// The capacity check and assignment must run together, even across Vercel workers.
export const commitScript=`
local n=redis.call('hlen',KEYS[1])
if n==0 and ARGV[1]~='world' then return 0 end
for i=1,#ARGV,3 do
 local prior=redis.call('hget',KEYS[1],ARGV[i])
 if (prior and string.sub(prior,1,36) or '')~=ARGV[i+1] then return 0 end
 if ARGV[i+2]=='' then n=n-1 elseif not prior then n=n+1 end
end
if n>101 then return 0 end
for i=1,#ARGV,3 do
 if ARGV[i+2]=='' then redis.call('hdel',KEYS[1],ARGV[i])
 else redis.call('hset',KEYS[1],ARGV[i],ARGV[i+2]) end
end
redis.call('expire',KEYS[1],1800)
return 1`;


// Ordinary pedestrian motion uses one atomic round trip. Validate the entire
// batch before writing anything. Requests affecting ownership, rewards, races,
// expiry or a new session always pass through the full rules engine.
export const moveScript=`
local state=redis.call('hget',KEYS[1],'world')
if not state then return {0,{}} end
local world=cjson.decode(string.sub(state,37))
if world.parkingVersion~=1 or (world.race.race and world.race.race~=cjson.null) or world.fleetAt<tonumber(ARGV[1]) then return {0,redis.call('hgetall',KEYS[1])} end
local now=tonumber(ARGV[2])
local out={}
for _,move in ipairs(cjson.decode(ARGV[4])) do
 local raw=redis.call('hget',KEYS[1],move.token)
 if not raw then return {0,redis.call('hgetall',KEYS[1])} end
 local s=cjson.decode(string.sub(raw,37))
 if not s.player or s.competing or s.pendingWin or s.returning or
     (s.player.vehicle and s.player.vehicle~=cjson.null) or now-s.at>8000 then
    return {0,redis.call('hgetall',KEYS[1])}
 end
 local credit=math.min(8,s.credit+(now-s.at)*0.015)
 if credit<1 then return {0,redis.call('hgetall',KEYS[1])} end
 s.at=now
 s.credit=credit-1
 s.player=move.state
 s.player.id=s.id
 out[move.token]=ARGV[3]..cjson.encode(s)
end
for token,value in pairs(out) do redis.call('hset',KEYS[1],token,value) end
redis.call('expire',KEYS[1],1800)
return {1,redis.call('hgetall',KEYS[1])}`;

function walking({message:m}){
 return !m.leave&&!m.state.vehicle&&!m.raceAction&&!m.quizAction&&!m.parked&&
   m.state.outfit!=='ruby'&&m.state.outfit!=='jade';
}

function unpack(raw){
 const versions=new Map(),sessions=[];
 let world;
 for(let i=0;i<raw.length;i+=2){
   const field=raw[i],value=raw[i+1];
   const data=JSON.parse(value.slice(36));
   versions.set(field,value.slice(0,36));
   if(field==='world')world=data;
   else {
     // Redis cjson represents an empty list as an object.
     if(data.owned&&!Array.isArray(data.owned))data.owned=[];
     sessions.push([field,data]);
   }
 }
 if(raw.length&&!world)throw Error('Missing public room state');
 return {versions,world,sessions};
}

const signature=value=>createHash('sha256').update(JSON.stringify(value)).digest('base64url').slice(0,16);
const rounded=n=>Math.round(n*100)/100;
function packet(players,vehicles){
 const roster=players.map(p=>[p.id,p.name,p.outfit]);
 const members=signature(roster),traffic=signature(vehicles);
 const moves=players.map(p=>[rounded(p.x),rounded(p.y),rounded(p.z),Math.round(p.yaw*1000)/1000,
   rounded(p.speed),p.pose,p.vehicle,p.sipping?2:p.chaya?1:0]);
 return (data,known)=>Response.json({...data,members,traffic,moves,
   roster:members===known.members?undefined:roster,
   vehicles:traffic===known.traffic?undefined:vehicles},
   {headers:{'Cache-Control':'private, no-store','Cross-Origin-Resource-Policy':'same-origin'}});
}

export function publicRoom({command,restore,persist,grade,key='campus:public:100',batchMs=22,fast=true}){
 let needsSweep=false;
 async function flush(batch){
   let fallback;
   if(fast&&!needsSweep&&batch.every(walking)){
     const now=Date.now();
     const incoming=batch.map(({message:{token,state}})=>({token,state}));
     const [done,raw]=await command('EVAL',moveScript,1,key,fleetVersion(now),now,randomUUID(),JSON.stringify(incoming));
     if(done){
       const {sessions,world}=unpack(raw);
       const ids=new Map(),players=[];
       for(const [token,s] of sessions){
         if(now-s.at>8000){needsSweep=true;continue}
         players.push(s.player);ids.set(token,s.id);
       }
       players.sort((a,b)=>a.id.localeCompare(b.id));
       const vehicles=world.fleet.map(([,v])=>v);
       const compact=packet(players,vehicles);
       for(const {message,resolve} of batch){
         const data={now,id:ids.get(message.token),fleetAt:world.fleetAt,winners:world.race.winners.map(([,w])=>w)};
         resolve(message.wire?.v===1?compact(data,message.wire):Response.json({...data,players,vehicles}));
       }
       return;
     }
     fallback=raw;
   }
   needsSweep=false;
   for(let attempt=0;attempt<8;attempt++){
     const {versions,world,sessions}=unpack(fallback??await command('HGETALL',key));
     fallback=undefined;
     const before=JSON.stringify(world);
     const engine=localPlayers('site','',{distributed:true,batched:true,grade});
     if(world)engine.resume({...world,sessions});
     else await restore(engine);
     const results=await Promise.all(batch.map(job=>engine({
       ...job.message,state:{...job.message.state},
       evaluate:input=>job.quiz??=grade(input,'')
     })));
     const {sessions:next,...shared}=engine.snapshot();
     const live=new Map(next);
     const fields=[];
     const revise=(id,data)=>fields.push(id,versions.get(id)||'',data?randomUUID()+JSON.stringify(data):'');
     const changed=before!==JSON.stringify(shared);
     // Even pedestrian writes check that the room hasn't expired during a read.
     if(changed)revise('world',shared);
     for(const [token] of sessions)if(!live.has(token))revise(token,null);
     const affected=new Set(batch.map(j=>j.message.token));
     for(const [token,s] of next){
       if(!world||affected.has(token)||(changed&&s.returning))revise(token,s);
     }
     if(fields.length && !await command('EVAL',commitScript,1,key,...fields)){
       await new Promise(resolve=>setTimeout(resolve,Math.random()*(6+attempt*8)));
       continue;
     }
     const prior=changed&&world?JSON.parse(before):null;
     if(prior && (prior.fleet.some(([id,v])=>v.owner&&!shared.fleet.find(([k])=>k===id)?.[1]?.owner) ||
          JSON.stringify(prior.race.winners)!==JSON.stringify(shared.race.winners))){
       await persist(engine.saved());
     }
     const {players,vehicles}=engine.view();
     players.sort((a,b)=>a.id.localeCompare(b.id));
     const compact=packet(players,vehicles);
     results.forEach((result,i)=>{
       const {message,resolve}=batch[i];
       resolve(result instanceof Response?result:message.wire?.v===1?compact(result,message.wire):
          Response.json({...result,players,vehicles},{headers:{'Cache-Control':'private, no-store'}}));
     });
     return;
   }
   throw Error('Room busy');
 }
 // Coalesce requests on each worker. Slow wallet lookups run in a separate batch.
 function queue(){
   let pending=[],running=false;
   const tokens=new Set();
   function schedule(){
     if(running||!pending.length)return;
     running=true;
     setTimeout(async()=>{
       const batch=pending;pending=[];
       try{await flush(batch)}
       catch{for(const job of batch)job.resolve(Response.json({error:'Room busy'},{status:503}))}
       finally{for(const job of batch)tokens.delete(job.message.token);running=false;schedule()}
     },batchMs);
   }
   return message=>new Promise(resolve=>{
     if(tokens.has(message.token))return resolve(Response.json({error:'Update pending'},{status:429}));
     tokens.add(message.token);
     pending.push({message,resolve});schedule();
   });
 }
 const moves=queue(),wallets=queue();
 return request=>handlePlayers(request,message=>(message.quizAction?wallets:moves)(message));
}

