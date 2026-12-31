import test from 'node:test';
import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';

test('CampusLive persistence', async t=>{
 const credential=process.env.CAMPUS_SUPABASE;
 const original=global.fetch;
 process.env.CAMPUS_SUPABASE='a'.repeat(20)+'.'+'b'.repeat(64);
 t.after(()=>{
   global.fetch=original;
   if(credential===undefined)delete process.env.CAMPUS_SUPABASE;
   else process.env.CAMPUS_SUPABASE=credential;
 });
 const {databaseRecord,stageMedia}=await import('../server/supabase.mjs');
 const legacy={etag:randomUUID(),data:{verified:false,retry:135,rows:[['id','guest',['buy:car'],['question']]]}};
 let row=null,reads=0;
 global.fetch=async(url,opts)=>{
   if(opts.method==='GET')return Response.json(row);
   const {data,etag,previous}=JSON.parse(opts.body);
   if(previous!==row?.etag)return new Response(null,{status:409});
   row={data,etag};
   return Response.json({});
 };
 const db=databaseRecord('campus:wallet:v1:solo',async()=>{reads++;return legacy});
 assert.deepEqual(await db.load(),legacy);
 assert.deepEqual(await db.load(),legacy);
 assert.equal(reads,1);
 assert.equal(await db.commit({...legacy.data,retry:210},legacy.etag),true);
 assert.equal(await db.commit({...legacy.data,rows:[]},legacy.etag),false);
 assert.deepEqual((await db.load()).data.rows,legacy.data.rows);
 global.fetch=async()=>new Response(null,{status:503});
 await assert.rejects(db.load(),/unavailable/);
 assert.equal(reads,1);
 global.fetch=async()=>Response.json({etag:randomUUID(),data:{}});
 await assert.rejects(db.load(),/Unexpected/);
 const media=stageMedia({get:key=>'old:'+key});
 assert.equal(await media.get('part-legacy'),'old:part-legacy');
 const uploaded=Buffer.from([1,2,3]);
 global.fetch=async(url,opts)=>{
   assert.equal(new URL(url).searchParams.get('key'),'sb-part-test');
   if(opts.method==='PUT')assert.deepEqual(opts.body,uploaded);
   return new Response(uploaded);
 };
 await media.put('sb-part-test',uploaded);
 assert.deepEqual(await media.get('sb-part-test'),uploaded);
});

