// Run from project root with Chrome and playwright-core available via Node.
const {chromium}=require('playwright-core'),fs=require('fs');
(async()=>{const b=await chromium.launch({channel:'chrome',timeout:45000,args:['--disable-accelerated-video-encode','--enable-unsafe-swiftshader','--disable-background-networking','--disable-extensions','--disable-dev-shm-usage']});try{
const mobile=!process.argv.includes('--desktop');
console.log(mobile?'Touch':'Desktop');
const p=await b.newPage({viewport:{width:960,height:540},hasTouch:mobile,isMobile:mobile,deviceScaleFactor:1});
if(!mobile)await p.addInitScript(()=>Object.defineProperty(navigator,'deviceMemory',{value:4}));
p.setDefaultTimeout(150000);p.on('pageerror',e=>{console.error(e);process.exitCode=1});

await p.route('**/*',async r=>{if(new URL(r.request().url()).pathname==='/api/players'){

 return r.fulfill({json:{id:'local',players:[],vehicles:[]}});

}
let f='site'+new URL(r.request().url()).pathname;if(f.endsWith('/'))f+='index.html';
if(f.endsWith('/main.js'))return r.fulfill({contentType:'application/javascript',body:fs.readFileSync(f,'utf8')+'\nwindow.aerialCheck=()=>Object.assign(drone,{x:48,y:193,z:101,yaw:0,pitch:-1.34,vx:0,vy:0,vz:0});window.flightState=()=>[world.third,drone.third,drone.yaw,!!recording,drone.fov];window.inspectFlight=()=>[drone?.x,drone?.y,drone?.z,player.x,player.z,drone?.yaw];window.skipFlight=()=>{for(let i=0;i<300;i++)flyStep(.1,i)};'});
if(fs.existsSync(f)&&fs.statSync(f).isFile())return r.fulfill({path:f});return r.fulfill({status:404})});

p.on('console',m=>{if(m.type()==='error'&&!m.text().includes('404'))console.log(m.text().slice(0,120))});
await p.goto('http://localhost:8974/',{waitUntil:'domcontentloaded'});
await p.fill('#nickname','Test');await p.press('#nickname','Enter');
await p.waitForFunction(()=>!document.getElementById('enter').disabled);
if(mobile)await p.click('#enter');else await p.press('#enter','Enter');
console.log('Ready');
const assert=require('node:assert/strict');
const state=()=>p.evaluate(()=>window.inspectFlight());
await p.waitForSelector('#minimap-open',{state:'visible'});
if(mobile)await p.tap('#minimap-open');else await p.keyboard.press('KeyM');assert.equal(await p.locator('[data-place]').count(),52);
assert.equal(await p.locator('#destinations').getByText(/ship|beach|boat|coast|pier|launch|sea swimming/i).count(),0);
await p.click('#fly');
await p.waitForSelector('#telemetry',{state:'visible'});

const tmp=require('os').tmpdir(),join=require('path').join;
const info=()=>p.evaluate(()=>window.flightState());
assert.deepEqual((await info()).slice(0,2),[true,true]);
await p.waitForTimeout(650);
await p.screenshot({path:join(tmp,'chase.jpg')});
await p.click('#drone-view');assert.equal((await info())[1],false);
await p.keyboard.press('KeyV');assert.equal((await info())[1],true);
await p.tap('#tune');
await p.selectOption('#motion','orbit');
await p.selectOption('#duration','12');
await p.selectOption('#pixels','1280');
await p.selectOption('#cadence','24');
await p.selectOption('#lens','65');
await p.screenshot({path:join(tmp,'camera-panel.jpg')});
await p.tap('#tune');
await p.waitForTimeout(3000);
const before=await state();
const download=p.waitForEvent('download',{timeout:80000});
await p.tap('#sweep');await p.waitForTimeout(1600);
console.log('Recording',await info());
assert((await info())[3]);
const clip=await download;
await clip.saveAs(join(tmp,'orbit.'+clip.suggestedFilename().split('.').pop()));
const after=await state();
assert.deepEqual(after,before);
console.log('Drone orbit finished',clip.suggestedFilename(),after);
await p.tap('#return-flight');
}finally{await b.close()}})().catch(e=>{console.error(e);process.exitCode=1});
