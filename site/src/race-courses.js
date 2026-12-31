import {lapLength,roadHeight,roadPoint,raceSpeeds} from './roads.js';
import {pondEntry} from './pond-layout.js';

// Both directions start on the wide straight behind the garden. The two
// disciplines share the road but use opposite turns around the campus.
const startDistance=lapLength/2+69;
function lap(direction){
  return Array.from({length:22},(_,i)=>{
    const at=startDistance+direction*lapLength*(i+1)/22;
    const {x,z,nx,nz,width}=roadPoint(at);
    return {x,z,radius:width+.2,width,nx,nz,at,direction};
  });
}
export const raceCourses={
  car:{title:'Car race',subtitle:'Clockwise',capacity:4,maxSpeed:raceSpeeds.car.boostSpeed,limit:180,points:lap(1)},
  bike:{title:'Bike race',subtitle:'Counterclockwise',capacity:6,maxSpeed:raceSpeeds.bike.boostSpeed,limit:180,points:lap(-1)},
  swim:{title:'Swim race',subtitle:'Pond slalom',capacity:6,maxSpeed:4.1,limit:120,
    points:[[4.5,30.5],[-6.5,27],[-5,18.5],[4.5,24.8],[14,18.5],[15.5,28],[4.5,30.5]]
      .map(([x,z])=>({x:x+pondEntry.x-4.5,z,radius:1.6}))}
};
export function startingPose(kind,slot){
  const side=(slot%2===0?1:-1)*(Math.floor(slot/2)+.5);
  if(kind==='swim')return {x:pondEntry.x+side*1.13,y:pondEntry.swimFloor,z:21.35,
    yaw:Math.PI,speed:0,pose:'swim',vehicle:null,slot};
  const start=roadPoint(startDistance);
  return {x:start.x,y:roadHeight,z:start.z+side*(kind==='car'?2.64:1.65),
    yaw:kind==='car'?Math.PI/2:-Math.PI/2,speed:0,pose:'ride',vehicle:'race-'+kind,slot};
}
