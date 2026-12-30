import * as T from 'three';
import {createPerson,posePerson,poseTea} from './people.js';

const mix=(v,t,a)=>v+(t-v)*a;
const shortest=angle=>Math.atan2(Math.sin(angle),Math.cos(angle));
function discard(body){
  body.removeFromParent();
  // Clothes share their material with the local avatar.
  body.traverse(o=>o.geometry?.dispose());
}
import {voiceRoom} from './voice.js';
import {endpoint} from './modes.js';
export function multiplayer(scene,rides,player,labels,notify,markDirty){
  const token=Array.from(crypto.getRandomValues(new Uint8Array(16)),b=>b.toString(16).padStart(2,'0')).join('');
  const guests=new Map(),online=document.getElementById('online'),roster=document.getElementById('roster');
  let name='',outfit='',ownTag,lastGround,id='',lastTick=0,active=false,overhead=false;
  let timer,busy=false,parked=null,claiming=null,joined=false,vehicles=[],lastRoster='',lastSeen=0;
  let unavailable=false;
  let serverClock=null;
  let raceAction=null,raceUpdate=()=>{};
  let quizAction=null,quizKey='';
  const offlineQuiz={error:'Connect to the local or shared campus server to play the quiz.'};
  function quiz(body){
    if(!active || unavailable)return Promise.resolve(offlineQuiz);
    if(quizAction)return Promise.resolve({error:'Please wait for your previous answer.'});
    return new Promise(done=>{quizAction={body,done};poll()});
  }
  function info(text,connected=false){
    if(online.textContent!==text)online.textContent=text;
    online.classList.toggle('connected',connected);
  }
  const voice=voiceRoom(notify);
  function makeState(){
    const v=claiming?.v || rides.active;
    if(v)return {x:v.x,z:v.z,y:.04,yaw:v.yaw,speed:v.speed,pose:'ride',vehicle:v.id};
    if(overhead && lastGround)return {...lastGround,speed:0,pose:'stand',vehicle:null};
    const {x,z,floor,yaw,speed,seated,air,swimming}=player;
    lastGround={x,z,y:seated?seated.y-1.19:floor+air,yaw:seated?.yaw??yaw,speed,chaya:!!player.chaya,sipping:!!player.sipping,
      pose:swimming?'swim':seated?'sit':air?'jump':speed?'walk':'stand',vehicle:null};
    return lastGround;
  }
  function clearGuest(guest){
    rides.removeGuest(guest.state.id);
    labels.remove(guest.tag);discard(guest.body);guests.delete(guest.state.id);
  }
  let fleetAt=0;
  function receive(data){
    if(data.fleetAt && fleetAt && data.fleetAt>fleetAt)notify('Campus vehicles returned to their parking spots.',3500);
    fleetAt=data.fleetAt||fleetAt;
    if(data.prize)window.dispatchEvent(new CustomEvent('campus-prize',{detail:data.prize}));
    const previous=id;id=data.id;lastSeen=performance.now();
    let redraw=!joined;
    const others=data.players.filter(p=>p.id!==id);
    const adjusted=rides.traffic(others,data.correction);
    if(adjusted){
      Object.assign(player,{x:adjusted.x,z:adjusted.z,yaw:adjusted.yaw,speed:0});
      redraw=true;
    }
    // Avoid spawning a group of people at exactly the same point.
    if(!joined && !overhead && !rides.active && Math.hypot(player.x,player.z-8.3)<.8){
      for(const [x,z] of [[0,8.3],[-1.2,6.5],[1.2,6.5],[0,5],[-1.8,4],[1.8,4],[0,3.15]]){
        if(others.every(p=>Math.hypot(p.x-x,p.z-z)>1)){
          player.x=x;player.z=z;break;
        }
      }
    }
    joined=true;
    info(data.players.length+' online',true);
    const members=data.players.map(p=>p.name+(p.id===id?' (you)':''));
    const list=JSON.stringify(members);
    if(list!==lastRoster){
      roster.replaceChildren(...members.map(value=>{
        const label=document.createElement('bdi');label.textContent=value;return label;
      }));lastRoster=list;
    }
    for(const g of guests.values())if(!others.some(p=>p.id===g.state.id)){clearGuest(g);redraw=true}
    for(const p of others){
      let g=guests.get(p.id);
      if(g && (p.outfit!==g.state.outfit || p.name!==g.state.name)){clearGuest(g);g=null}
      if(!g){
        redraw=true;
        const body=createPerson(p.outfit);
        scene.add(body);body.visible=false;
        g={body,tag:labels.add(p.name),state:p,x:p.x,y:p.y,z:p.z,yaw:p.yaw};
        guests.set(p.id,g);
      }
      if(Math.hypot(p.x-g.x,p.z-g.z)>5 || p.vehicle!==g.state.vehicle || p.pose==='sit'){
        Object.assign(g,{x:p.x,y:p.y,z:p.z,yaw:p.yaw});
      }
      if(p.pose!==g.state.pose || p.vehicle!==g.state.vehicle || p.speed!==g.state.speed ||
          p.chaya!==g.state.chaya || p.sipping!==g.state.sipping ||
          p.x!==g.state.x || p.z!==g.state.z || p.y!==g.state.y || p.yaw!==g.state.yaw){
        redraw=true;g.state=p;
      }
    }
    vehicles=data.vehicles;
    const v=rides.active;
    if(v && !v.race && !parked){
      const authoritative=vehicles.find(o=>o.id===v.id);
      if(authoritative?.owner!==id || (previous && previous!==id)){
        const pos=rides.exit()||{x:0,z:8.3,yaw:0};
        player.spawn(pos.x,pos.z,.04,pos.yaw,-.12);
        document.getElementById('app').classList.remove('riding');
        redraw=true;
        notify('Your ride ended while reconnecting. Choose a free vehicle in Places.');
      }
    }
    if(redraw)markDirty();
  }
  async function poll(){
    if(!active||busy)return;
    clearTimeout(timer);busy=true;
    const pending=claiming,drop=parked,command=raceAction,sent=performance.now();
    const attempt=quizAction,signal=voice.state();
    try{
      const response=await fetch(endpoint('players'),{method:'POST',cache:'no-store',signal:AbortSignal.timeout(attempt?14000:5000),
        headers:{'Content-Type':'application/json'},body:JSON.stringify({token,name,outfit,voice:signal,...makeState(),parked:drop,raceAction:command?.body,
          quizKey,quizAction:attempt?.body})});
      if(!response.ok){
        if([404,405].includes(response.status))unavailable=true;
        throw new Error(response.status===503?'Campus full':'Reconnecting');
      }
      const data=await response.json();
      if(!active)return;
      if(drop===parked)parked=null;
      receive(data);voice.receive(data,signal);
      const latency=Math.min(200,(performance.now()-sent)/2);
      if(Number.isFinite(data.now))serverClock=data.now+latency-performance.now();
      raceUpdate(data,latency);
      command?.done(data.raceError||'');
      attempt?.done(data.quiz||offlineQuiz);
      if(pending){
        const seat=vehicles.find(v=>v.id===pending.v.id);
        pending.done(seat?.owner===id?seat:null);
      }
    }catch(error){
      if(error instanceof TypeError && !/fetch/i.test(error.message))console.error(error);
      info(unavailable?'Solo':error.message==='Campus full'?'Campus full':'Reconnecting');
      if(unavailable || performance.now()-lastSeen>8000){
        for(const g of guests.values())clearGuest(g);
        roster.replaceChildren();lastRoster='';markDirty();
        raceUpdate(null,0);
      }
      pending?.done(null);
      attempt?.done(offlineQuiz);
      command?.done('Race server unavailable. Check the connection and try again.');
    }finally{
      if(claiming===pending)claiming=null;
      if(raceAction===command)raceAction=null;
      if(quizAction===attempt)quizAction=null;
      busy=false;
      if(active&&!unavailable){
        const delay=(quizAction || raceAction || claiming || (parked!==drop && parked))?0:document.hidden?1600:
          !online.classList.contains('connected')?1300:rides.active?.race||player.swimming?105:155;
        timer=setTimeout(poll,delay);
      }
    }
  }
  function join(nick,style){
    outfit=style;
    if(name)return;
    voice.start();name=nick;ownTag=labels.add(name);active=true;
    const storageKey='campus.quiz.'+name.normalize().toLowerCase();
    quizKey=Array.from(crypto.getRandomValues(new Uint8Array(16)),b=>b.toString(16).padStart(2,'0')).join('');
    try{
      const saved=localStorage.getItem(storageKey);
      if(/^[a-f0-9]{32}$/.test(saved))quizKey=saved;
      else localStorage.setItem(storageKey,quizKey);
    }catch{/* Storage disabled. Keep this profile for the current visit. */}
    info('Joining…');poll();
  }
  function claim(v){
    if(unavailable)return Promise.resolve({x:v.x,z:v.z,yaw:v.yaw,speed:0});
    if(claiming || v.occupied)return Promise.resolve(null);
    return new Promise(done=>{claiming={v,done};poll()});
  }
  function park(v){
    parked={id:v.id,x:v.x,z:v.z,yaw:v.yaw};if(!unavailable)poll();
  }
  function race(body){
    if(unavailable || !active)return Promise.resolve('Races need the shared campus server.');
    if(raceAction)return Promise.resolve('Please wait for your last request.');
    return new Promise(done=>{raceAction={body,done};poll()});
  }
  function update(time){
    const dt=Math.min(.3,Math.max(.001,(time-lastTick)/1000));lastTick=time;
    let changed=!!(!parked && vehicles.length && rides.sync(vehicles,id,dt));
    const a=1-Math.exp(-dt*13);
    for(const g of guests.values()){
      const p=g.state,racing=p.vehicle?.startsWith('race-');
      if(g.racing && !racing)rides.removeGuest(p.id);
      g.racing=racing;
      const v=!racing && p.vehicle && rides.vehicles.find(o=>o.id===p.vehicle);
      if(v){
        g.body.visible=false;g.tag.visible=true;
        g.tag.position.set(v.x,v.heavy?v.height+.52:2.12,v.z);continue;
      }
      const diff=Math.hypot(g.x-p.x,g.y-p.y,g.z-p.z)+Math.abs(shortest(p.yaw-g.yaw));
      const blend=diff<.002?1:a;
      g.x=mix(g.x,p.x,blend);g.z=mix(g.z,p.z,blend);g.y=mix(g.y,p.y,blend);
      g.yaw+=shortest(p.yaw-g.yaw)*blend;
      if(racing){
        g.body.visible=false;g.tag.visible=!overhead;
        rides.raceGuest({...p,x:g.x,z:g.z,yaw:g.yaw});
        g.tag.position.set(g.x,2.12,g.z);
        if(diff>.001 || p.speed)changed=true;
        continue;
      }
      const d=Math.hypot(player.x-g.x,player.z-g.z);
      g.tag.visible=g.body.visible=!overhead && d>.46 && d<76;
      if(!g.body.visible)continue;
      g.body.position.set(g.x,g.y,g.z);g.body.rotation.y=g.yaw+Math.PI;
      const swimming=p.pose==='swim',sitting=p.pose==='sit';
      g.tag.position.set(g.x,g.y+(sitting?1.45:1.9),g.z);
      if(diff>.001 || swimming || p.speed)changed=true;
      const idleFrame=d<26 && time-(g.idleAt??0)>(d<10?40:85);
      if(idleFrame){g.idleAt=time;changed=true}
      if(g.rendered!==p || swimming || p.speed || p.sipping || idleFrame){
        posePerson(g.body,{sitting,swimming,jumping:p.pose==='jump',speed:p.speed,time:time/1000});
        if(poseTea(g.body,p.chaya,p.sipping,time))changed=true;
        g.rendered=p;
      }
    }
    return changed;
  }
  function own(actor){
    if(!ownTag)return;
    const v=rides.active;
    ownTag.visible=!!(actor?.visible || v);
    if(v)ownTag.position.set(v.x,v.heavy?v.height+.52:2.13,v.z);
    else if(actor?.visible)ownTag.position.copy(actor.position).y+=player.seated?1.45:1.9;
  }
  window.addEventListener('pagehide',()=>{
    if(!active)return;
    active=false;clearTimeout(timer);
    const v=rides.active;
    navigator.sendBeacon(endpoint('players'),new Blob([JSON.stringify({token,leave:true,
      parked:v && !v.race?{id:v.id,x:v.x,z:v.z,yaw:v.yaw}:parked})],{type:'application/json'}));
  });
  window.addEventListener('pageshow',()=>{if(name&&!active){active=true;poll()}});
  return {wear:choice=>{outfit=choice},join,update,own,claim,park,race,quiz,diners:()=>Array.from(guests.values(),g=>g.state),positions:()=>Array.from(guests.values(),g=>({x:g.x,z:g.z})),now:()=>serverClock===null?Date.now():serverClock+performance.now(),
    onRace(callback){raceUpdate=callback},setOverview(value){
    if(value && !overhead && name)makeState();
    overhead=!!value;
  },get count(){return guests.size+(active?1:0)}};
}
