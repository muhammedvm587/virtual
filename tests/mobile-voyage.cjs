// Run from project root with Chrome and playwright-core available via Node.
const {chromium}=require('playwright-core'),fs=require('fs');
(async()=>{const b=await chromium.launch({channel:'chrome',timeout:45000,args:['--enable-unsafe-swiftshader','--disable-background-networking','--disable-extensions','--disable-dev-shm-usage']});try{
const p=await b.newPage({viewport:{width:812,height:375},hasTouch:true,isMobile:true,deviceScaleFactor:1});
p.setDefaultTimeout(90000);p.on('pageerror',e=>{console.error(e);process.exitCode=1});
const {localPlayers}=await import('../server/players.mjs');
const {ships}=await import('../site/src/coast-plan.js');
const {deckPose}=await import('../site/src/deck.js');
let sim,home,step=0;
const outfits=['student','visitor','usthad','shaikh'];
async function advance(body){
 const heading=Math.PI+.11*Math.sin(step*.15);
 const pose={...home,z:350+step*1.6,yaw:heading};
 const drive={x:pose.x,z:pose.z,y:.04,yaw:heading,vehicle:pose.id,pose:'ride',name:'Pilot',outfit:'student',speed:8};
 if(!step)await sim({token:'pilot',state:{...drive,x:home.x,z:home.z,yaw:home.yaw}});
 await sim({token:'pilot',state:drive});
 for(let i=0;i<98;i++){
   const x=home.cruise?(i%5-2)*.97:(i%2?5.75:-5.75);
   const z=home.cruise?Math.floor(i/5)*2.1-20+Math.sin(step*.14+i)*.7:Math.floor(i/2)*.74-17.4+Math.sin(step*.14)*.6;
   const state={...deckPose(pose,x,z,0),name:'Guest '+i,outfit:outfits[i%4],deck:[x,z,0,pose.id],pose:'walk',speed:1.5,vehicle:null};
   await sim({token:'guest'+i,state});
 }
 const result=await sim({token:'local',state:body});
 step++;
 return {...result,...sim.view(),now:Date.now()};
}
await p.route('**/*',async r=>{if(new URL(r.request().url()).pathname==='/api/players'){
 const body=r.request().postDataJSON();
 if(!home||body.leave)return r.fulfill({json:{id:'local',players:[],vehicles:[]}});
 return r.fulfill({json:await advance(body)});
}
let f='site'+new URL(r.request().url()).pathname;if(f.endsWith('/'))f+='index.html';
if(f.endsWith('/main.js'))return r.fulfill({contentType:'application/javascript',body:fs.readFileSync(f,'utf8')+'\nwindow.check=currentView;window.ship=()=>[player.deck?.v.id,player.deck?.v.z,player.deck?.z];window.board=id=>{world.visit(id);Object.assign(player.deck,{x:0,z:-22});player.step(.01);changing=true};window.passenger=()=>player.deck?.v.id;window.stopGame=pause;window.jumpTo=id=>{world.visit(id);changing=true};'});
if(f.endsWith('/world.js'))return r.fulfill({contentType:'application/javascript',body:fs.readFileSync(f,'utf8').replace('const daylight=','window.stats={scene,renderer};const daylight=')});
if(fs.existsSync(f)&&fs.statSync(f).isFile())return r.fulfill({path:f});return r.fulfill({status:404})});

await p.goto('http://localhost:8974/',{waitUntil:'domcontentloaded'});
await p.fill('#nickname','Test');await p.press('#nickname','Enter');
await p.waitForFunction(()=>!document.getElementById('enter').disabled);
await p.tap('#enter');
console.log('Ready');
for(const v of ships){
 home=v;step=0;sim=localPlayers('site','',{distributed:true,batched:true,grade:async()=>({})});
 await p.evaluate(id=>window.board(id),v.place);
 await p.waitForFunction(id=>ship()[0]===id&&ship()[1]>352&&check().online===100,v.id);
 await p.waitForTimeout(900);
 const metrics=await p.evaluate(async()=>{
   const data=[],t=performance.now(),start=ship(),renderer=stats.renderer;
   let frame=renderer.info.render.frame,prev=t;
   do{
     await new Promise(requestAnimationFrame);
     const now=performance.now(),r=renderer.info.render;
     if(r.frame!==frame){data.push([now-prev,r.calls,r.triangles]);prev=now;frame=r.frame}
   }while(performance.now()-t<5000||data.length<5);
   const median=i=>data.map(row=>row[i]).sort((a,b)=>a-b)[Math.floor(data.length/2)];
   return {online:check().online,start,end:ship(),frames:data.length,fps:+(data.length*1000/(prev-t)).toFixed(1),medianMs:Math.round(median(0)),p95Ms:Math.round(data.map(d=>d[0]).sort((a,b)=>a-b)[Math.floor(data.length*.95)]),calls:median(1),triangles:median(2)};
 });
 console.log(JSON.stringify(metrics));
 if(metrics.online!==100||metrics.end[0]!==v.id||Math.abs(metrics.end[2]-metrics.start[2])>.01||metrics.end[1]<=metrics.start[1])throw Error('Passenger did not travel');
}
}finally{await b.close()}})().catch(e=>{console.error(e.message.slice(0,260));process.exitCode=1})
