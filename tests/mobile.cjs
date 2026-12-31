// Run from project root with Chrome and playwright-core available via Node.
const {chromium}=require('playwright-core'),fs=require('fs');
(async()=>{const b=await chromium.launch({channel:'chrome',timeout:45000,args:['--enable-unsafe-swiftshader','--disable-background-networking','--disable-extensions','--disable-dev-shm-usage']});try{
const p=await b.newPage({viewport:{width:812,height:375},hasTouch:true,isMobile:true,deviceScaleFactor:2});
p.setDefaultTimeout(90000);p.on('pageerror',e=>{console.error(e);process.exitCode=1});
await p.route('**/*',async r=>{let f='site'+new URL(r.request().url()).pathname;if(f.endsWith('/'))f+='index.html';
if(f.endsWith('/main.js'))return r.fulfill({contentType:'application/javascript',body:fs.readFileSync(f,'utf8')+'\nwindow.check=currentView;window.jumpTo=id=>{world.visit(id);changing=true};'});
if(f.endsWith('/world.js'))return r.fulfill({contentType:'application/javascript',body:fs.readFileSync(f,'utf8').replace('const daylight=','window.stats={scene,renderer};const daylight=')});
if(fs.existsSync(f)&&fs.statSync(f).isFile())return r.fulfill({path:f});return r.fulfill({status:404})});
await p.goto('http://localhost:8974/',{waitUntil:'domcontentloaded'});console.log('loaded');
await p.fill('#nickname','Test');await p.tap('[value=solo]');console.log('load button',await p.locator('#enter').isVisible(),await p.locator('#enter').textContent());await p.locator('#enter:not(:disabled)').waitFor();for(const choice of ['visitor','shaikh','usthad','student']){await p.tap('[data-outfit='+choice+']');console.log(choice,await p.evaluate(()=>[document.querySelector('[data-outfit][aria-pressed=true]').dataset.outfit,document.querySelector('#portrait').getContext('2d').getImageData(190,230,1,1).data.join(',')]))}await p.tap('#enter');console.log('entered');
await p.waitForTimeout(1200);console.log(await p.evaluate(()=>[stats.renderer.info.render,check()?.area]));
await p.evaluate(()=>jumpTo(25));await p.tap('#ride');await p.waitForTimeout(550);
console.log(await p.evaluate(()=>[stats.renderer.info.render,check().vehicle]));
for(const [width,height] of [[360,740],[640,320],[812,375]]){await p.setViewportSize({width,height});await p.waitForTimeout(260); console.log(width);await p.evaluate(()=>{window.results=[];let i=0; for(const k of ['turn-left','turn-right','gas','brake','boost','ride']){const el=document.getElementById(k),r=el.getBoundingClientRect();if(!r.width||!r.height||document.elementFromPoint(r.x+r.width/2,r.y+r.height/2)?.closest('button')!==el)throw Error(k+' inaccessible '+JSON.stringify(r))}});
}
const cd=await p.context().newCDPSession(p);
const button=async id=>{const b=await p.locator('#'+id).boundingBox();return {x:b.x+b.width/2,y:b.y+b.height/2}};
const gas=await button('gas'),left=await button('turn-left'),brake=await button('brake');
const touch=async(...pts)=>cd.send('Input.dispatchTouchEvent',{type:pts.length?'touchStart':'touchEnd',touchPoints:pts.map((q,id)=>({...q,id}))});
const state=()=>p.evaluate(()=>[check().speed,check().yaw]);
const start=await state();await touch(gas,left);await p.waitForTimeout(450);const driving=await state();await touch();
console.log('drive',start,driving);if(!driving[0]||driving[1]===start[1])throw Error('drive');
await touch(brake);await p.waitForTimeout(1550);if((await state())[0]>=0)throw Error('Reverse not engaged');await touch();await p.waitForTimeout(450);
await p.tap('#ride');if(await p.evaluate(()=>check().vehicle))throw Error('Park failed');console.log('Mobile drive passed');
}finally{await b.close()}})().catch(e=>{console.error(e);process.exitCode=1})
