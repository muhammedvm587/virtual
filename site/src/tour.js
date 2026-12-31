import {walkDeck} from './deck.js';
import {districtAt} from './districts.js';
import {spots} from './quiz-spots.js';
import {roomAt} from './relocation.js';
import {ships,boats,coastStops,coastLocation} from './coast-plan.js';
import {fleet,onRoad,inParking,gardenAt,gardens} from './roads.js';
export const pickups=new Map(fleet.map((v,i)=>[i<6?[20,21,25,26,27,28][i]:i>=15?46+i-15:34+i-6,v]));
for(const [i,v] of boats.entries())pickups.set(v.place??54+i,v);
// Entries 1–16 match the original Blender cameras.
export const places = [
  ['Campus overview','The blue gate, college and west wing surround the open convocation ground.'],
  ['Second entrance','Turn right before the yellow arch for Chaya Makkani. Through the arch, turn left for the stage.'],
  ['College','Fifteen pointed arches line the college. The stairs at the left lead to the computer lab.'],
  ['Convocation ground','The event courtyard looks back toward the campus gates.'],
  ['Masjid courtyard','The masjid stands across the road to the right as you face the blue gate. Please keep the prayer area quiet.'],
  ['Main entrance','The masjid is across the road to your right. For Chaya Makkani, turn right inside the blue gate before the yellow arch.'],
  ['Convocation stage','Sit in a free blue chair to watch the stage. Sound is optional near the screen.'],
  ['Academic office','The grey entrance is beside the yellow pillar. Walk towards it to open the door. The lab stairs are on your right.'],
  ['Library','Cordoba Library & Research Hub. Walk right through the reading area to reach the conference hall.'],
  ['Reading & prayer','Follow the red runner past the catalogue desk to the hall in the far corner.'],
  ['Computer lab · First floor','The lab is one floor above ground. Press E beside a computer to sit.'],
  ['Auditorium','First door along the hall corridor. The doorway on the right leads directly to the dining hall.'],
  ['Dining hall','Second door along the hall corridor. The connecting doorway leads to the auditorium.'],
  ['Hall corridor','The auditorium comes first, then the dining hall. The two halls connect inside.'],
  ['Stage passage','This is the passage between the outdoor stage and CH Memorial School.'],
  ['Site plan','Look across the road from Chaya Makkani for the pond beside the masjid.'],
  ['Chaya Makkani','Follow the lights to the tea and Maggi counter on the right. Press E beside a blue chair to sit.'],
  ['Classroom','The college classrooms overlook the covered corridor. Take the stairs down to the dining hall.'],
  ['On stage','Stand at the lectern and look out over the audience. The steps are at the end of the platform.'],
  ['Car pickup','Find the car in West parking, row A. Approach it and tap Ride or press R.'],
  ['Bike pickup','Find the motorcycle in West parking, row A. Approach it and tap Ride or press R.'],
  ['Conference hall','The corner door connects the hall to the library. Press E near an armchair to sit or stand.'],
  ['Chaya counter','Press E or tap Get chaya for a free glass. Sit at a red table, then press Q or tap Drink.'],
  ['Pond','Walk straight through the small gate and down the steps to swim. Follow the steps back up to leave.'],
  ...fleet.slice(2,6).map(v=>[v.label,'Approach the '+v.label+' and tap Ride or press R. Follow the loop past the pond and back to the gate.']),
  ['Main Office','Look for the carved wooden doors below the OFFICE sign. The library is to your right.'],
  ['Digital Hub','The Aysha Saidarakath Memorial Digital Hub is at the far end of the college gallery.'],
  ['College arches','Enter through the arches left of the glass tower to reach the halls.'],
  ['Computer lab stairs','Go up one flight, turn right at the landing and return to the front gallery for the lab.'],
  ['OPAC counter','The Conference Hall entrance is inside the library, to the right of the OPAC counter.'],
  ...fleet.slice(6,15).map(v=>[v.label,'Press R or tap Ride. Move before steering, leave space for wide turns and park with R.']),
  ...spots.map(s=>[s.label,'Press K or tap Quiz. Each new correct answer earns 10 game coins.']),
  ...fleet.slice(15).map(v=>[v.label,'Find this truck in row B of West parking.']),
  ['West parking','Cars and bikes are in row A. Buses and trucks are in row B. Take the centre lane to the main road.'],
  ...gardens.map(g=>[g.name,g.hint]),
  ...coastStops.map(g=>[g.name,g.hint]),
  ...boats.slice(0,2).map(v=>[v.label,'Press R or tap Ride to sail. Dock to return to the pier.']),
  ['Coast loop','Follow the two-lane road to the beach or take the middle shortcut.'],
  ...ships.map(v=>[(v.cruise?'Cruise ship':'Container ship')+' · '+v.label,
    v.cruise?'Walk through the lounge to the bow. R pilots a free ship. E returns to the jetty.':'Exit the cabin through the centre door. Follow either side to the bow. R pilots, E returns to shore.']),
  ['Sea swimming','Swim toward the beach or climb onto any jetty. Use Run to swim faster.']
];
export const airborne = new Set([1,4,16]);
export const goals = [9,11,12];
export function locate(x,y,z) {
  const place=coastLocation(x,z);if(place)return place;
  if(inParking(x,z))return 48;
  const garden=gardenAt(x,z);if(garden)return garden.id;
  if(z>1 && onRoad(x,z)){
    for(const [place,v] of pickups)if(Math.hypot(x-v.x,z-v.z)<3.45)return place;
    return 6;
  }
  const district=districtAt(x,z);
  if(district)return district;
  if(y<3.9){
    if(x>2.03 && x<5.45 && z<-65 && z>-84.56)return 31;
    if(x>-27.3 && x<-22.7 && z<-72 && z>-84.45)return 8;
    if(x>6.45 && x<8.99 && z<-72.51 && z>-75.23)return 29;
    if(x>31.29 && x<34.74 && z<-72.21 && z>-75.23)return 30;
    if(x>19.13 && x<23.12 && z<-81.08 && z>-84.3)return 33;
  }
  if(x>-22.62 && x<-20.05 && z<-71.3 && z>-78 && y<4.1)return 32;
  if(y<3.9 && x>23.15 && x<27.65 && z<-81.04 && z>-90.65)return 22;
  if(y>1 && x>=-22 && x<=-17 && z<-43.35 && z>-58.65)return 19;
  const room=roomAt(x,y,z);
  if(room)return room;
  if (z<-75 && z>-84.6) {
    if (x>9.5 && x<18.6 && y<4) return 9;
    if (x>18.6 && x<27.7 && y<4) return 10;
    if (x>-16.4 && x<-7.35 && y>3.5 && y<7) return 11;
  }
  if (z<-62) return 3;
  if (x< -22 && x> -27.8 && z<-39 && z>-61) return 15;
  if (x>=-22 && x<8 && z< -42 && z>-60) return 7;
  if (z>=-28 && z< -12 && Math.abs(x)<6) return 2;
  return z>=-12 ? 6:4;
}
// Keep the physical keys independent so releasing W while holding Up
// still moves forward and pressing both never doubles the speed.
export function movement(keys,stick) {
  const down=(letter,arrow)=>Number(keys.has(letter)||keys.has(arrow));
  return {
    right:down('KeyD','ArrowRight')-down('KeyA','ArrowLeft')+stick.x,
    forward:down('KeyW','ArrowUp')-down('KeyS','ArrowDown')-stick.z
  };
}
export class Visitor {
  constructor(terrain,seats){
    this.terrain=terrain; this.seats=seats;this.keys=new Set();this.stick={x:0,z:0};
    this.speed=0;this.run=false;this.jumpTime=0;this.air=0;this.seated=null;
  }
  resetInput(){
    this.keys.clear();this.run=false;this.speed=0;
    this.stick.x=this.stick.z=0;
  }
  spawn(x,z,floor,yaw,pitch) {
    this.deck=null;
    this.resetInput();
    Object.assign(this,{x,z,floor,yaw,pitch,air:0,jumpTime:0,seated:null});
  }
  get swimming(){return (this.z<179||this.floor<-.95)&&!!this.terrain.swimming?.(this.x,this.z)}
  get eye(){return this.seated?.y ?? this.floor+1.67+this.air}
  look(dx,dy) {
    this.yaw-=dx*.0023;
    this.pitch=Math.max(-1.36,Math.min(1.36,this.pitch-dy*.0023));
  }
  candidate(){
    if(this.deck || this.seated || this.jumpTime || this.swimming)return null;
    let best=null,dist=1.98;
    for(const seat of this.seats){
      if(Math.abs(seat.y-this.eye)>1.12) continue;
      const d=Math.hypot(seat.x-this.x,seat.z-this.z);
      if(d<dist){dist=d;best=seat}
    }
    return best;
  }
  sit(){
    if(this.seated){
      const back=this.back;
      this.spawn(back.x,back.z,back.floor,this.yaw,0);
      return true;
    }
    const seat=this.candidate();
    if(!seat)return false;
    this.back={x:this.x,z:this.z,floor:this.floor};
    this.resetInput();
    Object.assign(this,{seated:seat,x:seat.x,z:seat.z,yaw:seat.yaw,pitch:seat.label==='Stage chair'?.13:0});
    this.floor=this.terrain.floor(seat.x,seat.z,seat.y-1.15);
    return true;
  }
  jump(){
    if(!this.deck && !this.seated && !this.swimming && !this.jumpTime && !this.terrain.inPond?.(this.x,this.z))this.jumpTime=.0001;
  }
  step(dt){
    if(this.seated)return false;
    const {right:a,forward:f}=movement(this.keys,this.stick);
    if(this.deck)return walkDeck(this,dt,a,f);
    const length=Math.hypot(a,f);
    const moving=!!(length || this.jumpTime || this.speed);
    const fast=this.run || this.keys.has('ShiftLeft') || this.keys.has('ShiftRight');
    const pace=this.swimming?(fast?4.1:2.45):(fast?7.7:4.2);
    const startX=this.x,startZ=this.z,elapsed=dt;
    this.speed=Math.min(1,length)*pace;
    const c=Math.cos(this.yaw),s=Math.sin(this.yaw);
    const dx=(c*a-s*f)*pace/Math.max(1,length);
    const dz=(-s*a-c*f)*pace/Math.max(1,length);
    while(dt>1e-7 && moving){
      const h=Math.min(1/75,dt);dt-=h;
      if(length){
        const p=this.terrain.move(this.x,this.z,dx*h,dz*h,this.floor);
        this.x=p.x;this.z=p.z;
        this.floor=this.terrain.floor(this.x,this.z,this.floor);
        if(this.swimming){this.air=0;this.jumpTime=0}
      }
      if(this.jumpTime){
        this.jumpTime+=h;
        this.air=Math.max(0,4.25*this.jumpTime-6.7*this.jumpTime**2);
        if(!this.air)this.jumpTime=0;
      }
    }
    // Animate the distance covered, not the key held against a wall.
    if(elapsed>0)this.speed=Math.min(this.speed,Math.hypot(this.x-startX,this.z-startZ)/elapsed);
    return moving;
  }
}
