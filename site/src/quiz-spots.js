// Shared with the server. The visit point faces a plaque set a little in
// front of the existing wall. Use the plaque itself for the reach check.
export const spots=[
  {id:43,label:'Quiz · Veranda',x:-12.93,z:-73.17,floor:.90,yaw:0,pitch:-.05,depth:1.585},
  {id:44,label:'Quiz · Centre passage',x:3.74,z:-79.65,floor:.90,yaw:Math.PI/2,pitch:-.05,depth:1.625},
  {id:45,label:'Quiz · Lab gallery',x:-9.1,z:-73.30,floor:4.05,yaw:0,pitch:-.05,depth:1.78}
];

export function plaquePosition(spot){
  return {x:spot.x-Math.sin(spot.yaw)*spot.depth,z:spot.z-Math.cos(spot.yaw)*spot.depth};
}

export function nearSpot({x,z,floor}){
  return spots.find(spot=>{
    if(!(Math.abs(floor-spot.floor)<.20))return false;
    const at=plaquePosition(spot),dx=x-at.x,dz=z-at.z;
    return dx*Math.sin(spot.yaw)+dz*Math.cos(spot.yaw)>0 && dx*dx+dz*dz<=4;
  });
}
