import {get,put,del} from '@vercel/blob';
import {createQuiz} from './quiz.mjs';
const options={access:'private',storeId:process.env.BLOB_STORE_ID};
const epoch=Date.UTC(2026,0,1);
export async function read(key){
 const result=await get(key,{...options,useCache:false});
 if(!result)return null;
 return {data:await new Response(result.stream).json(),etag:result.blob.etag};
}
export async function commit(key,data,etag){
 try{
   await put(key,JSON.stringify(data),{...options,contentType:'application/json',addRandomSuffix:false,allowOverwrite:!!etag,...(etag?{ifMatch:etag}:{})});
   return true;
 }catch(e){
   if(/precondition|already exists|etag|condition failed/i.test(e.message))return false;
   throw e;
 }
}
export const stageStore={
 defaultScreen:{id:'malayalam',kind:'default',url:'/media/malayalam.mp4',playing:true,offset:0,updatedAt:epoch},
 load:()=>read('stage/state.json'),
 commit:(data,etag)=>commit('stage/state.json',data,etag),
 async get(key){
   const r=await get('stage/'+key,{...options,useCache:false});
   return r?new Uint8Array(await new Response(r.stream).arrayBuffer()):null;
 },
 put:(key,bytes)=>put('stage/'+key,bytes,{...options,addRandomSuffix:false,contentType:'application/octet-stream'}),
 remove:key=>del('stage/'+key,options)
};
export async function grade(input,room){
 const key='quiz/'+(room.startsWith('solo-')?'solo':room||'public')+'.json';
 for(let n=0;n<5;n++){
   let old;
   try{old=await read(key)}catch{
     // Never substitute an empty wallet or overwrite prior scores during an outage.
     return {error:'Wallet storage is temporarily unavailable. Your saved coins have not been reset.'};
   }
   const records=old?.data||[];
   const answer=createQuiz('site',room,records)(input);
   if(!answer.recorded||await commit(key,records,old?.etag))return answer;
 }
 return {error:'Scores are busy. Try again.'};
}
