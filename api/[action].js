import {localPlayers,handlePlayers} from '../server/players.mjs';
import {localChat,handleChat} from '../server/chat.mjs';
process.env.CAMPUS_TEST_QUIZ='1';
const rooms=new Map();
const started=Date.now();
export default async function handler(req,res){
 const url=new URL(req.url,'https://'+req.headers.host);
 const route=url.pathname.split('/').pop();
 res.setHeader('Cache-Control','private, no-store');
 if(route==='stage' && req.method==='GET')return res.status(200).json({id:'malayalam',kind:'default',url:'/media/malayalam.mp4',playing:true,offset:0,updatedAt:started,now:Date.now()});
 if(!['players','chat'].includes(route))return res.status(404).end();
 const code=url.searchParams.get('room')||'';
 if(code&&!/^(room-[A-F0-9]{12}|solo-[a-f0-9]{32})$/.test(code))return res.status(400).end();
 const now=Date.now();
 for(const [id,r] of rooms)if(id && now-r.time>1800000)rooms.delete(id);
 if(!rooms.has(code)){
   if(rooms.size>=128)return res.status(503).end();
   rooms.set(code,{players:localPlayers('site',code),chat:localChat('chat:'+code)});
 }
 const room=rooms.get(code);room.time=now;
 const headers=new Headers();
 for(const k of ['origin','sec-fetch-site','content-type','content-length'])if(req.headers[k])headers.set(k,req.headers[k]);
 const body=req.method==='POST'?(typeof req.body==='string'?req.body:JSON.stringify(req.body)):undefined;
 const request=new Request(url,{method:req.method,headers,body});
 const response=route==='players'?await handlePlayers(request,room.players):await handleChat(request,room.chat);
 response.headers.forEach((v,k)=>res.setHeader(k,v));
 res.status(response.status).end(Buffer.from(await response.arrayBuffer()));
}
