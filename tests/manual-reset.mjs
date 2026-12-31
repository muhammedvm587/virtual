import assert from 'node:assert/strict';
import {localPlayers,resetVehicles,fleetVersion} from '../server/players.mjs';

const now=Date.now;
let clock=now();
try {
  Date.now=()=>clock;
  const room=localPlayers('site','',{distributed:true,grade:async()=>({})});
  const snapshot=room.snapshot();
  const parked=snapshot.fleet[0][1],home=parked.x;
  parked.x+=3;
  room.resume(snapshot);
  const tick=()=>room({token:'test',leave:true});
  for(const minutes of [1,10,20,1440]){
    clock=now()+minutes*60000;
    await tick();
    assert.equal(fleetVersion(),0);
    assert.equal(room.snapshot().fleet[0][1].x,home+3);
  }
  resetVehicles();
  await tick();
  assert.equal(room.snapshot().fleet[0][1].x,home);
  assert.equal(room.snapshot().fleetAt,clock);
  console.log('No automatic reset in 24 simulated hours. Admin reset restored the parked vehicle.');
} finally { Date.now=now; }
