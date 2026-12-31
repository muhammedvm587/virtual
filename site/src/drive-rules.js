import {seaFit} from './coast-plan.js';
import {allRides as fleet} from './roads.js';
import {canDrive} from './drive-zone.js';

const models=new Map(fleet.map(v=>[v.id,v]));
export function extents(v,yaw) {
  const s=Math.abs(Math.sin(yaw)),c=Math.abs(Math.cos(yaw));
  return {w:v.width*c+v.length*s,d:v.length*c+v.width*s};
}
export function blocksPerson(p,x,z,w,d,old) {
  if(p.vehicle || p.y>2.7 || (p.y<-.15&&p.z<179))return false;
  const overlap=Math.min(w/2+.31-Math.abs(p.x-x),d/2+.31-Math.abs(p.z-z));
  if(overlap<=0)return false;
  // A guest can arrive next to a moving car. Allow it to back away.
  const previous=Math.min(w/2+.31-Math.abs(p.x-old.x),d/2+.31-Math.abs(p.z-old.z));
  return overlap>previous || (previous>0 && overlap===previous &&
    Math.hypot(x-p.x,z-p.z)<Math.hypot(old.x-p.x,old.z-p.z));
}
export function validDrive(old,next,vehicles,people) {
  const v=models.get(old.id);
  if(!v || !Number.isFinite(next.yaw) || Math.abs(next.speed||0)>v.boostSpeed+.05)return false;
  const {w,d}=extents(v,next.yaw);
  const {x,z}=next;
  const fits=v.boat?seaFit:canDrive;
  if(!fits(x,z,w,d))return false;
  const boxes=[];
  for(const other of vehicles){
    if(other.id===old.id)continue;
    const size=extents(models.get(other.id),other.yaw);
    boxes.push({x:other.x,z:other.z,...size});
  }
  // Sample travel across thin barriers as well as the end pose. Between
  // pulses use the inscribed width so a corner can follow a steering arc.
  const n=Math.max(1,Math.ceil(Math.hypot(x-old.x,z-old.z)/.24));
  for(let j=1;j<=n;j++){
    const a=old.x+(x-old.x)*j/n,b=old.z+(z-old.z)*j/n;
    const width=j===n?w:v.width,depth=j===n?d:v.width;
    if(j<n && !fits(a,b,width,depth))return false;
    for(const o of boxes)if(Math.abs(o.x-a)<(o.w+width)/2+.055 && Math.abs(o.z-b)<(o.d+depth)/2+.055)return false;
    for(const p of people)if(blocksPerson(p,a,b,width,depth,old))return false;
  }
  return true;
}
