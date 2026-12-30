import { randomUUID } from 'node:crypto';
import { raceCourses, startingPose } from '../site/src/race-courses.js';
import { onRoad } from '../site/src/roads.js';
import { pondBounds, pondEntry, stairEnd } from '../site/src/pond-layout.js';

export const raceVehicle = id => id === 'race-car' || id === 'race-bike';
export const serverNow = () => Math.round(performance.timeOrigin + performance.now());

function inWater(x, z) {
  return x >= pondBounds.west && x <= pondBounds.east &&
    z >= pondBounds.front && z <= pondBounds.back &&
    (Math.abs(x - pondEntry.x) > pondEntry.halfWidth || z >= stairEnd - .24);
}

// A slow phone can cross a gate between updates. Test the whole segment
// against the next gate, while requiring the intervening path to stay legal.
function crossed(from, to, point) {
  const dx = to.x - from.x, dz = to.z - from.z;
  if (point.direction) {
    // The road gate spans a line perpendicular to travel. Crossing it
    // backwards or just reaching the edge of its radius does not count.
    const { x, z, nx, nz, direction, radius } = point;
    const start = direction * (nx * (from.z - z) - nz * (from.x - x));
    const travel = direction * (nx * dz - nz * dx);
    if (travel <= 0 || start > .00001 || start + travel < -.00001) return false;
    const t = Math.max(0, Math.min(1, -start / travel));
    return Math.abs(nx * (from.x + t * dx - x) + nz * (from.z + t * dz - z)) <= radius;
  }
  const u = ((point.x - from.x) * dx + (point.z - from.z) * dz) / (dx * dx + dz * dz || 1);
  const t = Math.max(0, Math.min(1, u));
  return Math.hypot(from.x + dx * t - point.x, from.z + dz * t - point.z) <= point.radius;
}

function legalPath(kind, from, to, distance) {
  const valid = kind === 'swim' ? inWater : onRoad;
  if (!valid(to.x, to.z)) return false;
  for (let i = .5; i < distance; i += .5) {
    const t = i / distance;
    if (!valid(from.x + (to.x - from.x) * t, from.z + (to.z - from.z) * t)) return false;
  }
  return true;
}

// Each private campus room runs one event at a time. The sessions retain
// their on-foot poses, and view() overlays the accepted race position.
export function createRaces() {
  let race = null;
  const active = new Map();
  const winners = new Map();

  function tick(now) {
    if (!race) return;
    if (race.phase === 'countdown' && now >= race.startAt) race.phase = 'running';
    if (race.phase !== 'running') return;
    if (now >= race.startAt + raceCourses[race.kind].limit * 1000) {
      for (const { result, position } of active.values()) {
        if (result.time === null) result.dnf = true;
        position.speed = 0;
      }
    }
    if (race.racers.every(r => r.dnf || r.time !== null)) race.phase = 'results';
  }

  function remove(id, now = serverNow()) {
    tick(now);
    const racer = active.get(id);
    if (!racer) return;
    active.delete(id);
    if (!active.size) {
      race = null;
      return;
    }
    if (race.host === id) race.host = active.keys().next().value;
    if (race.phase === 'waiting' || race.phase === 'countdown') {
      race.racers = race.racers.filter(r => r.id !== id);
      if (active.size < 2) {
        race.phase = 'waiting';
        race.startAt = 0;
      }
    } else {
      racer.result.left = true;
      if (racer.result.time === null) racer.result.dnf = true;
      tick(now);
    }
  }

  function command(id, state, action, now) {
    if (action.action === 'join') {
      const { kind } = action;
      if (!['car', 'bike', 'swim'].includes(kind)) return 'Choose a race.';
      if (state.vehicle && !raceVehicle(state.vehicle)) return 'Park your vehicle before joining.';
      if (!race || race.phase === 'results') {
        active.clear();
        race = { id: randomUUID(), kind, host: id, phase: 'waiting', startAt: 0, racers: [] };
      }
      if (race.kind !== kind) return 'Another race is open. Join it or wait for the results.';
      if (active.has(id)) return;
      if (race.phase !== 'waiting') return 'The race has already started.';
      if (active.size >= raceCourses[kind].capacity) return 'All lanes are occupied.';
      let slot = 0;
      while (race.racers.some(r => r.slot === slot)) slot++;
      const result = { id, name: state.name, slot, passed: 0, time: null, dnf: false, left: false };
      race.racers.push(result);
      active.set(id, { result, position: startingPose(kind, slot) });
      return;
    }
    if (!race || action.id !== race.id) return 'This race has ended.';
    if (action.action === 'leave') {
      remove(id, now);
      return;
    }
    if (action.action !== 'start') return 'Unknown race action.';
    if (id !== race.host) return 'Only the race host can start.';
    if (race.phase !== 'waiting') return 'This race has already started.';
    if (active.size < 2) return 'At least two racers are needed.';
    race.phase = 'countdown';
    race.startAt = now + 5000;
    for (const entry of active.values()) {
      entry.sampledAt = race.startAt;
      entry.credit = .10;
    }
  }

  function advance(entry, state, now) {
    const { result, position } = entry;
    if (race.phase !== 'running' || result.dnf || result.time !== null) return true;
    if (state.vehicle !== position.vehicle || state.pose !== position.pose) return false;
    const course = raceCourses[race.kind];
    const distance = Math.hypot(position.x - state.x, position.z - state.z);
    // Allow for jitter, but never award a fresh tolerance on every packet.
    // Credit is measured in seconds of travel at the maximum race speed.
    const available = Math.min(1.8, entry.credit + (now - entry.sampledAt) / 1000);
    if (Math.abs(state.speed) > course.maxSpeed + .01 || distance > available * course.maxSpeed + 1e-7 ||
        !legalPath(race.kind, position, state, distance)) return false;
    entry.sampledAt = now;
    entry.credit = Math.min(.45, available - distance / course.maxSpeed);
    while (result.passed < course.points.length && crossed(position, state, course.points[result.passed])) {
      result.passed++;
    }
    const { x, z, yaw, speed } = state;
    Object.assign(position, { x, z, yaw, speed });
    if (result.passed === course.points.length) {
      position.speed = 0;
      result.time = now - race.startAt;
      if (winners.get(race.kind)?.id !== race.id) {
        winners.set(race.kind, { id: race.id, kind: race.kind, winnerId:result.id, name: result.name, time: result.time });
      }
      tick(now);
    }
    return true;
  }

  function update(id, state, action, now = serverNow()) {
    tick(now);
    const raceError = action && command(id, state, action, now);
    const entry = active.get(id);
    // A request sent just before a leave or a new lobby may still contain
    // a race vehicle. Correct its pose without locking the client out.
    const correction = entry ? !advance(entry, state, now) : raceVehicle(state.vehicle);
    return { now, race, winners: [...winners.values()],
      ...(raceError && { raceError }), ...(correction && { raceCorrection: true }) };
  }
  function view(player) {
    const entry = active.get(player.id);
    return entry ? { ...player, ...entry.position } : player;
  }
  return {snapshot:()=>({race,active:[...active],winners:[...winners]}),
    resume(data){
      race=data.race;
      for(const [key,row] of data.winners)winners.set(key,row);
      for(const [id,row] of data.active){
        row.result=race.racers.find(r=>r.id===id);
        active.set(id,row);
      }
    },saved:()=>[...winners],restore:rows=>{for(const [k,v] of rows||[])winners.set(k,v)}, update, remove, view, has: id => active.has(id) };
}
