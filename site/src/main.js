import {prefs,saveSettings,unlock} from './environment.js';
import {berth,ships} from './coast-plan.js';
import * as T from 'three';
import { createWorld } from './world.js';
import { createPerson } from './people.js';
import { places, goals, locate, airborne, pickups } from './tour.js';
import { roadHeight } from './roads.js';
import { createChat } from './chat.js';
import { raceClub } from './racing.js';
import { createMinimap } from './minimap.js';
import {chooseMode,modeLabel} from './modes.js';
import { atCounter } from './districts.js';
import { createQuiz } from './quiz.js';
import { nearSpot } from './quiz-spots.js';

const get=id=>document.getElementById(id);
const app=get('app'), canvas=get('world'), map=get('places'), outfits=get('outfits');
if(location.protocol==='http:' && !['127.0.0.1','localhost'].includes(location.hostname)){
  document.querySelector('a.admin')?.remove();
}
const touch=matchMedia('(pointer: coarse)').matches || navigator.maxTouchPoints>0;
app.classList.toggle('touch',touch);
const active=()=>app.dataset.mode==='playing';
const locked=()=>document.pointerLockElement===canvas;
const chat=createChat({active,onOpen(){
  player.resetInput();drag=null;thumb=null;changing=true;
  resetThumb();
  stopDrive();
  if(locked())document.exitPointerLock();
},onClose(){
  if(!active())return;
  last=performance.now();
  if(!touch && !world.overview && !locked()){
    try{canvas.requestPointerLock?.()?.catch(()=>{})}catch{}
  }
}});
const received=new Set();
const keys=new Set(['KeyW','KeyA','KeyS','KeyD','ArrowUp','ArrowDown','ArrowLeft','ArrowRight','ShiftLeft','ShiftRight']);
let world,player,races,name='',style='student',started=false,area=0,anchor,changing=true;
const quiz=createQuiz({request:body=>world.network.quiz(body),wear:id=>{style=id;world.outfit(id);world.network.wear(id);changing=true},pause,resume,active,notify});
const station=()=>world.overview || races.competing || world.rides.active || player.seated || player.swimming ? undefined : nearSpot(player);
let paintMap,frame,last,hideNotice,drag=null,thumb=null,sound=false;
const update=(node,value)=>{if(node.textContent!==value)node.textContent=value};
function notify(message,delay=4300){
  clearTimeout(hideNotice);
  const toast=get('toast');toast.hidden=false;toast.textContent=message;
  hideNotice=setTimeout(()=>toast.hidden=true,delay);
}

// Draw a full-length preview of exactly the same model used for walking.
let preview;
function showOutfit(choice){
  style=choice;
  for(const button of document.querySelectorAll('[data-outfit]'))
    button.setAttribute('aria-pressed',button.dataset.outfit===choice);
  if(!world){
    get('preview-note').textContent=choice[0].toUpperCase()+choice.slice(1)+' selected · Loading preview…';
    return;
  }
  if(!preview){
    const camera=new T.PerspectiveCamera(32,392/580,.05,20);
    camera.position.set(.1,1.1,3.68);camera.lookAt(0,.89,0);
    const scene=new T.Scene();
    const light=new T.DirectionalLight(0xffe8ce,2.18);
    light.position.set(3,5,4);
    scene.add(light,new T.HemisphereLight(0xf2faff,0xffdfcb,2.03));
    scene.background=new T.Color(0x50817d);
    const cache=new Map();
    preview=outfit=>{
      if(!cache.has(outfit))cache.set(outfit,createPerson(outfit));
      const model=cache.get(outfit);model.rotation.y=.32;
      scene.add(model);world.portrait(scene,camera,get('portrait'));scene.remove(model);
    };
  }
  try{
    preview(choice);
    get('preview-note').hidden=true;
  }catch(error){
    console.warn('Outfit preview unavailable',error);
    get('preview-note').textContent='Outfit selected';
    get('preview-note').hidden=false;
  }
}
function wardrobe(){
  outfits.showModal();showOutfit(style);
}
get('nickname').oninput=e=>e.target.setCustomValidity('');
get('welcome').onsubmit=e=>{
  e.preventDefault();
  name=get('nickname').value.trim();
  if(!name){
    get('nickname').setCustomValidity('Enter your name to continue.');
    get('nickname').reportValidity();return;
  }
  chooseMode(e.submitter?.value||'public',wardrobe);
};
for(const button of document.querySelectorAll('[data-outfit]'))
  button.onclick=()=>showOutfit(button.dataset.outfit);
get('enter').onclick=()=>{
  outfits.close();
  world.outfit(style);
  if(!started){
    started=true;
    get('welcome').hidden=true;get('resume').hidden=false;
    get('title').textContent='Walk paused';
    // The entry view has already been drawn during loading.
    travel(6);
    chat.start(name);
    notify('Welcome, '+name+'. '+(touch?'Use the joystick to walk and swipe to look.':'Walk with the arrow keys or WASD. Press M for places or V to see your outfit.'),6500);
  }else{resume();notify('Outfit changed. '+(touch?'Tap the camera to switch views.':'Press V to switch views.'))}
  get('session-label').textContent=modeLabel();
  world.network.join(name,style);
  quiz.refresh();
};
get('edit').onclick=wardrobe;
function arrive(id,force=false){
  if(id===area && !force)return;
  area=id;
  const [title,info]=places[id-1];
  update(get('location'),title);
  const milestone=goals.includes(id) && !received.has(id);
  if(milestone)received.add(id);
  const complete=received.size===goals.length;
  update(get('mission'),complete?'Mission complete ✓':'Mission   '+received.size+' / 3');
  if(milestone && complete)notify('Mission complete, '+name+'! You found the library, computer lab and auditorium.',6500);
  else notify((milestone?'Found '+title+'! ':'')+info);
}
function travel(id){
  if(boarding || races?.competing)return;
  if(world.rides.active && !leaveRide())return;
  if(map.open)map.close();
  world.visit(id);
  world.swim.step(0);
  anchor={x:player.x,z:player.z};
  app.classList.toggle('air',airborne.has(id));
  get('land').hidden=!world.overview;
  if(world.overview)get('seat-hint').hidden=true;
  get('view').hidden=!!world.overview;
  arrive(id,true);
  changing=true;
  if(!active())resume();
}
function leaveRide(){
  const v=world.rides.active;
  const position=world.rides.exit();
  if(!position){notify('Move a little farther away to park.');return false}
  player.spawn(position.x,position.z,position.floor??roadHeight,position.yaw,-.16);
  world.network.park(v);
  releasePedals();boostPointer=null;resetThumb();
  app.classList.remove('riding');
  changing=true;anchor=null;
  return true;
}
let boarding=false;
async function ride(){
  if(boarding || races.competing)return;
  if(world.rides.active){leaveRide();return}
  if(player.seated || player.air)return;
  const v=player.deck?.v||world.rides.near(player.x,player.z);
  if(v?.ship&&!player.deck){travel(v.place);return}
  if(v?.ship&&v.occupied){notify('Another player is piloting '+v.label+'.');return}
  if(!v){notify('Choose a free vehicle in Places, then move close to it.');return}
  if(!quiz.canRide(v.id)){notify('Unlock '+v.label+' in the coin shop first.');return}
  boarding=true;
  const seat=await world.network.claim(v);
  boarding=false;
  if(!seat || !active() || Math.hypot(player.x-seat.x,player.z-seat.z)>Math.max(4.5,v.length*.72+1.6) || !world.rides.mount(v,style,seat)){
    notify('This ride is unavailable. Choose another vehicle in Places.');return;
  }
  player.spawn(v.x,v.z,roadHeight,v.yaw,0);
  resetThumb();
  app.classList.add('riding');changing=true;
  anchor={x:v.x,z:v.z};
  arrive([...pickups].find(([,item])=>item.id===v.id)[0]);
  notify(touch?'Hold ‹ or › to steer. Hold Go or Boost. Brake stops, then reverses.':'W/S to drive • A/D to steer • Hold Shift to boost • R to park',4000);
}
get('ride').onclick=ride;
const boostButton=get('boost'),dial=get('speedometer'),speedFill=get('speed-fill');
let boostPointer=null;
const pedals=new Map(),turns=new Map();
let steer=0,reverseWait=0;
for(const [id,direction] of [['turn-left',-1],['turn-right',1]]){
  const button=get(id);
  button.onpointerdown=e=>{
    if(!active()||!world.rides.active||chat.visible)return;
    e.preventDefault();button.setPointerCapture(e.pointerId);
    turns.set(e.pointerId,direction);button.classList.add('pressed');
  };
  button.onpointerup=button.onpointercancel=button.onlostpointercapture=e=>{
    turns.delete(e.pointerId);
    if(![...turns.values()].includes(direction))button.classList.remove('pressed');
  };
  button.oncontextmenu=e=>e.preventDefault();
}
function touchDrive(v,dt){
  const brake=[...pedals.values()].includes(1);
  const gas=pedals.size>0||boostPointer!==null;
  reverseWait=brake&&v.speed<=.01?reverseWait+dt:0;
  const z=brake?(reverseWait>.42?1:0):gas?-1:0;
  let side=0;
  for(const dir of turns.values())side+=dir;
  // Gentle short taps, full steering for a sustained turn. Centre on release.
  if(!side || side*steer<0)steer=0;
  steer=Math.max(-1,Math.min(1,steer+side*dt*5.5));
  return {x:steer,z};
}
for(const [id,direction] of [['gas',-1],['brake',1]]){
  const pedal=get(id);
  pedal.onpointerdown=e=>{
    if(!active()||!world.rides.active||chat.visible)return;
    e.preventDefault();
    pedal.setPointerCapture(e.pointerId);
    pedals.set(e.pointerId,direction);pedal.classList.add('pressed');
  };
  pedal.onpointercancel=pedal.onlostpointercapture=pedal.onpointerup=e=>{
    pedals.delete(e.pointerId);
    if(![...pedals.values()].includes(direction)){
      pedal.classList.remove('pressed');if(direction===1)reverseWait=0;
    }
  };
}
function releasePedals(){
  pedals.clear();turns.clear();steer=reverseWait=0;
  for(const id of ['turn-left','turn-right'])get(id).classList.remove('pressed');
  get('gas').classList.remove('pressed');get('brake').classList.remove('pressed');
}
function stopDrive(){
  releasePedals();
  boostPointer=null;
  if(world.rides.active)Object.assign(world.rides.active,{speed:0,boosting:false});
}
boostButton.onpointerdown=e=>{
  if(e.button!==0 || !active() || !world.rides.active || boostPointer!==null)return;
  advance();boostPointer=e.pointerId;
  boostButton.setPointerCapture(e.pointerId);
};
boostButton.onpointerup=boostButton.onpointercancel=boostButton.onlostpointercapture=e=>{
  if(e.pointerId!==boostPointer)return;
  if(active())advance();
  boostPointer=null;
};
boostButton.oncontextmenu=e=>e.preventDefault();
function speedometer(v){
  if(!v){if(pedals.size||turns.size||steer)releasePedals();boostPointer=null;return}
  const kmh=Math.round(Math.abs(v.speed)*3.6);
  const boosted=!!v.boosting && v.speed>0 && !races.locked;
  update(get('speed-number'),String(kmh));
  update(get('gear'),v.speed<-.01?'R':'D');
  const offset=String(100-Math.min(100,Math.round(100*Math.abs(v.speed)/v.boostSpeed)));
  if(speedFill.style.strokeDashoffset!==offset)speedFill.style.strokeDashoffset=offset;
  if(dial.classList.contains('boosted')!==boosted){
    dial.classList.toggle('boosted',boosted);
    boostButton.setAttribute('aria-pressed',String(boosted));
  }
}
function displayClock(){
  const {clock,mode,phase}=world.climate;
  const auto=mode==='auto',dark=world.night;
  const label=dark?'Switch to day':'Switch to night';
  for(const button of [get('sky'),get('time')]){
    button.title=label+' (N)';button.setAttribute('aria-label',label);
    button.firstChild.nodeValue=dark?'☀':'☾';
  }
  get('time').querySelector('span').textContent=auto?'Auto · '+phase:dark?'Day':'Night';
  get('auto-time').hidden=auto;
  const clockButton=get('campus-time');
  clockButton.textContent=auto?phase+' · '+clock:'Auto · '+clock;
  clockButton.title=auto?'Following Kerala time. Tap to change lighting.':'Resume automatic Kerala time (H)';
  clockButton.classList.toggle('manual',!auto);
}
function lighting(){
  if(!world)return;
  world.toggleTime();prefs.light=world.climate.mode;saveSettings();displayClock();
  if(active())notify('Manual '+world.climate.phase.toLowerCase()+' view. '+(touch?'Tap Auto to follow campus time.':'Press H to follow campus time.'),2800);
}
function automatic(){
  if(!world)return;
  world.syncTime(true);prefs.light='auto';saveSettings();displayClock();
  if(active())notify('Automatic lighting · '+world.climate.clock+' in Kerala',2600);
}
get('sky').onclick=get('time').onclick=lighting;
get('auto-time').onclick=automatic;
get('campus-time').onclick=()=>world.climate.mode==='auto'?lighting():automatic();
const options=get('environment');
get('world-options').onclick=()=>{
  get('env-light').value=world.climate.mode;
  get('env-weather').value=prefs.weather;
  get('env-sound').checked=prefs.effects;
  get('env-volume').value=prefs.volume;get('env-look').value=prefs.look;
  readings();options.showModal();
};
function readings(){
  get('env-level').textContent=prefs.volume+'%';
  get('env-sensitivity').textContent=prefs.look+'%';
}
options.oninput=()=>{
  prefs.weather=get('env-weather').value;
  prefs.volume=Number(get('env-volume').value);
  prefs.look=Number(get('env-look').value);
  prefs.effects=get('env-sound').checked;
  prefs.light=get('env-light').value;
  if(world.climate.mode!==prefs.light){world.setLighting(prefs.light);displayClock()}
  readings();saveSettings();
};
function syncClock(){
  if(started && world && !document.hidden && world.syncTime())displayClock();
}
document.addEventListener('visibilitychange',syncClock);
get('time').hidden=true;
let drone=null;
const flightKeys=new Set([...keys,'KeyE','KeyQ','Space','ControlLeft','ControlRight']);
function homeFlight(){
  const p=world.overview?{x:0,z:50,eye:25,yaw:0}:player;
  Object.assign(drone,{x:p.x,y:Math.max(18,p.eye+16),z:p.z,yaw:p.yaw,pitch:-.48,
    vx:0,vy:0,vz:0,roll:0,next:0});
}
function exitFlight(){
  if(!drone)return;
  drone=null;world.fly(null);app.classList.remove('flying');
  player.resetInput();resetThumb();drag=null;changing=true;mapDue=0;
}
get('fly').onclick=()=>{
  if(boarding)return;
  map.close();
  drone={keys:new Set(),boost:false};
  get('fast-flight').setAttribute('aria-pressed','false');
  homeFlight();world.fly(drone);app.classList.add('flying');resume();
};
get('return-flight').onclick=exitFlight;
get('home-flight').onclick=homeFlight;
get('fast-flight').onclick=e=>{
  drone.boost=!drone.boost;e.currentTarget.setAttribute('aria-pressed',String(drone.boost));
};
for(const b of document.querySelectorAll('[data-fly]')){
  b.onpointerdown=e=>{b.setPointerCapture(e.pointerId);drone?.keys.add(b.dataset.fly)};
  b.onlostpointercapture=b.onpointercancel=b.onpointerup=()=>drone?.keys.delete(b.dataset.fly);
}
function look(dx,dy){
  if(!drone)return player.look(dx,dy);
  drone.yaw-=dx*.0026;
  drone.pitch=Math.max(-Math.PI/2,Math.min(Math.PI/2,drone.pitch-dy*.0026));
}
function flyStep(dt,now){
  const d=drone,pressed=(a,b)=>Number(d.keys.has(a)||d.keys.has(b));
  const side=pressed('KeyD','ArrowRight')-pressed('KeyA','ArrowLeft')+player.stick.x;
  const forward=pressed('KeyW','ArrowUp')-pressed('KeyS','ArrowDown')-player.stick.z;
  const lift=pressed('KeyE','Space')-Number(pressed('KeyQ','ControlLeft')||d.keys.has('ControlRight'));
  const speed=d.boost||pressed('ShiftLeft','ShiftRight')?54:15;
  const k=speed/Math.max(1,Math.hypot(side,forward)),s=Math.sin(d.yaw),c=Math.cos(d.yaw);
  const ease=1-Math.exp(-dt*5);
  d.vx+=((side*c-forward*s)*k-d.vx)*ease;
  d.vz+=((-side*s-forward*c)*k-d.vz)*ease;
  d.vy+=(lift*speed*.62-d.vy)*ease;
  d.roll+=(-.055*side-d.roll)*ease;
  d.x+=d.vx*dt;d.z+=d.vz*dt;d.y=Math.max(.65,d.y+d.vy*dt);
  if(d.y===.65&&d.vy<0)d.vy=0;
  if(now>=d.next){
    d.next=now+125;
    const heading=((Math.round(-d.yaw*180/Math.PI)%360)+360)%360;
    get('telemetry').textContent='DRONE   '+String(heading).padStart(3,'0')+'°   '+Math.round(d.y)+' m   '+Math.round(Math.hypot(d.vx,d.vy,d.vz)*3.6)+' km/h';
  }
}
function destinations(){
  exitFlight();
  if(races.competing){races.open();return}
  if(active())pause();
  get('quest').textContent=received.size===3?'Mission complete. You found all three places.':
    'Find the library, computer lab and auditorium. You have found '+received.size+' of 3.';
  get('quest').textContent+=' '+quiz.summary();
  const grid=get('destinations');grid.replaceChildren();
  places.forEach(([label],i)=>{
    const id=i+1,b=document.createElement('button'),n=document.createElement('span');
    b.dataset.place=id;
    n.textContent=received.has(id)?'✓':String(id).padStart(2,'0');
    b.classList.toggle('done',received.has(id));
    const pick=pickups.get(id);
    const busy=pick && world.rides.vehicles.find(v=>v.id===pick.id)?.occupied;
    b.append(n,label+(airborne.has(id)?' ↗':'')+(busy?(pick.ship?' · Join voyage':' · In use'):''));
    if(busy&&!pick.ship)b.disabled=true;
    b.onclick=()=>travel(id);
    grid.append(b);
  });
  map.showModal();map.scrollTop=0;
}
function advance(){
  const now=performance.now();
  const dt=Math.min(.29,Math.max(0,(now-last)/1000));
  last=now;
  if(drone){
    flyStep(Math.min(dt,.1),now);
    if(player.deck)player.step(dt);
    return;
  }
  if(boarding || races.locked)return;
  if(world.rides.active){
    const v=world.rides.active;
    const control=touch||pedals.size||boostPointer!==null?touchDrive(v,dt):player.stick;
    if(v.speed || player.keys.size || control.x || control.z){
      world.rides.step(dt,player.keys,control,boostPointer!==null);
      Object.assign(player,{x:v.x,z:v.z,yaw:v.yaw,speed:v.speed,pitch:0});
      changing=true;
    }
  }else if(!world.overview && player.step(dt))changing=true;
  if(!races.competing)world.swim.step(dt);
}
function teaAction(){
  if(player.deck || world.rides.active || world.overview || races.competing || player.swimming || player.sipping)return;
  if(!player.chaya){
    if(!atCounter(player))return;
    player.chaya=true;
    notify(touch?'Chaya is free. Tap Sit beside a chair, then Drink.':'Chaya is free. Press E near a chair to sit, then Q to drink.');
  }else{
    player.sipping=true;
    setTimeout(()=>{
      player.chaya=player.sipping=false;
      changing=true;
    },2000);
  }
  changing=true;
}
const tea=get('tea');
tea.onclick=teaAction;
let mapDue=0;
function tick(){
  if(!active())return;
  advance();
  if(drone){
    world.tick(last,true,true);
    frame=requestAnimationFrame(tick);return;
  }
  races.paint();
  const spot=station();
  quiz.update(spot);
  if(!races.competing&&!world.overview)quiz.mission(player.sipping&&player.seated?.table?'tea':player.swimming?'swim':
    Math.abs(world.rides.active?.speed||0)>1?'ride':({43:'veranda',44:'passage',45:'gallery'})[spot?.id],last);
  if(last>=mapDue){mapDue=last+(touch?185:110);paintMap(player,world.network.positions(),world.rides.vehicles)}
  speedometer(world.rides.active);
  if(changing && !world.overview){
    if(anchor && Math.hypot(anchor.x-player.x,anchor.z-player.z)>1.55)anchor=null;
    if(!anchor && !player.deck && !world.rides.active && !races.competing)arrive(locate(player.x,player.floor,player.z));
    const seated=!!player.seated;
    update(get('sit'),player.deck?'Leave ship':seated?'Stand':'Sit');
    if(get('run').getAttribute('aria-pressed')!==String(player.run))get('run').setAttribute('aria-pressed',player.run);
    setHidden(get('seat-hint'),!seated && (world.rides.active || !player.candidate()));
    update(get('seat-hint'),seated?'E   Stand':'E   Sit');
  }
  const vehicle=world.rides.active || player.deck?.v || world.rides.near(player.x,player.z);
  app.classList.toggle('passenger',!!player.deck);
  if(world.rides.active || player.swimming || races.competing)player.chaya=false;
  setHidden(tea,world.overview || races.competing || world.rides.active || player.swimming || (!player.chaya && !atCounter(player)));
  if(!tea.hidden){
    tea.disabled=!!player.sipping;
    update(tea,player.sipping?'Drinking…':player.chaya?(touch?'Drink':'Q   Drink chaya'):(touch?'Get chaya':'E   Get chaya'));
  }
  setHidden(get('ride'),races.competing || !vehicle || !!world.overview || !!(player.deck&&vehicle.occupied));
  if(vehicle)update(get('ride'),(touch?'':'R   ')+(world.rides.active?(vehicle.boat?'Dock':'Park'):player.deck?'Pilot ship':vehicle.ship?'Board ship':'Ride '+vehicle.label));
  const onStage=area===19;
  setHidden(get('stage'),races.competing || world.overview || (!onStage && area!==7));
  update(get('stage'),(touch?'':'X   ')+(onStage?'Audience':'On stage'));
  const status=world.tick(last,true,changing);changing=false;
  sound=status.available;
  setHidden(get('audio'),!sound);
  if(sound)update(get('audio'),(touch?'':'F   ')+(status.sound?'Mute screen':'Screen sound')+(status.playing?'':' · Paused'));
  frame=requestAnimationFrame(tick);
}
function pause(){
  if(!active())return;
  exitFlight();
  app.dataset.mode='paused';
  cancelAnimationFrame(frame);
  stopDrive();
  player.resetInput();drag=null;thumb=null;
  resetThumb();
  hadLock=false;
  if(locked())document.exitPointerLock();
  world.tick(performance.now(),false,false);
}
function resume(){
  if(active() || !started || document.querySelector('dialog[open]'))return;
  unlock();
  app.dataset.mode='playing';
  document.activeElement?.blur();
  if(!touch && (drone||!world.overview) && canvas.requestPointerLock && !locked()){
    try{canvas.requestPointerLock()?.catch(()=>{})}catch{}
  }
  changing=true;last=performance.now();
  frame=requestAnimationFrame(tick);
}
function action(code){
  if(code==='KeyT'){chat.open();return}
  if(code==='KeyN'){lighting();return}
  if(code==='KeyH'){automatic();return}
  if(player.deck&&code==='KeyE'){
    const ship=player.deck.v,p=berth(ships.find(v=>v.id===ship.id));
    player.spawn(p.x,p.z,p.floor,p.yaw,p.pitch);changing=true;anchor=null;
    notify('Back at the '+ship.label+' jetty.');return;
  }
  if(player.deck&&['KeyV','KeyG','Space'].includes(code))return;
  if(code==='KeyG'){races.open();return}
  if(races.competing && !['KeyV','Escape','KeyM'].includes(code))return;
  if(code==='KeyX' && (area===7 || area===19)){travel(area===19?7:19);return}
  if(code==='KeyM'){destinations();return}
  if(code==='KeyK'){quiz.open(station());return}
  if(code==='Escape'){pause();return}
  if(code==='KeyR' && !world.overview){ride();return}
  if(world.rides.active)return;
  if(player.swimming){
    if(code==='KeyC'){world.swim.start();changing=true;return}
    if(code==='KeyB'){world.swim.choose();return}
    if(code==='Space' || code==='KeyE')return;
  }
  if(world.overview){
    if(code==='KeyW' || code==='ArrowUp' || code==='Space')travel(6);
    return;
  }
  if(code==='KeyV')notify(world.toggleCamera()?'Third-person view':'First-person view',1800);
  if(code==='KeyF' && sound)world.screen.toggle();
  if(code==='Space')player.jump();
  if((code==='KeyQ' && player.chaya) || (code==='KeyE' && !player.chaya && atCounter(player)))teaAction();
  else if(code==='KeyE' && !player.sit())notify('Move closer to a bench or chair to sit.',2600);
  changing=true;
}
let hadLock=false;
document.addEventListener('pointerlockchange',()=>{
  const released=hadLock&&!locked();
  hadLock=locked();
  if(released&&drone){exitFlight();return}
  if(released && active() && !world.overview && !chat.visible)pause();
  if(locked() && !active())document.exitPointerLock();
});
window.addEventListener('keydown',e=>{
  if(!active() || chat.visible || e.ctrlKey || e.metaKey || e.altKey)return;
  if(drone){
    if(flightKeys.has(e.code)){e.preventDefault();drone.keys.add(e.code)}
    else if(e.code==='KeyR')homeFlight();
    else if(e.code==='KeyM')destinations();
    else if(e.code==='KeyX'||e.code==='Escape')exitFlight();
    return;
  }
  if(keys.has(e.code) || ['Space','Escape','KeyM','KeyE','KeyF','KeyV','KeyN','KeyH','KeyX','KeyR','KeyT','KeyC','KeyB','KeyG','KeyQ','KeyK'].includes(e.code)){
    e.preventDefault();
    if(e.repeat)return;
    advance();
    if(keys.has(e.code) && !world.overview)player.keys.add(e.code);
    else action(e.code);
  }
});
window.addEventListener('keyup',e=>{
  drone?.keys.delete(e.code);
  if(active() && player.keys.has(e.code)){
    advance();player.keys.delete(e.code);
  }
});
document.addEventListener('mousemove',e=>{
  if(active() && !chat.visible && locked()){
    look(e.movementX*prefs.look/100,e.movementY*prefs.look/100);changing=true;
  }
});
canvas.onpointerdown=e=>{
  if(!active() || chat.visible || locked() || e.button!==0 || drag || (!drone&&world.overview===16))return;
  if((drone||!world.rides.active) && e.pointerType==='touch' && e.clientX<innerWidth*.42 && e.clientY>innerHeight*.38&&(drone||!world.overview)){
    if(thumb===null)beginThumb(e,true);
    return;
  }
  drag={id:e.pointerId,x:e.clientX,y:e.clientY};
  canvas.setPointerCapture(e.pointerId);
};
canvas.onpointermove=e=>{
  if(!active() || locked() || e.pointerId!==drag?.id)return;
  const speed=(e.pointerType==='touch'?2.15:1.45)*prefs.look/100;
  look((e.clientX-drag.x)*speed,(e.clientY-drag.y)*speed*(e.pointerType==='touch'?.68:1));
  drag.x=e.clientX;drag.y=e.clientY;changing=true;
};
canvas.onlostpointercapture=e=>{if(e.pointerId===drag?.id)drag=null};
const stick=get('stick');
let originX=0,originY=0,radius=40;
function resetThumb(){
  thumb=null;
  if(player)player.stick.x=player.stick.z=0;
  stick.style.transform='';stick.firstElementChild.style.transform='';
}
function beginThumb(e,floating){
  if(thumb!==null||!active()||chat.visible||(!drone&&world.rides.active))return;
  e.preventDefault();
  const r=stick.getBoundingClientRect();
  originX=r.left+r.width/2;originY=r.top+r.height/2;radius=r.width*.315;
  if(floating){
    const x=Math.max(46,Math.min(innerWidth*.4,e.clientX));
    const y=Math.min(innerHeight-46,Math.max(65,e.clientY));
    stick.style.transform='translate('+(x-originX)+'px,'+(y-originY)+'px)';
    originX=e.clientX;originY=e.clientY;
  }
  thumb=e.pointerId;stick.setPointerCapture(thumb);
  stick.onpointermove(e);
}
stick.onpointerdown=e=>beginThumb(e,false);
stick.onpointermove=e=>{
  if(thumb!==e.pointerId||!active())return;
  const dx=e.clientX-originX,dz=e.clientY-originY;
  const dist=Math.hypot(dx,dz),len=Math.max(radius,dist);
  const strength=Math.max(0,Math.min(1,(dist/radius-.12)/.88));
  player.stick.x=dist?dx/dist*strength:0;
  player.stick.z=dist?dz/dist*strength:0;
  if(!drone&&world.rides.active && Math.abs(player.stick.z)<.24)player.stick.z=0;
  stick.firstElementChild.style.transform='translate('+dx/len*radius+'px,'+dz/len*radius+'px)';
};
stick.onpointerup=stick.onpointercancel=stick.onlostpointercapture=e=>{
  if(e.pointerId===thumb)resetThumb();
};
window.addEventListener('blur',()=>{resetThumb();releasePedals();boostPointer=null;drag=null;player?.keys.clear()});
window.addEventListener('resize',()=>{if(thumb!==null)resetThumb();releasePedals();boostPointer=null});
for(const [id,code] of [['sit','KeyE'],['jump','Space'],['view','KeyV'],['audio','KeyF'],['seat-hint','KeyE']])
  get(id).onclick=()=>action(code);
get('run').onclick=()=>{if(!player.seated){player.run=!player.run;changing=true}};
get('land').onclick=()=>travel(6);
get('stage').onclick=()=>action('KeyX');
get('map').onclick=get('mission').onclick=get('paused-map').onclick=get('minimap-open').onclick=destinations;
get('start').onclick=resume;
get('pause').onclick=pause;
window.addEventListener('blur',pause);
document.addEventListener('visibilitychange',()=>{if(document.hidden)pause()});
get('help').onclick=()=>get('instructions').showModal();
get('retry').onclick=()=>location.reload();
get('fullscreen').hidden=!document.fullscreenEnabled;
get('fullscreen').onclick=async()=>{
  try{
    if(document.fullscreenElement)await document.exitFullscreen();
    else await document.documentElement.requestFullscreen();
  }catch{get('fullscreen').hidden=true}
};
document.addEventListener('fullscreenchange',()=>{
  const full=!!document.fullscreenElement;
  get('fullscreen').title=full?'Exit full screen':'Full screen';
  get('fullscreen').setAttribute('aria-label',get('fullscreen').title);
  get('expand-icon').setAttribute('d',full?'M8 3v6H3M21 9h-5V3M16 21v-6h5M3 15h5v6':'M3 9V4h5M16 4h5v5M21 15v5h-5M8 20H3v-5');
});
let lastProgress=-1;
function progress(value,message){
  if(lastProgress===value)return;
  lastProgress=value;
  if(get('enter').disabled)get('enter').textContent='Loading campus '+value+'%';
  document.documentElement.style.setProperty('--load-width',value+'%');
  get('meter').value=value;
  update(get('status'),message+' · '+value+'%');
}
export function currentView(){
  if(!player)return null;
  const {x,z,yaw,pitch,eye,speed,air,seated,floor}=player;
  return {x,z,yaw,pitch,y:eye,speed,air,floor,seated:seated?.label,area,third:world.third,screen:sound,found:received.size,
    riding:world.rides.active?.type,vehicle:world.rides.active?.id,night:world.night,
    boosting:!!world.rides.active?.boosting,kmh:Math.round(Math.abs(world.rides.active?.speed||0)*3.6),
    swimming:player.swimming,challenge:world.swim.status,online:world.network.count,race:races.status,climate:world.climate};
}
if(location.protocol!=='file:'){
  app.dataset.mode='ready';
  get('welcome').hidden=false;
  get('enter').disabled=true;
  progress(1,'Preparing campus');
  const image=new Image();
  image.src='assets/overview.webp';
  const overview=image.decode().then(()=>image,()=>null);
  createWorld(canvas,progress,notify).then(async result=>{
    world=result;player=world.player;
    if(prefs.light)world.setLighting(prefs.light);
    races=raceClub(world,{pause,resume,style:()=>style,refresh(){changing=true},
      park:()=>!boarding && (!world.rides.active || leaveRide()),
      arrival(){anchor=null;arrive(locate(player.x,player.floor,player.z),true)}});
    paintMap=createMinimap(get('minimap'),(await overview)||world.topView());
    if(outfits.open)showOutfit(style);
    get('enter').disabled=false;
    get('enter').textContent='Enter campus →';
    progress(100,'Ready');
    app.dataset.mode='ready';
    displayClock();get('time').hidden=false;
    setInterval(syncClock,5000);
    get('load').hidden=true;get('welcome').hidden=false;
  }).catch(error=>{
    outfits.close();get('welcome').hidden=true;get('load').hidden=false;
    console.error('Campus startup failed',error);
    app.dataset.mode='error';get('meter').hidden=true;get('retry').hidden=false;
    get('status').textContent=/webgl/i.test(error.message)?
      '3D graphics are unavailable. Enable graphics acceleration in Chrome or Edge, then reopen your browser.':
      'Campus could not load. Use a recent browser and launch Start Campus.cmd from the extracted folder.';
  });
}

function setHidden(element,value){if(element.hidden!==!!value)element.hidden=!!value}
