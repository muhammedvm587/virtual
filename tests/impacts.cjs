// Run from project root with Chrome and playwright-core available via Node.
const {chromium}=require('playwright-core'),fs=require('fs');
(async()=>{const b=await chromium.launch({channel:'chrome',timeout:45000,args:['--enable-unsafe-swiftshader','--disable-background-networking','--disable-extensions','--disable-dev-shm-usage']});try{
const mobile=!process.argv.includes('--desktop');
console.log(mobile?'Touch':'Desktop');
const p=await b.newPage({viewport:{width:812,height:375},hasTouch:mobile,isMobile:mobile,deviceScaleFactor:1});
if(!mobile)await p.addInitScript(()=>Object.defineProperty(navigator,'deviceMemory',{value:4}));
p.setDefaultTimeout(150000);p.on('pageerror',e=>{console.error(e);process.exitCode=1});

await p.route('**/*',async r=>{if(new URL(r.request().url()).pathname==='/api/players'){

 return r.fulfill({json:{id:'local',players:[],vehicles:[]}});

}
let f='site'+new URL(r.request().url()).pathname;if(f.endsWith('/'))f+='index.html';
if(f.endsWith('/main.js'))return r.fulfill({contentType:'application/javascript',body:fs.readFileSync(f,'utf8')+'\nwindow.aerialCheck=()=>Object.assign(drone,{x:48,y:193,z:101,yaw:0,pitch:-1.34,vx:0,vy:0,vz:0});window.driveTest=()=>({world,player,speedometer});window.inspectFlight=()=>[drone?.x,drone?.y,drone?.z,player.x,player.z,drone?.yaw];window.skipFlight=()=>{for(let i=0;i<300;i++)flyStep(.1,i)};'});
if(fs.existsSync(f)&&fs.statSync(f).isFile())return r.fulfill({path:f});return r.fulfill({status:404})});

p.on('console',m=>{if(m.type()==='error'&&!m.text().includes('404'))console.log(m.text().slice(0,120))});
await p.goto('http://localhost:8974/',{waitUntil:'domcontentloaded'});
await p.fill('#nickname','Test');await p.press('#nickname','Enter');
await p.waitForFunction(()=>!document.getElementById('enter').disabled);
if(mobile)await p.click('#enter');else await p.press('#enter','Enter');
console.log('Ready');
const assert=require('node:assert/strict');

const results=await p.evaluate(()=>{
 const {world,player,speedometer}=window.driveTest();
 const r=world.rides;
 const car=r.vehicles.find(v=>v.id==='car'),bike=r.vehicles.find(v=>v.id==='bike');
 const tests=[];
 for(const v of [car,bike,r.vehicles.find(v=>v.id==='bus1')]){
   if(!r.mount(v,'student',{x:11.5,z:49,yaw:0,speed:19}))throw Error('mount failed');
   const keys=new Set(['KeyW']);
   for(let i=0;i<60&&!v.impact;i++)r.step(1/60,keys);
   speedometer(v);
   const hit=v.z;
   for(let i=0;i<16;i++)r.step(1/60,new Set());
   const reverse=v.z;
   if(!v.impact||v.z<=hit||hit<38+v.length/2)throw Error('Bad impact '+v.id+' '+hit+' '+reverse);
   tests.push([v.id,v.impact.kmh,reverse-hit]);
   if(!r.exit())throw Error('Exit failed');
   r.mount(v,'student',{x:250+tests.length*12,z:250,yaw:0,speed:0});
   r.exit();
 }
 r.mount(car,'student',{x:274,z:261,yaw:0,speed:19});
 for(let i=0;i<60&&!car.impact;i++)r.step(1/60,new Set(['KeyW']));
 if(!car.impact?.vehicle)throw Error('Car to bike collision missed');
 speedometer(car);
 Object.assign(player,{x:car.x,z:car.z,yaw:0});
 return tests;
});
console.log('Impact speed km/h and rebound metres',results,'vehicle collision passed');
await p.waitForTimeout(750);
await p.screenshot({path:require('path').join(require('os').tmpdir(),'falah-impact.jpg')});
}finally{await b.close()}})().catch(e=>{console.error(e);process.exitCode=1});
