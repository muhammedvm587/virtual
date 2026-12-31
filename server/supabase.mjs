import {randomUUID} from 'node:crypto';

// Use one credential so an incomplete configuration can never select the wrong project.
const token=process.env.CAMPUS_SUPABASE?.trim();
export const configured=!!token;
const prefix='sb-part-';

async function send(key,method='GET',body){
 if(!/^[a-z0-9]{20}\.[a-f0-9]{64}$/.test(token||''))throw Error('Campus storage configuration invalid');
 const endpoint='https://'+token.split('.')[0]+'.supabase.co/functions/v1/campus-store';
 const response=await fetch(endpoint+'?key='+encodeURIComponent(key),{
   method,headers:{'x-campus-token':token,'Content-Type':typeof body==='string'?'application/json':'application/octet-stream'},
   body,cache:'no-store',redirect:'error',signal:AbortSignal.timeout(20000)
 });
 if(!response.ok && !(response.status===409 && method==='PUT' && !key.startsWith(prefix))){
   throw Error('Campus storage unavailable ('+response.status+')');
 }
 return response;
}

function valid(key,entry){
 const data=entry?.data;
 if(!entry?.etag || !data || typeof data!=='object' ||
    (key.startsWith('campus:wallet:') && (typeof data.verified!=='boolean' || !Array.isArray(data.rows))) ||
    (key==='campus:stage:v1' && !data.screen))throw Error('Unexpected saved record');
 return entry;
}

export function databaseRecord(key,readPrevious){
 async function current(){
   const row=await (await send(key)).json();
   return row===null?null:valid(key,row);
 }
 async function save(entry,previous){
   valid(key,entry);
   const result=await send(key,'PUT',JSON.stringify({...entry,previous}));
   return result.ok;
 }
 return {
   async load(){
     const found=await current();
     if(found || !readPrevious)return found;
     // Only a confirmed absence permits importing the previous Redis record.
     // Concurrent first loads must agree on the winning insert.
     const original=await readPrevious();
     if(!original)return null;
     if(await save(original))return original;
     const winner=await current();
     if(!winner)throw Error('Record import failed');
     return winner;
   },
   commit:(data,previous)=>save({data,etag:randomUUID()},previous)
 };
}

export function stageMedia(legacy){
 return {
   partPrefix:prefix,
   async put(key,bytes){
     if(!key.startsWith(prefix))throw Error('Invalid upload key');
     await send(key,'PUT',bytes);
   },
   async get(key){
     if(!key.startsWith(prefix))return legacy.get(key);
     return Buffer.from(await (await send(key)).arrayBuffer());
   },
   async remove(key){
     // Older media is retained for recovery, including pre-cutover uploads.
     if(key.startsWith(prefix))await send(key,'DELETE');
   }
 };
}

