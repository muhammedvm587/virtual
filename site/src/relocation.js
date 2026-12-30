import * as T from 'three';

// The original west gallery now runs along the back of the academy.
// Its local origin (-28, 0, -57) becomes (-4, 0, -84.56).
export const roomDestinations = {
  8:{x:-25.68,z:-72.34,yaw:.07,pitch:-.03,floor:.90},
  11:{x:-11.86,z:-76.13,yaw:0,pitch:-.13,floor:4.05},
  29:{x:7.53,z:-72.92,yaw:-.02,pitch:-.08,floor:.90},
  30:{x:32.53,z:-72.49,yaw:-.14,pitch:-.02,floor:.9},
  31:{x:-4.32,z:-65.62,yaw:0,pitch:.056,floor:.014},
  32:{x:-21.31,z:-71.53,yaw:0,pitch:.21,floor:.90},
  33:{x:20.98,z:-81.22,yaw:0,pitch:-.17,floor:.90},
  12:{x:-11.5,z:-88.33,yaw:0,pitch:-.035,floor:.54},
  13:{x:1.625,z:-88.41,yaw:0,pitch:-.045,floor:.54},
  14:{x:-16.3,z:-86.56,yaw:-Math.PI/2,pitch:0,floor:.54},
  18:{x:1.625,z:-88.47,yaw:0,pitch:-.057,floor:4.19}
};

export function roomAt(x,y,z) {
  if(x < -19 || x > 11 || z > -84.56 || z < -96.56)return 0;
  if(z > -87.98 || x>=7)return 14;
  return y>=3.9 ? 18 : x < -4 ? 12 : 13;
}

function moveBoundary(campus) {
  // Shift the end vertices of the ground and side fences, and the complete
  // northern row of trees. Taper the transition at the two corners so that
  // no tree canopy is split between the old and new boundary.
  const weight=t=>Math.max(0,Math.min(1,t));
  const treeShift=(x,z)=>22*weight((-z-74)/5)*weight((46-Math.abs(x))/23);
  for (const name of ['Site_|_laterite_and_paving','Landscape_|_green_boundary','Landscape_|_verge']) {
    const site=name.startsWith('Site');
    const trees=name.endsWith('boundary');
    campus.getObjectByName(name)?.traverse(o=>{
      if(!o.isMesh)return;
      const p=o.geometry.getAttribute('position');
      let changed=false;
      for(let i=0;i<p.count;i++) {
        const z=p.getZ(i);
        if(z>=-77)continue;
        const shift=trees ? treeShift(p.getX(i),z) : z < (site ? -87.7 : -82) ? 13 : 0;
        if(shift>0){
          p.setZ(i,z-shift);changed=true;
        }
      }
      if(changed){
        p.needsUpdate=true;
        o.geometry.computeBoundingBox();
        o.geometry.computeBoundingSphere();
      }
    });
  }
  // Palm fronds were exported separately from the trunks.
  for(let i=10;i<=18;i++) {
    const crown=campus.getObjectByName('Palm_crown0'+i);
    if(crown)crown.position.z-=treeShift(-45+(i-10)*11.62,-88.8);
  }
}

function sign(scene,x,y,z,w,h,text,yaw=0) {
  const canvas=document.createElement('canvas');
  canvas.width=1024;canvas.height=Math.round(1024*h/w);
  const ctx=canvas.getContext('2d');
  ctx.fillStyle='#103e41';ctx.fillRect(0,0,canvas.width,canvas.height);
  ctx.strokeStyle='#e7be79';ctx.lineWidth=4;ctx.strokeRect(7,7,1010,canvas.height-14);
  ctx.fillStyle='#ffeecc';ctx.textAlign='center';ctx.textBaseline='middle';
  ctx.font='bold '+Math.round(canvas.height*.48)+'px Georgia';
  ctx.fillText(text,512,canvas.height*.52,962);
  const map=new T.CanvasTexture(canvas);map.colorSpace=T.SRGBColorSpace;
  const mesh=new T.Mesh(new T.PlaneGeometry(w,h),new T.MeshBasicMaterial({map}));
  mesh.name=text;mesh.position.set(x,y,z);mesh.rotation.y=yaw;scene.add(mesh);
}

function pedestrianEntry(campus,scene,extras){
  const gallery=campus.getObjectByName('Darul_Falah_|_Pointed_galleries');
  // The parked hatchback was baked into the academy, separate from the
  // rideable vehicle on the road. Remove only these parts and the driveway.
  for(const part of [...gallery.children]){
    const name=part.material?.name || '';
    if(name.startsWith('Fleet ') || name==='Front / 10')part.removeFromParent();
  }
  const pieces=[];
  function box(x,y,z,w,h,d,color,block=false){
    pieces.push([x,y,z,w,h,d,color]);
    if(block)extras.push({x,z,w,d,minY:y-h/2,maxY:y+h/2});
  }
  const plaster=0xdadfd1,white=0xf3f7fa,edge=0xafbebc,teak=0x663d30;
  const trim=0xbe935d,teal=0x174a49,glass=0x497688;
  const center=-4.32;
  // Continue the five academy steps across both arches. The old landing
  // ends at x=-7.09. Its upper tread leads to a level pedestrian gallery.
  for(let i=0;i<5;i++){
    const h=.18*(i+1),z=-69.62-i*.34;
    box(-4.2775,h/2,z-.17,5.625,h,.34,white);
    box(-4.2775,h-.024,z+.004,5.625,.048,.024,0xffffff);
    box(-4.2775,h-.058,z+.006,5.625,.023,.013,edge);
  }
  const floor=(start,end,h)=>{
    box(center,h/2,-(start+end)/2,5.72,h,end-start,0xe5e3d7);
  };
  floor(71.32,83.74,.9);floor(83.74,84.14,.72);floor(84.14,85.39,.54);
  for(const [z,h] of [[83.74,.9],[84.14,.72]])box(center,h-.022,-z,5.6,.044,.035,edge);
  for(let row=0;row<16;row++)
    box(center,.901,-71.42-row*.797,5.54,.003,.009,0xb7b7aa);
  for(let i=-3;i<=3;i++)
    box(center+i*.792,.901,-77.56,.01,.003,12.2,0xb7b7aa);
  // The glass sidelights enclose the former vehicle bays. The middle is
  // open so walking to the rear halls never depends on a door interaction.
  for(const s of [-1,1]){
    const x=center+s*2.061;
    box(x,2.296,-75.18,1.464,2.79,.19,plaster,true);
    box(x,2.183,-75.043,1.183,1.975,.134,teak);
    box(x,2.183,-74.967,1.029,1.834,.021,glass);
    for(const k of [-1,0,1])box(x,2.183+k*.454,-74.944,1.047,.039,.054,teak);
    box(x,2.183,-74.943,.041,1.856,.056,teak);
    box(x,1.167,-75.006,1.312,.083,.329,white);
    box(center+s*1.33,2.182,-75.139,.146,2.569,.32,teak,true);
    box(center+s*1.33,2.207,-74.973,.032,2.454,.02,trim);
    box(center+s*2.713,1.316,-79.469,.097,.838,8.387,0xc7b49b);
    for(const h of [1.025,1.72])box(center+s*2.661,h,-79.469,.05,.062,8.387,teak);
    for(let i=0;i<4;i++){
      const z=-76.28-i*2.13;
      box(center+s*2.717,2.631,z,.113,1.168,1.61,teak);
      box(center+s*2.648,2.631,z,.039,1.043,1.464,0x98b4bb);
      for(const k of [-1,0,1])box(center+s*2.612,2.631,z+k*.379,.067,1.053,.041,white);
    }
  }
  box(center,3.592,-75.144,2.89,.61,.349,teak);
  box(center,3.811,-75.124,5.56,.217,.185,plaster);
  box(center,3.518,-74.943,2.706,.404,.067,teal);
  sign(scene,center,3.518,-74.906,2.664,.38,'College halls  ↑');
  // Cover the old parking beams with an inset ceiling and linear fixtures.
  box(center,3.687,-78.246,5.57,.072,12.27,white);
  for(const z of [-73.52,-76.97,-79.61,-82.35]){
    box(center,3.622,z,1.69,.055,.254,0xbcb5a3);
    box(center,3.587,z,1.592,.016,.188,0xfffce3);
  }
  const batch=new T.InstancedMesh(new T.BoxGeometry(),new T.MeshLambertMaterial(),pieces.length);
  const matrix=new T.Matrix4(),tint=new T.Color();
  pieces.forEach(([x,y,z,w,h,d,c],i)=>{
    batch.setMatrixAt(i,matrix.makeScale(w,h,d).setPosition(x,y,z));batch.setColorAt(i,tint.set(c));
  });
  batch.name='College halls / pedestrian entrance';batch.castShadow=batch.receiveShadow=true;scene.add(batch);
}

function connect(scene,extras) {
  const pieces=[];
  const box=(x,y,z,w,h,d,color,solid=false)=>{
    pieces.push([x,y,z,w,h,d,color]);
    if(solid)extras.push({x,z,w,d,minY:y-h/2,maxY:y+h/2});
  };
  const cream=0xfff0c9,teal=0x174a49,gold=0xe3b76d;
  // The rear directory marks the two-step descent to the covered corridor.
  box(-4.32,3.36,-84.45,5.81,.58,.32,teal);
  for(const x of [-7.04,-1.62]){
    box(x,1.56,-84.45,.25,3.08,.34,cream,true);
    box(x,.27,-84.45,.33,.48,.42,teal);
    box(x,2.99,-84.45,.38,.16,.45,gold);
  }
  sign(scene,-4.32,3.36,-84.28,5.68,.55,'←  Auditorium     •     Dining & classes  →');
  sign(scene,9,3.26,-87.75,2.84,.44,'Classrooms upstairs');
  for(const x of [-15.25,-7.75,1.625])sign(scene,x,6.97,-87.75,2.48,.39,'Classroom');

  // The old school canopy stays behind the stage. A low screen and raised
  // planting beds finish the now open school edge without enclosing rooms.
  box(-28.01,2.59,-47,.21,5.15,14.94,cream,true);
  for(let i=0;i<48;i++) box(-27.87,2.91,-39.9-i*.302,.075,3.74,.049,0xbb875a);
  for(const h of [.94,4.88])box(-27.84,h,-47,.13,.16,14.92,teal);
  for(const z of [-56.8,-61.5,-66.2]){
    box(-29,.28,z,1.32,.55,4.3,cream,true);
    box(-29,.57,z,1.40,.09,4.37,teal);
    for(let j=0;j<10;j++)box(-29,.80+.063*Math.sin(j),z+(j-4.5)*.40,
      1.21,.59+.08*Math.cos(j),.42,j%2?0x4a813e:0x558b48);
  }
  const batch=new T.InstancedMesh(new T.BoxGeometry(),new T.MeshLambertMaterial(),pieces.length);
  const matrix=new T.Matrix4(),tint=new T.Color();
  pieces.forEach(([x,y,z,w,h,d,c],i)=>{
    batch.setMatrixAt(i,matrix.makeScale(w,h,d).setPosition(x,y,z));
    batch.setColorAt(i,tint.set(c));
  });
  batch.name='College connection and school courtyard';batch.castShadow=batch.receiveShadow=true;
  scene.add(batch);
}

export function moveRooms(campus,scene,extras,seats) {
  pedestrianEntry(campus,scene,extras);
  // Set the existing central pillar, foot and cross beam beside the new
  // doorway. Its vertices are still in the original west wing coordinates.
  const rear=campus.getObjectByName('West_|_Al_Falah_Auditorium_and_dining');
  for(const part of rear.children){
    if(!['West Cream','West Plinth'].includes(part.material?.name))continue;
    const g=part.geometry,p=g.attributes.position;
    for(let i=0;i<p.count;i++){
      const offset=Math.abs(p.getZ(i)+57);
      if(offset>.20 && offset<.23 && p.getX(i)>-31.55)p.setZ(i,p.getZ(i)-1.98);
    }
    p.needsUpdate=true;g.computeBoundingBox();g.computeBoundingSphere();
  }
  const transform=new T.Matrix4().makeRotationY(-Math.PI/2).setPosition(-61,0,-56.56);
  for(const name of ['West_|_Al_Falah_Auditorium_and_dining','AL_FALAH_AUDITORIUM',
    'DINING_HALL','Artwork_|_event002','12_Auditorium','13_Dining_hall','14_Corridor']){
    const part=campus.getObjectByName(name);
    if(part)part.applyMatrix4(transform);
  }
  const labels=new Set(['College classroom','Auditorium','Dining hall','Auditorium stage']);
  const point=new T.Vector3();
  for(const seat of seats){
    if(!labels.has(seat.label))continue;
    point.set(seat.x,seat.y,seat.z).applyMatrix4(transform);
    seat.x=point.x;seat.z=point.z;seat.yaw-=Math.PI/2;
  }
  moveBoundary(campus);
  campus.updateMatrixWorld(true);
  connect(scene,extras);
}

