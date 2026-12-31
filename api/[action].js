import {enabled,grade,sharedChat,sharedPlayers,liveStage,triggerReset,checkReset} from '../server/shared.mjs';
import {localPlayers,handlePlayers} from '../server/players.mjs';
import {localChat,handleChat} from '../server/chat.mjs';
import {handleStage} from '../server/stage.mjs';
import {commit,read} from '../server/storage.mjs';
const rooms=new Map();

export default async function handler(req,res){
 const started=performance.now();
 const url=new URL(req.url,'https://'+req.headers.host);
 url.searchParams.delete('action');
 const route=url.pathname.split('/').pop();
 res.setHeader('Cache-Control','private, no-store');
 if(!['players','chat','stage'].includes(route))return res.status(404).end();
 const code=url.searchParams.get('room')||'';
 if(code&&!/^(room-[A-F0-9]{12}|solo-[a-f0-9]{32})$/.test(code))return res.status(400).end();
 const distributed=enabled&&!code.startsWith('solo-');
 if(route==='players'||route==='chat')res.setHeader('X-Campus-Storage',distributed?'shared':'local');
 const now=Date.now();
 for(const [id,r] of rooms)if(id && now-r.time>1800000)rooms.delete(id);
 if(!rooms.has(code)){
   if(rooms.size>=128)return res.status(503).end();
   const players=localPlayers('site',code,{grade:input=>grade(input,code)});
   const path='rooms/'+(code||'public')+'.json';
   const ready=distributed||code.startsWith('solo-')?Promise.resolve():read(path).then(row=>players.restore(row?.data));
   rooms.set(code,{players,chat:localChat('chat:'+code),ready,path});
 }
 const room=rooms.get(code);room.time=now;
 if(route==='players')await Promise.all([room.ready,checkReset()]);
 const headers=new Headers();
 for(const k of ['authorization','origin','sec-fetch-site','content-type','content-length'])if(req.headers[k])headers.set(k,req.headers[k]);
 const body=req.method==='POST'?(Buffer.isBuffer(req.body)||typeof req.body==='string'?req.body:JSON.stringify(req.body)):undefined;
 const request=new Request(url,{method:req.method,headers,body});
 const response=route==='stage'?await handleStage(request,{...liveStage,resetVehicles:triggerReset},process.env.STAGE_ADMIN_KEY?.trim()):route==='players'?(distributed?await sharedPlayers(request,code,room.path):await handlePlayers(request,room.players)):await handleChat(request,distributed?sharedChat(code):room.chat);
 if(!distributed && route==='players' && response.ok && !code.startsWith('solo-')){
   const saved=room.players.saved();
   const winners=JSON.stringify(saved.winners);
   if(req.body?.parked || (room.winners && winners!==room.winners)){
     const old=await read(room.path);
     if(await commit(room.path,saved,old?.etag))room.winners=winners;
   }else room.winners=winners;
 }
 if(route==='players')res.setHeader('Server-Timing','game;dur='+Math.round(performance.now()-started));
 response.headers.forEach((v,k)=>res.setHeader(k,v));
 res.status(response.status).end(Buffer.from(await response.arrayBuffer()));
}



