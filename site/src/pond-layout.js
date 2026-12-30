// Metres in Three.js coordinates. The front bank faces the public road.
export const pondBounds={west:-10,east:19.10,front:14,back:33.5,level:-1.58};
export const pondGarden={west:-15,east:20.6,front:9.5,back:36.94,height:.055};
export const pondEntry={
  x:4.5,halfWidth:1.4,steps:17,run:.34,
  swimFloor:pondBounds.level-1.25
};
export const stairEnd=pondBounds.front+pondEntry.steps*pondEntry.run;

// Smooth the camera's descent across the middle of each stone tread.
export function stepSurface(z){
  const t=Math.max(0,Math.min(1,(z-pondBounds.front)/(stairEnd-pondBounds.front)));
  return pondGarden.height+(pondEntry.swimFloor-pondGarden.height)*t;
}
