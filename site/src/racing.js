import {raceCourses,startingPose} from './race-courses.js';
import {raceColors} from './roads.js';

const get=id=>document.getElementById(id);
const put=(id,value)=>{const el=get(id);if(el.textContent!==value)el.textContent=value};
const icons={
  car:'M3 17V12L6 6H18L21 12V17H3M3 12H21M6 17V19M18 17V19M6 14.6H8M16 14.6H18',
  bike:'M5 12a4 4 0 1 0 .01 0M19 12a4 4 0 1 0 .01 0M5 16l4-7h7l-4 7H5M19 16l-4-11h-3M6 9h3l3 7',
  swim:'M2 16q2-2 5 0t5 0t5 0t5 0M2 20q2-2 5 0t5 0t5 0t5 0M4 13l7-5-4-3 5-3M11 8l4 5M18 7a2.3 2.3 0 1 0 .01 0'
};
function time(ms){
  const total=Math.max(0,Math.floor(ms/10));
  return Math.floor(total/6000)+':'+String(Math.floor(total/100)%60).padStart(2,'0')+'.'+String(total%100).padStart(2,'0');
}
function order(a,b){
  return Number(a.dnf)-Number(b.dnf) || (a.time??Infinity)-(b.time??Infinity) ||
    b.passed-a.passed || a.slot-b.slot;
}
function part(tag,text){
  const el=document.createElement(tag);el.textContent=text;return el;
}
function swatch(slot){return '#'+raceColors[slot].toString(16).padStart(6,'0')}
export function raceClub(world,{pause,resume,park,arrival,refresh,style}){
  const {network,rides,track,player,swim}=world;
  const panel=get('events'),app=get('app'),hud=get('race-hud');
  let event=null,me=null,myId='',winners=[],joinedId='',offset=0,busy=false,ready=false;
  let lastList='',lastWinners='',lastWinnerId='',bannerTimer,home=null;
  const current=()=>performance.now()+offset;
  function notice(message){
    put('race-banner',message);get('race-banner').hidden=false;
    clearTimeout(bannerTimer);bannerTimer=setTimeout(()=>get('race-banner').hidden=true,7300);
  }
  function error(message){
    put('event-error',message);get('event-error').hidden=!message;
  }
  const cards=[];
  for(const [kind,course] of Object.entries(raceCourses)){
    const card=part('button','');card.dataset.kind=kind;
    const svg=document.createElementNS('http://www.w3.org/2000/svg','svg');
    svg.setAttribute('viewBox','0 0 24 24');svg.setAttribute('aria-hidden','true');
    const path=document.createElementNS(svg.namespaceURI,'path');path.setAttribute('d',icons[kind]);svg.append(path);
    card.append(svg,part('strong',course.title),part('span',course.subtitle+' · '+(kind==='swim'?'7 rings':'410 m')),
      part('small','2–'+course.capacity+' players'),part('b','Host race  →'));
    card.onclick=()=>command('join',kind);
    cards.push(card);get('event-list').append(card);
  }
  function render(){
    const finished=event?.phase==='results',waiting=event?.phase==='waiting';
    const entry=!event || finished,host=event?.host===myId;
    const course=raceCourses[event?.kind];
    put('event-title',finished?course.title+' results':entry?'Campus races':course.title);
    get('event-list').hidden=!entry;
    for(const card of cards)card.disabled=!ready || busy;
    get('event-room').hidden=!event;
    const note=!ready?'Connect to the shared campus server to race with friends.':
      finished?'Choose another event to race again, or return to campus.':
      entry?'Choose a race, then ask a friend to open Races and join. Race vehicles are provided.':
      waiting?(!me?'A race is open. Join to go straight to the starting line.':
        host?'Start when everyone is here. At least two players are needed.':'Waiting for the host to start the countdown.'):
        event.phase==='countdown'?'Get ready. The race starts together on GO.':'Follow the checkpoints in order. The clock keeps running while this menu is open.';
    put('event-note',note);
    if(event){
      put('event-phase',finished?'Final standings':waiting?'Starting grid':event.phase==='countdown'?'On the line':'Live standings');
      put('event-capacity',event.racers.length+' / '+course.capacity);
      const signature=JSON.stringify([event.phase,event.host,event.racers,myId]);
      if(signature!==lastList){
        lastList=signature;
        const rows=[...event.racers].sort(order).map((r,i)=>{
          const row=part('div','');row.className='event-row';
          row.classList.toggle('gold',i===0 && r.time!=null);
          const rank=part('span',r.dnf?'—':r.time!==null?'#'+(i+1):waiting?'•':String(i+1));
          rank.style.color=swatch(r.slot);
          const title=part('bdi',r.name+(r.id===myId?' (you)':''));
          row.append(rank,title,part('small',r.dnf?'Did not finish':r.time!==null?
            (i===0?'Winner · ':'')+time(r.time):waiting?(r.id===event.host?'Host':'Ready'):
            r.passed+' / '+course.points.length));
          return row;
        });
        get('event-players').replaceChildren(...rows);
      }
      const full=event.racers.length>=course.capacity;
      get('event-join').hidden=!!me||!waiting;
      get('event-join').disabled=full||busy;put('event-join',full?'Race full':'Join race');
      get('event-start').hidden=!me||!host||!waiting;
      get('event-start').disabled=busy||event.racers.length<2;
      get('event-leave').hidden=!me;get('event-leave').disabled=busy;
      put('event-leave',finished?'Back to campus':'Leave race');
      get('event-return').hidden=!me||finished;
      put('event-return',waiting?'View start':'Back to race');
    }
    const list=JSON.stringify(winners);
    if(list!==lastWinners){
      lastWinners=list;get('event-history').hidden=!winners.length;
      get('event-winners').replaceChildren(...winners.map(w=>{
        const el=part('div','');el.className='event-row';
        el.append(part('span',raceCourses[w.kind].title),part('bdi',w.name),part('time',time(w.time)));
        return el;
      }));
    }
  }
  function open(){
    if(panel.open || document.querySelector('dialog[open]'))return;
    pause();error('');render();panel.showModal();panel.scrollTop=0;
  }
  function close(){
    if(panel.open)panel.close();
    resume();refresh();
  }
  panel.addEventListener('close',()=>{resume();refresh()});
  async function command(action,kind=event?.kind){
    if(busy)return;
    if(action==='join' && !me && !park()){error('Park the current vehicle first.');return}
    busy=true;error('');render();
    const failure=await network.race({action,kind,id:event?.id});
    busy=false;
    if(failure)error(failure);
    if(!failure && action==='leave')close();
    render();
  }
  get('event-join').onclick=()=>command('join');
  get('event-start').onclick=()=>command('start');
  get('event-leave').onclick=()=>command('leave');
  get('event-return').onclick=close;
  for(const id of ['race-open','paused-races','race-more'])get(id).onclick=open;

  function place(p){
    rides.stopRace();
    const vehicle=event.kind!=='swim';
    if(vehicle)rides.startRace(event.kind,me.slot,style(),p);
    player.spawn(p.x,p.z,p.y,p.yaw,0);
    app.classList.toggle('riding',vehicle);
    app.classList.toggle('swimming',!vehicle);
    if(!vehicle)get('run').textContent='Fast';
    refresh();
  }
  function startSession(){
    if(!home){
      home=world.overview?null:{x:player.x,z:player.z,floor:player.floor,yaw:player.yaw,pitch:player.pitch};
      if(player.seated)home={...player.back,pitch:0};
      // Change to an eye camera even when entering from the site plan.
      if(world.overview)world.visit(6);
    }
    joinedId=event.id;
    app.classList.remove('air');app.classList.add('competing');
    get('view').hidden=false;get('land').hidden=true;
    get('toast').hidden=true;
    swim.reset();place(startingPose(event.kind,me.slot));
  }
  function leaveSession(){
    rides.stopRace();track.update(null);swim.reset();
    app.classList.remove('competing','riding','swimming');hud.hidden=true;
    get('race-count').hidden=true;
    joinedId='';
    if(home)player.spawn(home.x,home.z,home.floor,home.yaw,home.pitch);
    else world.visit(6);
    home=null;arrival();refresh();
  }
  function update(data,delay){
    const old=event,wasReady=ready;
    ready=!!data?.now;
    myId=data?.id||'';event=data?.race||null;
    me=event?.racers.find(p=>p.id===myId && !p.left)||null;
    if(ready){
      offset=data.now+delay-performance.now();
      const previous=new Set(winners.map(w=>w.id));
      winners=data.winners||[];
      for(const w of winners){
        if(wasReady && !previous.has(w.id) && lastWinnerId!==w.id){
          lastWinnerId=w.id;
          notice(raceCourses[w.kind].title+' winner  ·  '+w.name+'  ·  '+time(w.time));
        }
      }
    }
    get('race-open').classList.toggle('invited',!!event && event.phase==='waiting' && !me);
    if(!me && joinedId)leaveSession();
    if(!me && event?.phase==='waiting' && old?.id!==event.id && wasReady){
      notice(raceCourses[event.kind].title+' open  ·  Join in Races');
    }
    if(me){
      const changedPhase=old?.phase!==event.phase || old.id!==event.id;
      if(joinedId!==event.id)startSession();
      if(data.raceCorrection || (old?.phase==='countdown' && event.phase==='waiting')){
        const pose=data.players.find(p=>p.id===myId);
        if(pose){
          // Keep held keys and the joystick engaged when a slow device
          // receives a position correction between two animation frames.
          rides.correctRace(pose);
          Object.assign(player,{x:pose.x,z:pose.z,floor:pose.y,speed:pose.speed});
          if(pose.vehicle)player.yaw=pose.yaw;
          refresh();
        }
      }
      if(changedPhase && event.phase==='countdown'){
        player.resetInput();get('race-banner').hidden=true;
        if(panel.open)close();
      }
      if(changedPhase && event.phase==='waiting' && !panel.open)open();
      if(changedPhase || old?.racers.find(p=>p.id===myId)?.passed!==me.passed)refresh();
      if(me.time!=null || me.dnf){
        player.resetInput();
        if(rides.active)Object.assign(rides.active,{speed:0,boosting:false});
      }
    }
    if(panel.open)render();
    paint();
  }
  network.onRace(update);
  function paint(){
    if(!me)return;
    hud.hidden=false;
    const course=raceCourses[event.kind],point=course.points[me.passed];
    const elapsed=event.startAt?current()-event.startAt:0;
    const waiting=event.phase==='waiting',finished=me.time!=null||me.dnf;
    const counting=event.phase==='countdown' || (event.phase==='running' && elapsed<850);
    get('race-count').hidden=!counting;
    if(counting)put('race-count',elapsed<=0?String(Math.max(1,Math.ceil(-elapsed/1000))):'GO');
    track.update(finished?null:event.kind,me.passed,player);
    const all=[...event.racers].sort(order);
    const rank=all.findIndex(r=>r.id===myId)+1;
    put('race-rank',waiting?course.title:me.dnf?'DNF':me.time!==null?'#'+rank:all.length+' racers');
    put('race-progress',waiting?'Waiting':me.passed+' / '+course.points.length);
    put('race-elapsed',waiting?event.racers.length+' ready':time(me.time??Math.min(elapsed,course.limit*1000)));
    get('race-meter').style.width=100*me.passed/course.points.length+'%';
    get('race-arrow').hidden=finished || waiting;
    put('race-more',waiting?'Lobby':finished?'Results':'Standings');
    if(finished){
      const first=all.find(r=>r.time!==null);
      put('race-next',first?'Winner  '+first.name+'  ·  '+time(first.time):'Time up');
    }else if(waiting){
      put('race-next',event.host===myId?'Start in lobby':'Waiting for host');
    }else if(point){
      const dx=point.x-player.x,dz=point.z-player.z;
      const angle=player.yaw-Math.atan2(-dx,-dz);
      get('race-arrow').style.transform='rotate('+angle+'rad)';
      const next=me.passed===course.points.length-1?'Finish':event.kind==='swim'?'Ring':'Gate';
      put('race-next',next+'  ·  '+Math.ceil(Math.hypot(dx,dz))+' m');
    }
  }
  return {open,paint,get competing(){return !!me},get locked(){
    return !!me && (event.phase!=='running'||me.dnf||me.time!==null);
  },get status(){
    return event && {kind:event.kind,phase:event.phase,passed:me?.passed,time:me?.time,joined:!!me,
      winner:winners.find(w=>w.id===event.id)?.name};
  }};
}
