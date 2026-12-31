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
if(f.endsWith('/main.js'))return r.fulfill({contentType:'application/javascript',body:fs.readFileSync(f,'utf8')+'\nwindow.aerialCheck=()=>Object.assign(drone,{x:48,y:193,z:101,yaw:0,pitch:-1.34,vx:0,vy:0,vz:0});window.inspectFlight=()=>[drone?.x,drone?.y,drone?.z,player.x,player.z,drone?.yaw];window.skipFlight=()=>{for(let i=0;i<300;i++)flyStep(.1,i)};'});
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
const before=await state();await p.waitForTimeout(650);await p.screenshot({path:require('path').join(require('os').tmpdir(),'flight-'+mobile+'.jpg')});
if(mobile){
 await p.tap('#fast-flight');
 const c=await p.context().newCDPSession(p);
 const pt=async sel=>{const r=await p.locator(sel).boundingBox();return {x:r.x+r.width/2,y:r.y+r.height/2}};
 const up=await pt('[data-fly=KeyE]'),joy=await pt('#stick');
 const touch=(type,touchPoints)=>c.send('Input.dispatchTouchEvent',{type,touchPoints});
 await touch('touchStart',[joy,up]);
 await touch('touchMove',[{...joy,y:joy.y-41},up]);
 await p.waitForTimeout(650);await touch('touchEnd',[]);
 const moved=await state();assert(moved[1]>before[1]&&moved[2]!==before[2]);
 await touch('touchStart',[{x:460,y:160}]);await touch('touchMove',[{x:550,y:145}]);await touch('touchEnd',[]);
 assert.notEqual((await state())[5],before[5]);
 await p.tap('#home-flight');
}else{
 await p.keyboard.down('KeyW');await p.keyboard.down('KeyE');await p.waitForTimeout(650);
 assert((await state())[1]>before[1]);assert.notEqual((await state())[2],before[2]);
 await p.keyboard.up('KeyW');await p.keyboard.up('KeyE');await p.keyboard.press('KeyR');
}
await p.keyboard.down('ArrowRight');await p.keyboard.down('Shift');
await p.evaluate(()=>window.skipFlight());
const far=await state();assert(Math.hypot(far[0]-before[0],far[2]-before[2])>1400);
await p.keyboard.up('ArrowRight');await p.keyboard.up('Shift');await p.keyboard.press('KeyR');
if(mobile)await p.tap('#return-flight');else await p.keyboard.press('KeyX');
const end=await state();assert.equal(end[0],undefined);assert.deepEqual(end.slice(3,5),before.slice(3,5));
if(mobile){
 for(const id of [51,52,48,49]){
  await p.locator('#map').evaluate(b=>b.click());
  await p.locator('[data-place="'+id+'"]').evaluate(b=>b.click());
  console.log('Visited',id,await state());
  await p.waitForTimeout(450);
  await p.screenshot({path:require('path').join(require('os').tmpdir(),'falah-'+id+'.jpg')});
 }
 await p.waitForTimeout(650);
 assert.deepEqual((await state()).slice(3,5),[120,119]);
 await p.locator('#map').evaluate(b=>b.click());await p.tap('#fly');
 await p.waitForTimeout(750);
 await p.evaluate(()=>window.aerialCheck());
 await p.waitForTimeout(900);
 await p.screenshot({path:require('path').join(require('os').tmpdir(),'falah-layout.jpg')});
}
console.log(mobile?'touch':'desktop','passed',before,far,end);

}finally{await b.close()}})().catch(e=>{console.error(e);process.exitCode=1});
