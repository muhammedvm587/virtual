import * as THREE from 'three';

const HALF_TURN = Math.PI;
const WEST = Math.PI / 2;
const EAST = -WEST;

// The exported GLB batches furniture by room. These transforms follow the
// furniture layout in interiors.py, rooms.py and front.py. Blender's local
// +Y becomes -Z. The returned height is eye level, not the chair cushion.
function room(seats, label, x, floor, z, yaw = 0, heightScale = 1) {
  const cos = Math.cos(yaw), sin = Math.sin(yaw);
  return (across, forward, turn = 0) => {
    seats.push({
      x: x + across*cos - forward*sin,
      y: floor + 1.19*heightScale,
      z: z - across*sin - forward*cos,
      yaw: yaw+turn,
      label
    });
  };
}

// The wing and its seats move together in relocation.js. These offsets match
// the GLB before the wing is joined to the back of the main college.
function westWing(seats) {
  const hall = room(seats,'Auditorium',-28,.54,-57,WEST);
  const dining = room(seats,'Dining hall',-28,.54,-57,WEST);
  const stage = room(seats,'Auditorium stage',-28,1.078,-57,WEST);
  for (const side of [-1,1]) {
    for (let row=0;row<3;row++) {
      for (let j=0;j<6;j++) hall(-7.5+side*3.83+(j-2.5)*.79,5.09+row*1.337);
    }
    for (const offset of [1.35,2.10]) stage(-7.5+side*offset,10.86,HALF_TURN);
  }
  for (const x of [2.61,7.8]) for (const y of [5.62,8.51]) {
    for (const offset of [-.845,0,.845]) {
      dining(x+offset,y-.725);
      dining(x+offset,y+.747,HALF_TURN);
    }
  }
  const classroom = room(seats,'College classroom',-28,4.19,-57,WEST);
  for (const x of [-11.25,-3.75,5.625]) {
    classroom(x,11.02,HALF_TURN);
    for (let row=0;row<4;row++) for (const side of [-1,1]) {
      for (const offset of [-.505,.505]) classroom(x+side*1.74+offset,4.889+row*1.21);
    }
  }
}

function teachingRoom(seat) {
  for (let row=0;row<4;row++) for (const x of [-2.735,0,2.735]) {
    for (const offset of [-.46,.46]) seat(x+offset,1.159+row*1.357);
  }
  seat(1.14,7.957,HALF_TURN);
}

function academy(seats) {
  // These rooms were vertically scaled by 0.88 to match the new elevation.
  const fit = (label,x,floor=.90) => room(seats,label,x,floor,-75.31,0,.88);
  const library = fit('Library',14.105);
  const reading = fit('Reading room',23.15);
  const office = fit('Academic office',-11.86);
  const lab = fit('Computer lab',-11.86,4.05);
  const table = (seat,x,y,w,d) => {
    for (const dx of [-w,w]) {
      seat(x+dx,y-d);
      seat(x+dx,y+d,HALF_TURN);
    }
  };
  table(library,-2.141,5.293,.49,.864);
  table(library,2.154,2.003,.49,.864);
  library(-.43,2.296,HALF_TURN);
  for (const y of [1.826,4.907]) table(reading,-1.364,y,.393,.889);
  table(reading,3.148,2.532,.398,.83);
  for (const y of [1.86,3.72,5.58]) {
    office(3.31,y,WEST);
    office(1.76,y,EAST);
  }
  for (const y of [1.60,2.36,3.05]) office(-3.244,y,WEST);
  office(-1.91,7.584,HALF_TURN);
  for (let row=0;row<4;row++) for (const side of [-1,1]) {
    for (const offset of [-1.08,0,1.08]) lab(side*2.396+offset,1.453+row*1.483);
  }
  lab(0,8.182,HALF_TURN);
  teachingRoom(fit('Academy classroom',14.105,7.155));
  teachingRoom(room(seats,'CH Memorial classroom',-18.5,.43,-12.2,HALF_TURN));
  teachingRoom(room(seats,'CH Memorial classroom',-30.8,.43,-28.5,WEST));
}

function benches(scene,seats) {
  // Local front = -Z. Instancing keeps all the slats, rails and brass caps
  // in one draw call, including the benches facing the outdoor screen.
  const parts = [];
  const metal=0x21434a, trim=0xd6a755;
  const woods=[0xad6036,0xc37a47,0xbd683e,0xb76635,0xcd824b];
  const board=(x,y,z,width,height,depth,color,angle=0)=>{
    const matrix=new THREE.Matrix4().makeRotationX(angle);
    matrix.scale(new THREE.Vector3(width,height,depth));
    matrix.setPosition(x,y,z);
    parts.push({matrix,color});
  };
  for (let i=0;i<5;i++) board(0,.438,(i-2)*.109,1.94,.054,.096,woods[i]);
  for (let i=0;i<3;i++) board(0,.607+i*.142,.259+i*.022,1.94,.122,.05,woods[i+1],.15);
  for (const k of [-1,1]) {
    const x=k*.837;
    for (const z of [-.2,.2]) {
      board(x,.206,z,.064,.41,.064,metal);
      board(x,.02,z,.093,.04,.109,metal);
    }
    board(x,.39,0,.083,.08,.598,metal);
    board(x,.68,.295,.062,.579,.058,metal,.15);
    board(x,.968,.339,.067,.022,.067,trim);
    board(x,.562,-.207,.045,.204,.046,metal);
    board(x,.669,.011,.075,.05,.516,metal);
    board(x,.70,.011,.081,.02,.521,woods[1]);
    for (let i=0;i<3;i++) board(x,.607+i*.142,.231+i*.022,.028,.028,.015,trim);
  }
  const locations = [
    [2.38,.016,-6.2,WEST+.20,'Entrance bench'],
    [-2.38,.016,-9.9,EAST-.20,'Entrance bench']
  ];
  const mesh = new THREE.InstancedMesh(new THREE.BoxGeometry(),
    new THREE.MeshStandardMaterial({roughness:.68}),parts.length*locations.length);
  mesh.name='Campus benches';
  mesh.castShadow=mesh.receiveShadow=true;
  let i=0;
  for (const [x,y,z,yaw,label] of locations) {
    const transform = new THREE.Matrix4().makeRotationY(yaw).setPosition(x,y,z);
    for (const part of parts) {
      mesh.setMatrixAt(i, new THREE.Matrix4().multiplyMatrices(transform,part.matrix));
      mesh.setColorAt(i++,new THREE.Color(part.color));
    }
    const place = room(seats,label,x,y,z,yaw);
    for(const offset of [-.55,0,.55]) place(offset,0);
  }
  scene.add(mesh);
}

export function addSeats(scene) {
  const seats=[];
  benches(scene,seats);
  westWing(seats);
  academy(seats);
  return seats;
}
