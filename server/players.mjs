import { randomUUID } from 'node:crypto';
import { createQuiz } from './quiz.mjs';

import {boats,seaFit,seaBounds} from '../site/src/coast-plan.js';
const allowed=(id,x,z)=>boats.some(v=>v.id===id)?seaFit(x,z,0,0):canDrive(x,z);
import { allRides as fleet } from '../site/src/roads.js';
import { canDrive } from '../site/src/drive-zone.js';
import { visitors } from '../site/src/visitors.js';
import { validDrive, extents } from '../site/src/drive-rules.js';
import { createRaces, raceVehicle } from './races.mjs';

const rooms = new Map();
let manualReset=0;
export function resetVehicles(at=Date.now()){manualReset=Math.max(manualReset,at);return manualReset}
export const fleetVersion=()=>manualReset;
const lifetime = 8000, maxBytes = 16384;
const outfits = new Set(['student', 'visitor', 'shaikh', 'usthad','ruby','jade']);
const poses = new Set(['stand', 'walk', 'jump', 'sit', 'swim', 'ride']);
const vehicleIds = new Set(fleet.map(v => v.id));
const inside = (v, low, high) => Number.isFinite(v) && v >= low && v <= high;
const heading = yaw => Math.atan2(Math.sin(yaw), Math.cos(yaw));

function reply(data, status = 200) {
  return Response.json(data, { status, headers: {
    'Cache-Control': 'private, no-store',
    'Cross-Origin-Resource-Policy': 'same-origin',
  } });
}
const fail = (status, error) => reply({ error }, status);

async function readUpdate(request) {
  const type = request.headers.get('content-type')?.split(';')[0].trim().toLowerCase();
  if (type !== 'application/json') return fail(415, 'Send JSON player data.');
  if (Number(request.headers.get('content-length')) > maxBytes) return fail(413, 'Update too large.');
  if (!request.body) return fail(400, 'Missing player update.');
  const chunks = [];
  let size = 0, data;
  try {
    for await (const chunk of request.body) {
      size += chunk.byteLength;
      if (size > maxBytes) return fail(413, 'Update too large.');
      chunks.push(chunk);
    }
    data = JSON.parse(Buffer.concat(chunks, size).toString('utf8'));
  } catch {
    return fail(400, 'Invalid JSON update.');
  }
  if (typeof data?.token !== 'string' || !/^[a-f0-9]{32}$/.test(data.token)) {
    return fail(400, 'Invalid player token.');
  }
  const { token, raceAction, outfit, x, y, z, yaw, speed, pose, vehicle = null } = data;
  // Race replicas disappear when the event ends. They have no parking
  // position in the ordinary fleet.
  const parked = raceVehicle(data.parked?.id) ? null : data.parked;
  if (parked != null && (!vehicleIds.has(parked.id) || !Number.isFinite(parked.yaw)
      || !Number.isFinite(parked.x) || !Number.isFinite(parked.z) || !allowed(parked.id,parked.x, parked.z))) {
    return fail(400, 'Invalid parking location.');
  }
  if (data.leave === true) return { token, parked, leave: true };
  const name = typeof data.name === 'string'
    ? data.name.replace(/[\p{Cc}\u202a-\u202e\u2066-\u2069]/gu, ' ').trim() : '';
  if (!name || [...name].length > 28 || !outfits.has(outfit) || !poses.has(pose)) {
    return fail(400, 'Invalid name, outfit or pose.');
  }
  if (!inside(x, -seaBounds.half, seaBounds.half) || !inside(y, -8, 18) || !inside(z, -seaBounds.end, seaBounds.end)
      || !inside(speed, -40, 40) || !Number.isFinite(yaw)) {
    return fail(400, 'Invalid player position.');
  }
  if (!raceVehicle(vehicle) &&
      (vehicle === null ? pose === 'ride' : pose !== 'ride' || !vehicleIds.has(vehicle) || !allowed(vehicle,x, z))) {
    return fail(400, 'Invalid ride.');
  }
  const deck=data.deck;
  if(deck!=null)return fail(400,'Ship travel is no longer available.');
  const chaya = data.chaya === true && !vehicle && pose !== 'swim';
  return { token, parked, raceAction, wire:data.wire, voice:data.voice,quizAction:data.quizAction, quizKey:data.quizKey, state: { name, outfit, x, y, z, deck, yaw: heading(yaw), speed, pose, vehicle,
    chaya, sipping: chaya && data.sipping === true } };
}

// Both local listeners serve the same canonical site. Only public player IDs
// enter snapshots. Tokens, timers and rate limits belong to the session map.
export function localPlayers(site,room="",cloud=null) {
  if (!cloud && !room && rooms.has(site)) return rooms.get(site);
  const maxPlayers=room?32:100;
  const sessions = new Map();
  const grade = cloud?.grade || createQuiz(site,room);
  const races = createRaces();
  const fleetState = new Map(fleet.map(({ id, x, z, yaw }) =>
    [id, { id, x, z, yaw, speed: 0, owner: null, outfit: null }]));

  let fleetAt=0;
  function resetDue(){
    const version=fleetVersion();
    if(version<=fleetAt)return;
    fleetAt=version;
    for(const {id,x,z,yaw} of fleet){
      const v=fleetState.get(id);
      Object.assign(v,{x,z,yaw,speed:0});
      if(!v.owner)continue;
      for(const s of sessions.values())if(s.id===v.owner){
        Object.assign(s.player,{x,z,yaw,speed:0});
        s.returning=true;
      }
    }
  }
  function valid(vehicle,next){
    const people=visitors(Date.now());
    for(const s of sessions.values())if(s.player && s.id!==vehicle.owner && !s.competing)people.push(s.player);
    return validDrive(vehicle,next,fleetState.values(),people);
  }
  function park(player, parked) {
    const vehicle = fleetState.get(player?.vehicle);
    if (!vehicle || vehicle.owner !== player.id) return;
    if (parked?.id === vehicle.id && valid(vehicle,parked)) {
      vehicle.x = parked.x;
      vehicle.z = parked.z;
      vehicle.yaw = heading(parked.yaw);
    }
    // Do not let an abandoned bus close the entrance. Only return it to
    // its own bay when that bay is unoccupied. Never move a driven vehicle.
    const home=fleet.find(v=>v.id===vehicle.id);
    if(home?.boat)Object.assign(vehicle,{x:home.x,z:home.z,yaw:home.yaw});
    if(home){
      const {w,d}=extents(home,vehicle.yaw);
      if(Math.abs(vehicle.x)<w/2+3 && (Math.abs(vehicle.z-2.5)<d/2+3 || Math.abs(vehicle.z+25)<d/2+.75)){
        const bay={...home,speed:0};
        const people=visitors(Date.now());
        for(const s of sessions.values())if(s.player)people.push(s.player);
        const size=extents(home,home.yaw);
        if(!people.some(p=>Math.abs(home.x-p.x)<size.w/2+.38&&Math.abs(home.z-p.z)<size.d/2+.38)&&
           validDrive(bay,bay,fleetState.values(),people)){
          Object.assign(vehicle,{x:home.x,z:home.z,yaw:home.yaw});
        }
      }
    }
    vehicle.speed = 0;
    vehicle.owner = vehicle.outfit = null;
  }

  function remove(token, parked) {
    const session = sessions.get(token);
    if (!session) return;
    clearTimeout(session.timer);
    park(session.player, parked);
    races.remove(session.id);
    sessions.delete(token);
  }

  // No await between checking a seat, committing an owner and taking a
  // snapshot. Two simultaneous requests cannot both win the same ride.
  async function update({ token, state, leave, parked, raceAction, quizAction, quizKey, voice, evaluate=grade }) {
    resetDue();
    if(sessions.get(token)?.returning)parked=null;
    if (leave) {
      remove(token, parked);
      return reply({ left: true });
    }
    const now = Date.now();
    let session = sessions.get(token);
    if (!session) {
      if (sessions.size >= maxPlayers) return fail(503, 'Campus is full. Try again shortly.');
      session = { id: randomUUID(), at: now, credit: 8 };
      sessions.set(token, session);
    }
    // Never keep an empty session after rejecting a locked vehicle.
    if(!session.player && ['comet','aurora'].includes(state.vehicle)){
      sessions.delete(token);return fail(403,'Unlock this vehicle in the shop.');
    }
    // Allow short bursts after a pause, with a sustained limit of 15 Hz.
    session.credit = Math.min(8, session.credit + (now - session.at) * .015);
    session.at = now;
    if (session.credit < 1) return fail(429, 'Wait briefly before the next update.');
    session.credit--;
    const { id, player } = session;
    if(!session.quizKey && typeof quizKey==='string' && /^[a-f0-9]{32}$/.test(quizKey))session.quizKey=quizKey;
    const premium=['ruby','jade','comet','aurora'];
    if(premium.includes(state.outfit)&&!session.owned?.includes(state.outfit))state.outfit='visitor';
    if(premium.includes(state.vehicle)&&!session.owned?.includes(state.vehicle))return fail(403,'Unlock this vehicle in the shop.');
    const event = races.update(id, state, raceAction);
    // Pay only on a later poll, once the winning room snapshot has committed.
    const win=event.winners.find(w=>w.winnerId===id && w.id===event.race?.id);
    const payout=session.pendingWin;
    if(win && session.lastWin!==win.id){session.pendingWin=win.kind+":"+win.id;session.lastWin=win.id}
    const competing = races.has(id);
    if (competing || session.competing || raceVehicle(state.vehicle)) {
      // Preserve the last valid pedestrian position. Race controls cannot
      // simultaneously drive, park or claim a public vehicle.
      const home = player && !player.vehicle ? player : !state.vehicle ? state
        : { x: 0, y: .04, z: 8.3, yaw: 0 };
      state = { name: state.name, outfit: state.outfit, x: home.x, y: home.y, z: home.z,
        yaw: home.yaw, pose: 'stand', vehicle: null, speed: 0 };
      if (!competing) event.raceCorrection = true;
    }
    session.competing = competing;
    if (player?.vehicle && player.vehicle !== state.vehicle) park(player, parked);
    const vehicle = fleetState.get(state.vehicle);
    let correction;
    const returning=session.returning;session.returning=false;
    if (vehicle && vehicle.owner && vehicle.owner !== id) {
      // A rejected rider stays by the road. Their avatar must not appear
      // inside another driver's vehicle while they wait for the response.
      if (player) Object.assign(state, { x: player.x, y: player.y, z: player.z, yaw: player.yaw });
      Object.assign(state, { vehicle: null, speed: 0, pose: 'stand' });
    } else if (vehicle) {
      if (!vehicle.owner) {
        vehicle.owner = id;
        Object.assign(state, { x: vehicle.x, z: vehicle.z, yaw: vehicle.yaw, speed: 0 });
      } else if(returning){
        Object.assign(state,{x:vehicle.x,z:vehicle.z,yaw:vehicle.yaw,speed:0});
        correction=vehicle;
      } else if(valid(vehicle,state)){
        const { x, z, yaw, speed } = state;
        Object.assign(vehicle, { x, z, yaw, speed });
      } else {
        vehicle.speed=0;
        Object.assign(state,{x:vehicle.x,z:vehicle.z,yaw:vehicle.yaw,speed:0});
        correction=vehicle;
      }
      vehicle.outfit = state.outfit;
    }
    session.player = { id, ...state };
    session.voice=room.startsWith('room-') && voice?.on===true;
    if(!session.voice)session.inbox=[];
    const msg=voice?.send;
    if(session.voice && typeof msg?.sdp==='string' && msg.sdp.length<12500 && ['offer','answer'].includes(msg.type)){
      const peer=[...sessions.values()].find(s=>s.id===msg.to && s.voice && s!==session);
      if(peer){
        peer.inbox??=[];
        if(peer.inbox.length<16)peer.inbox.push({from:id,type:msg.type,sdp:msg.sdp});
      }
    }
    let quiz;
    if(payout && !quizAction && session.quizKey){
      const wallet=await evaluate({key:session.quizKey,state:session.player,victory:payout});
      if(!wallet.error){delete session.pendingWin;event.prize=wallet}
    }
    if(quizAction){
      if(!session.quizKey && typeof quizKey==='string' && /^[a-f0-9]{32}$/.test(quizKey))session.quizKey=quizKey;
      quiz=competing ? {error:'Finish the race before taking a quiz.'}
        : await evaluate({key:session.quizKey,action:quizAction,state:session.player});
    }
    if(quiz?.owned)session.owned=quiz.owned;
    if(cloud?.distributed)session.at=now;
    else if (session.timer) session.timer.refresh();
    else session.timer = setTimeout(() => remove(token), lifetime).unref();
    if(cloud?.batched)return {id,fleetAt,correction,quiz,...event};
    return reply({ id, fleetAt, voice:session.voice?{ids:[...sessions.values()].filter(s=>s.voice).map(s=>s.id),messages:session.inbox?.splice(0)||[]}:undefined, players: Array.from(sessions.values(), s => races.view(s.player)),
      vehicles: [...fleetState.values()], correction, quiz, ...event });
  }
  // Upgrade only unused original bays. Never move a driver or a custom parked vehicle.
  function restored(v,version){
    const home=fleetState.get(v.id);
    if(home&&!v.owner&&v.yaw===home.yaw&&((version===3&&v.x===home.x-161&&v.z===home.z-67)||(version===4&&Math.abs(v.x-home.x+210)<.001&&v.z===home.z)))
      return {...v,x:home.x,z:home.z};
    return v;
  }
  update.restore=data=>{
    if(!data)return;
    fleetAt=data.fleetAt||0;
    if(data.parkingVersion>=2)for(const v of data.vehicles||[])if(fleetState.has(v.id))Object.assign(fleetState.get(v.id),restored(v,data.parkingVersion));
    races.restore(data.winners);
  };
  update.saved=()=>({parkingVersion:5,fleetAt,vehicles:[...fleetState.values()].map(({id,x,z,yaw})=>({id,x,z,yaw})),winners:races.saved()});
  update.view=()=>({players:Array.from(sessions.values(),s=>races.view(s.player)),vehicles:[...fleetState.values()]});
  update.snapshot=()=>({parkingVersion:5,fleetAt,sessions:[...sessions],fleet:[...fleetState],race:races.snapshot()});
  update.resume=data=>{
    fleetAt=data.fleetAt||0;
    for(const [id,v] of data.fleet)if(fleetState.has(id)&&(data.parkingVersion>=2||v.owner))fleetState.set(id,restored(v,data.parkingVersion));
    races.resume(data.race);
    for(const [token,s] of data.sessions){
      sessions.set(token,s);
      if(Date.now()-s.at>lifetime)remove(token);
    }
  };
  if(!cloud&&!room)rooms.set(site, update);
  return update;
}

export async function handlePlayers(request, update) {
  if (request.method !== 'POST') return fail(405, 'Use POST.');
  const site = request.headers.get('sec-fetch-site');
  if (request.headers.get('origin') !== new URL(request.url).origin
      || (site && site !== 'same-origin' && site !== 'none')) {
    return fail(403, 'Join from this campus page.');
  }
  const message = await readUpdate(request);
  return message instanceof Response ? message : update(message);
}
