import {publicRoom} from './public-room.mjs';
import {configured,databaseRecord,stageMedia} from './supabase.mjs';
import {createQuiz} from './quiz.mjs';
import {randomUUID} from 'node:crypto';
import {localPlayers,handlePlayers,resetVehicles} from './players.mjs';
import {grade as blobGrade,read,stageStore,legacyWallet} from './storage.mjs';
const url=process.env.KV_REST_API_URL||process.env.UPSTASH_REDIS_REST_URL;
const token=process.env.KV_REST_API_TOKEN||process.env.UPSTASH_REDIS_REST_TOKEN;
export const enabled=!!(url&&token);
async function command(...args){
 const res=await fetch(url,{method:'POST',headers:{authorization:'Bearer '+token,'content-type':'application/json'},body:JSON.stringify(args),signal:AbortSignal.timeout(String(args[1]).startsWith('media:')?30000:2400)});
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
 if(configured)return databaseRecord(key,enabled?async()=>JSON.parse(await command('GET',key)||'null'):null);
 return {
   async load(){return JSON.parse(await command('GET',key)||'null')},
   async commit(data,etag){
     return !!(await command('EVAL',permanentSwap,1,key,etag||'',JSON.stringify({data,etag:randomUUID()})));
   }
 };
}
// Legacy wallet rows are immutable inputs. Purchases and wins live in the
// awarded set. Never grant another try for a question previously missed.
export function reconcile(original,pending){
 const rows=new Map(original.map(([id,name,won,lost=[]])=>[id,[id,name,new Set(won),new Set(lost)]]));
 for(const [id,name,won,lost=[]] of pending){
   if(!rows.has(id))rows.set(id,[id,name,new Set(),new Set()]);
   const row=rows.get(id);
   for(const k of won)if(!row[3].has(k))row[2].add(k);
   for(const k of lost)if(!row[2].has(k))row[3].add(k);
 }
 return [...rows.values()].map(([id,name,won,lost])=>[id,name,[...won],[...lost]]);
}
export async function grade(input,room){
 if(!enabled&&!configured)return blobGrade(input,room);
 const scope=room.startsWith('solo-')?'solo':room||'public';
 const store=permanent('campus:wallet:v1:'+scope);
 try{
  for(let i=0;i<6;i++){
    const old=await store.load();
    let ledger=old?.data??{verified:false,rows:[],retry:0};
    let changed=false;
    if(!ledger.verified && Date.now()>=ledger.retry){
      try{
        const original=await legacyWallet('quiz/'+scope+'.json');
        ledger={verified:true,rows:reconcile(original,ledger.rows)};
      }catch{
        ledger.retry=Date.now()+120000;
      }
      changed=true;
    }
    const pending=!ledger.verified;
    if(pending && input.action?.type==='buy')return {error:'Purchases are paused until the original balance is verified.'};
    const result=createQuiz('site',room,ledger.rows)(input);
    if((changed||result.recorded)&&!await store.commit(ledger,old?.etag))continue;
    return {...result,pending};
  }
 }catch{return {error:'Could not access the wallet. Try again shortly.'}}
 return {error:'Wallet busy. Try again.'};
}
const manifest=permanent('campus:stage:v1');
const previousStage=enabled?{
 ...stageStore,
 async load(){
   const current=await manifest.load();
   if(current)return current;
   const previous=await stageStore.load().catch(()=>null);
   if(!previous)return null;
   await manifest.commit(previous.data);
   return manifest.load();
 },
 // New uploads use the shared private store. Unpublished parts expire.
 async put(key,bytes){
   const value=Buffer.from(bytes).toString('base64');
   if(await command('SET','media:'+key,value,'EX',7200)!=='OK')throw Error('Upload failed');
 },
 async get(key){
   const data=await command('GET','media:'+key);
   return data?Buffer.from(data,'base64'):stageStore.get(key);
 },
 async remove(key){await command('DEL','media:'+key)},
 async commit(next,etag){
   if(!configured && next.screen?.kind==='upload' && !next.draft && next.keys?.length){
     for(const key of next.keys)await command('PERSIST','media:'+key);
   }
   return manifest.commit(next,etag);
 }
}:stageStore;
export const liveStage=configured?{
 ...previousStage,...stageMedia(previousStage),
 load:async()=>{
   const current=await manifest.load();
   if(current)return current;
   const old=await stageStore.load();
   if(!old)return null;
   await manifest.commit(old.data);
   return manifest.load();
 },
 commit:manifest.commit
}:previousStage;
export const sharedChat=code=>record('chat:'+code,900);
const publicSaved=permanent('campus:rooms/public.json');
const publicPlayers=publicRoom({
 command,grade,
 async restore(engine){
   const previous=await record('game:',1800).load();
   if(previous)engine.resume(previous.data);
   else engine.restore((await publicSaved.load()||await read('rooms/public.json').catch(()=>null))?.data);
 },
 async persist(data){
   const old=await publicSaved.load();
   await publicSaved.commit(data,old?.etag);
 }
});
export async function sharedPlayers(request,code,path){
 if(!code)return publicPlayers(request);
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
