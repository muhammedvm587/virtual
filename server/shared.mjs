import {randomUUID} from 'node:crypto';
import {localPlayers,handlePlayers,resetVehicles} from './players.mjs';
import {grade,read,stageStore} from './storage.mjs';
const url=process.env.KV_REST_API_URL||process.env.UPSTASH_REDIS_REST_URL;
const token=process.env.KV_REST_API_TOKEN||process.env.UPSTASH_REDIS_REST_TOKEN;
export const enabled=!!(url&&token);
async function command(...args){
 const res=await fetch(url,{method:'POST',headers:{authorization:'Bearer '+token,'content-type':'application/json'},body:JSON.stringify(args),signal:AbortSignal.timeout(2400)});
 const data=await res.json();
 if(!res.ok||data.error)throw Error('Room storage unavailable');
 return data.result;
}
let nextCheck=0;
export async function triggerReset(){
 if(!enabled)throw Error('Shared storage required');
 const now=Date.now();
 await command('SET','campus:fleet-reset',String(now));
 return resetVehicles(now);
}
export async function checkReset(){
 if(!enabled||Date.now()<nextCheck)return;
 nextCheck=Date.now()+4000;
 try{resetVehicles(Number(await command('GET','campus:fleet-reset'))||0)}
 catch{nextCheck=0}
}
const swap="local old=redis.call('get',KEYS[1]); if (not old and ARGV[1]=='') or (old and cjson.decode(old).etag==ARGV[1]) then redis.call('set',KEYS[1],ARGV[2],'EX',ARGV[3]);return 1 end;return 0";
function record(key,seconds){
 return {async load(){return JSON.parse(await command('GET',key)||'null')},
 async commit(data,etag){return !!(await command('EVAL',swap,1,key,etag||'',JSON.stringify({data,etag:randomUUID()}),seconds))}};
}
// The playback manifest is small and must not depend on Blob delivery.
// Use a persistent compare-and-set record, not the expiring room cache.
const permanentSwap="local old=redis.call('get',KEYS[1]); if (not old and ARGV[1]=='') or (old and cjson.decode(old).etag==ARGV[1]) then redis.call('set',KEYS[1],ARGV[2]);return 1 end;return 0";
function permanent(key){
 return {
   async load(){return JSON.parse(await command('GET',key)||'null')},
   async commit(data,etag){
     return !!(await command('EVAL',permanentSwap,1,key,etag||'',JSON.stringify({data,etag:randomUUID()})));
   }
 };
}
const manifest=permanent('campus:stage:v1');
export const liveStage=enabled?{
 ...stageStore,
 async load(){
   const current=await manifest.load();
   if(current)return current;
   const previous=await stageStore.load().catch(()=>null);
   if(!previous)return null;
   await manifest.commit(previous.data);
   return manifest.load();
 },
 commit:manifest.commit
}:stageStore;
export const sharedChat=code=>record('chat:'+code,900);
export async function sharedPlayers(request,code,path){
 const store=record('game:'+code,1800);
 const durable=permanent('campus:'+path);
 let quiz;
 for(let i=0;i<8;i++){
   const old=await store.load();
   const engine=localPlayers('site',code,{distributed:true,grade:input=>quiz??=grade(input,code)});
   if(old)engine.resume(old.data);
   else engine.restore((await durable.load()||await read(path).catch(()=>null))?.data);
   const before=JSON.stringify(engine.saved());
   const response=await handlePlayers(request.clone(),engine);
   if(!response.ok)return response;
   if(await store.commit(engine.snapshot(),old?.etag)){
     const saved=engine.saved();
     if((old?.data?.fleet?.some(([id,v])=>v.owner && !engine.snapshot().fleet.find(([k])=>k===id)?.[1]?.owner)) || JSON.stringify(saved.winners)!==JSON.stringify(JSON.parse(before).winners)){
       const prior=await durable.load();
       await durable.commit(saved,prior?.etag);
     }
     return response;
   }
   await new Promise(done=>setTimeout(done,Math.random()*32));
 }
 return Response.json({error:'Room busy'},{status:503});
}
