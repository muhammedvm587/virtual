import * as T from 'three';
import { createPerson, posePerson } from './people.js';
import { movement } from './tour.js';
import { parking,serviceBays,fleet,lapLength,roadPoint,roadHeight,roadFit,onRoad,raceColors,raceSpeeds,coastDeceleration } from './roads.js';
import {shipPier,boats,berth,seaFit} from './coast-plan.js';

import { canDrive } from './drive-zone.js';
import { extents,blocksPerson } from './drive-rules.js';
import {transportBody,transportRider} from './transport.js';

// Blender's vehicle meshes face local +Z. The driving controls use the
// walker's heading convention (zero faces -Z). Only the display is flipped.
const halfPi=Math.PI/2;
const {clamp}=T.MathUtils;
function rider(outfit,v) {
  const body=createPerson(outfit);
  posePerson(body,{sitting:true});
  if(v.ship){body.visible=false;return body}
  if(v.boat){body.position.set(0,.31,-.5);return body}
  if(v.heavy)return transportRider(body,v);
  if(v.type==='Car'){
    body.position.set(-.36,.132,.025);
    body.scale.setScalar(v.id==='sport'?.815:v.id==='suv'?1:.908);
    return body;
  }
  body.position.set(0,.378,-.208);
  body.getObjectByName('Torso').rotation.x=.14;
  body.traverse(part=>{
    const side=Math.sign(part.position.x);
    if(part.name==='Sleeve') {
      part.rotation.x=-.88;
      part.rotation.z=side*.17;
    } else if(part.name==='Forearm') {
      part.rotation.x=-.65;
    } else if(part.name==='Thigh') {
      part.position.x=side*.14;
      part.rotation.order='YXZ';
      part.rotation.y=side*.22;
      part.rotation.x=-1.11;
    } else if(part.name==='Shin') {
      part.rotation.x=1.54;
    } else if(part.name==='Foot') {
      part.rotation.x=-.43;
    } else if(part.name==='Cloth' && part.visible) {
      part.scale.set(1.14,1.25,.86);
    }
  });
  const head=body.getObjectByName('Portrait');
  head.visible=false;
  const helmet=new T.Mesh(new T.SphereGeometry(.156,16,12),
    new T.MeshStandardMaterial({color:v.paint??0x185571,roughness:.35}));
  helmet.position.copy(head.position);
  helmet.scale.set(1,1.12,1.13);
  head.parent.add(helmet);
  const visor=new T.Mesh(new T.SphereGeometry(.161,16,6,.21,Math.PI-.42,1.02,.815),
    new T.MeshStandardMaterial({color:0x112831,roughness:.2}));
  helmet.add(visor);
  const band=new T.Mesh(new T.TorusGeometry(.146,.006,5,24),new T.MeshLambertMaterial({color:0xe7bf69}));
  band.rotation.x=halfPi;
  band.position.y=-.059;
  helmet.add(band);
  return body;
}

function details(body,bike) {
  // Static building shadows are cached, so a moving soft shadow follows
  // the wheels independently and remains visible on low-power devices.
  const shadow=new T.CircleGeometry(1,24);
  const colors=[];
  for(let i=0;i<shadow.attributes.position.count;i++)colors.push(0,0,0,i?0:.52);
  shadow.setAttribute('color',new T.Float32BufferAttribute(colors,4));
  const shade=new T.Mesh(shadow,new T.MeshBasicMaterial({vertexColors:true,transparent:true,depthWrite:false}));
  shade.rotation.x=-halfPi;
  shade.scale.set(bike?.63:1.46,bike?1.18:2.91,1);
  shade.position.y=.016;
  body.add(shade);
  const lamps=new T.MeshBasicMaterial({color:0xffeed0});
  const rear=new T.MeshBasicMaterial({color:0xa91c18});
  body.userData.tailLight=rear;
  const steel=new T.MeshLambertMaterial({color:0xb8c6cb});
  function stripe(x,y,z,w,h,d,paint) {
    const mesh=new T.Mesh(new T.BoxGeometry(w,h,d),paint);
    mesh.position.set(x,y,z);
    body.add(mesh);
  }
  if(bike) {
    stripe(0,.884,.73,.211,.166,.022,lamps);
    stripe(0,.678,-.817,.192,.073,.02,rear);
    stripe(0,.264,-.028,.61,.03,.067,steel);
    stripe(0,.55,.07,.24,.12,.39,steel);
  } else {
    for(const side of [-1,1]) {
      stripe(side*.574,.58,2.082,.232,.095,.012,lamps);
      stripe(side*.663,.6,-2.062,.128,.208,.015,rear);
    }
    stripe(0,1.393,-1.577,.45,.038,.022,rear);
  }
  // Small silver spokes give the otherwise rotationally symmetric tyres
  // a visible rolling motion. Both axles share a single draw call.
  const spokes=new T.InstancedMesh(new T.BoxGeometry(),steel,20);
  body.add(spokes);
  const matrix=new T.Matrix4(),size=new T.Vector3(.011,.028,bike?.14:.098);
  return distance=>{
    const radius=bike?.294:.313;
    let i=0;
    for(const z of (bike?[.66,-.66]:[1.297,-1.285]))for(const side of [-1,1]){
      for(let j=0;j<5;j++){
        const a=j*2*Math.PI/5+distance/radius;
        matrix.makeRotationX(a).scale(size).setPosition(side*(bike?.088:.918),
          radius-.096*Math.sin(a),z+.096*Math.cos(a));
        spokes.setMatrixAt(i++,matrix);
      }
    }
    spokes.instanceMatrix.needsUpdate=true;
  };
}


// Sample the same variable-width path as the colliders. A single strip
// carries asphalt, paint and shoulder colours, including the curved ends.
function buildLoop(scene,frontOnly=false) {
  const group=new T.Group();
  group.name=frontOnly?'College frontage':'Race course';
  scene.add(group);
  const positions=[],colours=[],faces=[],tint=new T.Color();
  const samples=416;
  function strip(a,b,u,v,height,colour){
    const first=positions.length/3;
    tint.setHex(colour);
    for(const [p,t] of [[a,u],[b,u],[b,v],[a,v]]){
      const offset=typeof t==='function'?t(p):t;
      positions.push(p.x+offset*p.nx,height,p.z+offset*p.nz);
      colours.push(tint.r,tint.g,tint.b);
    }
    faces.push(first,first+1,first+2,first,first+2,first+3);
  }
  for(let i=0;i<samples;i++){
    const a=roadPoint(i*lapLength/samples),b=roadPoint((i+1)*lapLength/samples);
    if(frontOnly&&(a.z>6.01||b.z>6.01))continue;
    strip(a,b,p=>-p.width,p=>p.width,roadHeight,0x50575d);
    const frontage=a.z<10 && a.x>-51 && a.x<54;
    if(!frontage){
      strip(a,b,p=>-p.width-1.22,p=>-p.width,roadHeight-.004,0xbd9b71);
      strip(a,b,p=>p.width,p=>p.width+1.22,roadHeight-.004,0xbd9b71);
    }
    const crossing=a.z<10 && (Math.abs(a.x)<3.2 || Math.abs(a.x-53.4)<3.2);
    if(!crossing){
      strip(a,b,p=>-p.width+.16,p=>-p.width+.27,roadHeight+.007,0xffefd4);
      strip(a,b,p=>p.width-.27,p=>p.width-.16,roadHeight+.007,0xffefd4);
      if(i%4<2)strip(a,b,-.065,.065,roadHeight+.008,0xfad680);
    }
  }
  // White bands across the lane at the gate and masjid.
  for(const x of [0,53.4])for(let j=0;j<10;j++)
    strip(roadPoint(x+67.6),roadPoint(x+70.4),-2.94+j*.61,-2.58+j*.61,roadHeight+.01,0xdddaca);
  const surface=new T.BufferGeometry();
  surface.setAttribute('position',new T.Float32BufferAttribute(positions,3));
  surface.setAttribute('color',new T.Float32BufferAttribute(colours,3));
  surface.setIndex(faces);surface.computeVertexNormals();
  // World-space road grain keeps a consistent scale around bends.
  const uv=[],grit=new Uint8Array(256*256*4);
  for(let i=0;i<positions.length;i+=3)uv.push(positions[i]/5,positions[i+2]/5);
  surface.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
  let noise=971;
  for(let i=0;i<grit.length;i+=4){
    noise=(Math.imul(noise,1664525)+1013904223)>>>0;
    const level=176+(noise>>>26);
    grit.set([level,level+2,level+5,255],i);
  }
  const grain=new T.DataTexture(grit,256,256);
  grain.wrapS=grain.wrapT=T.RepeatWrapping;
  grain.magFilter=T.LinearFilter;grain.minFilter=T.LinearMipmapLinearFilter;
  grain.generateMipmaps=true;grain.needsUpdate=true;
  const asphalt=new T.Mesh(surface,new T.MeshLambertMaterial({vertexColors:true,map:grain}));
  asphalt.name='Asphalt and lane markings';asphalt.receiveShadow=true;group.add(asphalt);

  const trees=[],poles=[],reflectors=[];
  const palette=[0x598947,0x3d7249,0x486837,0x286450,0x82a455];
  let seed=5137;
  const random=()=>((seed=seed*16807%2147483647)/2147483647);
  const pick=()=>palette[Math.floor(random()*palette.length)];
  const amber=0xffda8d;
  for(let i=0;i<104;i++){
    const {x,z,nx,nz,width}=roadPoint(lapLength*i/104);
    if(z<11 && x>-55 && x<59)continue;
    for(const side of [-1,1]){
      const offset=side*(width+.74),u=x+nx*offset,v=z+nz*offset;
      if(v>58 && Math.abs(u)<75)continue;
      if(u>=parking.left&&u<=parking.right&&v>9&&v<49)continue;
      poles.push([u,.37,v,.11,1.03,.11,0xe5dfcc]);
      reflectors.push([u,.737,v,.119,.127,.119,side>0?amber:0xf39776]);
      if(i%4===0 && side===1){
        poles.push([u,2.42,v,.132,5.06,.132,0x294347]);
        poles.push([u,4.91,v,.57,.058,.57,0x233540]);
        poles.push([u,4.43,v,.472,.071,.472,0x233540]);
        reflectors.push([u,4.667,v,.344,.43,.344,0xffe5a1]);
      }
      // Leave space above the garden and the mosque. Plant in loose groups
      // behind the path, so the chase camera can see past the road edge.
      const q=side*(width+4.25+random()*2.9),sx=x+nx*q,sz=z+nz*q;
      if(sz>58 && Math.abs(sx)<75)continue;
      if(sx>-76&&sx<73&&sz>9&&sz<49)continue;
      if(sx>-23 && sx<51 && sz<40)continue;
      const s=1.5+random()*1.52;
      const short=i%3===0;
      if(!short){
        poles.push([sx,s-.11,sz,.27,s*2+.12,.27,0x745138]);
        trees.push([sx,2.22*s,sz,s,s*1.24,s,pick()],
          [sx+.63*s,s*1.89,sz-.37*s,s*.92,s*.8,s*.88,pick()]);
      }
      for(let k=0;k<3;k++){
        const h=.48+random()*.97;
        trees.push([sx+k-1,h*.45,sz+random(),1.29*h,h,1.12*h,pick()]);
      }
      if(side>0){
        const d=width+19+random()*15;
        trees.push([x+nx*d,0,z+nz*d,11,5+random()*7,12,0x4d7755]);
      }
    }
  }
  function instances(name,items,geometry,lit){
    const mesh=new T.InstancedMesh(geometry,lit?new T.MeshBasicMaterial():new T.MeshLambertMaterial(),items.length);
    const m=new T.Matrix4();
    items.forEach(([x,y,z,w,h,d,color],i)=>{
      mesh.setMatrixAt(i,m.makeScale(w,h,d).setPosition(x,y,z));
      mesh.setColorAt(i,tint.setHex(color));
    });
    mesh.name=name;group.add(mesh);
  }
  if(frontOnly)return group;
  instances('Trees and flowering verges',trees,new T.IcosahedronGeometry(1,1),false);
  instances('Lamp posts and delineators',poles,new T.BoxGeometry(),false);
  instances('Lanterns and reflectors',reflectors,new T.BoxGeometry(),true);
  return group;
}

// Keep the GLB originals parked on campus. Variant accessories and their
// colour changes are local to the clones used for driving.
function customize(body,v){
  const suv=v.id==='suv',sport=v.id==='sport';
  const paint=v.paint??{suv:0x247b75,sport:0xd63e31,scooter:0x6ee5bb,tourer:0xe79f31}[v.id];
  body.traverse(o=>{
    if(!o.isMesh)return;
    o.castShadow=false;o.receiveShadow=true;
    const name=o.material.name;
    if(name==='Fleet glass')o.material=new T.MeshStandardMaterial({
      color:0x477189,transparent:true,opacity:.44,roughness:.22,depthWrite:false
    });
    if(paint && (name==='Fleet white' || name==='Fleet blue')){
      o.material=o.material.clone();o.material.color.setHex(paint);
    }
    // Change the entire upper body including the door posts and windows.
    if(suv||sport){
      const g=o.geometry=o.geometry.clone(),p=g.attributes.position;
      for(let i=0;i<p.count;i++){
        const y=p.getY(i),z=p.getZ(i);
        if(y>.85){
          p.setY(i,.85+(y-.85)*(suv?1.34:.79));
          if(z<-.5)p.setZ(i,z-(y-.85)*(suv?.51:-.16));
        }
      }
      g.computeBoundingBox();g.computeBoundingSphere();g.computeVertexNormals();
    }
  });
  const parts=[];
  function panel(x,y,z,w,h,d,c,angle=0){
    parts.push([x,y,z,w,h,d,c,angle]);
  }
  const trim=0x242c34,bright=0xd6d7c9;
  if(v.type==='Car'){
    panel(0,.83,.82,1.59,.094,.25,trim);
    panel(0,.777,-.834,1.64,.16,1.34,trim);
    for(const k of [-1,1]){
      panel(k*.376,.758,.05,.57,.129,.64,trim);
      panel(k*.376,.929,-.34,.57,.44,.151,trim,-.1);
      panel(k*.376,1.156,-.387,.32,.159,.138,trim);
    }
  }
  if(suv){
    for(const k of [-1,1]){
      panel(k*.592,1.78,-.656,.066,.09,1.93,trim);
      panel(k*.918,.357,0,.122,.08,1.787,bright);
      panel(k*.912,.629,0,.047,.167,1.92,trim);
      panel(0,1.827,-.619+k*.62,1.43,.052,.069,bright);
    }
    panel(0,.42,-2.095,1.802,.177,.186,trim);
    panel(0,.433,2.088,1.81,.158,.138,trim);
    const spare=new T.Mesh(new T.CylinderGeometry(.36,.36,.19,20),
      new T.MeshLambertMaterial({color:trim}));
    spare.rotation.x=halfPi;spare.position.set(0,.948,-2.161);body.add(spare);
    panel(0,.95,-2.274,.493,.127,.021,bright);
  }else if(sport){
    panel(0,1.05,-2.027,1.758,.061,.213,trim);
    for(const k of [-1,1]){
      panel(k*.617,.919,-1.978,.055,.278,.088,trim);
      panel(k*.924,.37,.007,.058,.112,1.819,trim);
      panel(k*.187,.814,1.663,.164,.016,.681,bright,.128);
      panel(k*.187,1.396,-.856,.162,.022,1.608,bright);
    }
    panel(0,.33,2.107,1.827,.048,.177,trim);
    panel(0,.299,-2.11,1.873,.061,.136,trim);
  }else if(v.id==='scooter'){
    panel(0,.64,.406,.471,.629,.152,paint,.19);
    panel(0,.298,.159,.518,.073,.521,paint);
    panel(0,.512,-.524,.467,.308,.50,paint,-.112);
    panel(0,.715,-.484,.482,.098,.626,0x714a34);
    panel(0,.94,.497,.533,.139,.218,paint);
    panel(0,.959,.620,.214,.103,.042,0xffedb6);
  }else if(v.id==='tourer'){
    for(const k of [-1,1]){
      panel(k*.31,.61,-.548,.275,.425,.602,trim);
      panel(k*.31,.76,-.548,.29,.053,.622,paint);
      panel(k*.31,.601,-.861,.191,.064,.033,0xdf3635);
    }
    panel(0,.946,-.711,.549,.338,.422,trim);
    panel(0,1.096,-.71,.562,.064,.441,paint);
    panel(0,1.146,.591,.41,.341,.05,0x345368,-.293);
  }
  if(v.race){
    const bike=v.type==='Bike',white=0xfffaf0;
    if(bike){
      panel(0,.654,-.634,.385,.181,.375,paint,.10);
      panel(0,.827,.513,.406,.266,.18,paint,.23);
      panel(0,.999,.56,.304,.14,.042,trim,-.33);
      for(const k of [-1,1]){
        panel(k*.192,.72,.26,.046,.19,.411,paint,-.18);
        panel(k*.219,.728,.265,.014,.036,.368,white,-.18);
      }
    }else{
      for(const k of [-1,1]){
        panel(k*.496,1.536,-.527,.106,.012,1.713,white);
        panel(k*.496,.817,1.66,.106,.016,.668,white,.128);
        panel(k*.547,.931,-1.931,.051,.241,.059,trim);
        panel(k*.89,.492,.02,.031,.074,1.90,white);
      }
      panel(0,1.054,-1.947,1.74,.053,.171,trim);
    }
    // Roof and rear seat numbers use small flat bars, so they remain
    // legible at a distance without one canvas texture per racer.
    const s=bike?.35:1,y=bike?.796:1.54,z=bike?-.664:-.535;
    panel(0,y,z,.606*s,.022,.803*s,trim);
    const segments=[[0,.301],[-.167,.151],[-.167,-.151],
      [0,-.301],[.167,-.151],[.167,.151],[0,0]];
    for(const digit of ['12','01643','01236','1256','05236','052346'][v.slot]){
      const [x,dz]=segments[digit];
      panel(x*s,y+.014,z+dz*s,(x?.078:.40)*s,.012,(x?.301:.078)*s,white);
    }
  }
  if(parts.length){
    const mesh=new T.InstancedMesh(new T.BoxGeometry(),new T.MeshLambertMaterial(),parts.length);
    const m=new T.Matrix4(),scale=new T.Vector3(),tint=new T.Color();
    parts.forEach(([x,y,z,w,h,d,c,angle],i)=>{
      mesh.setMatrixAt(i,m.makeRotationX(angle).scale(scale.set(w,h,d)).setPosition(x,y,z));
      mesh.setColorAt(i,tint.setHex(c));
    });
    body.add(mesh);
  }
}

import {visitors} from './visitors.js';
import {finishVehicle} from './finish.js';
function addParking(scene){
  const {left,right,front,back}=parking;
  const w=right-left,d=back-front;
  const canvas=document.createElement('canvas');
  canvas.width=w*20;canvas.height=d*20;
  const ctx=canvas.getContext('2d');
  ctx.scale(20,20);ctx.translate(-left,-front);
  ctx.fillStyle='#ab7653';ctx.fillRect(left,front,w,d);
  ctx.fillStyle='#dbe1db';
  ctx.font='bold 1.1px Arial';ctx.textAlign='center';
  fleet.forEach((v,i)=>{
    const width=v.heavy?4.24:3.8,depth=v.heavy?10:6.5;
    ctx.lineWidth=.09;ctx.strokeStyle='#e5e6d8';
    ctx.strokeRect(v.x-width/2,v.z-depth/2,width,depth);
    ctx.fillText((v.heavy?'B':'A')+(v.heavy?i-7:i+1),v.x,v.heavy?100.35:87.65);
  });
  ctx.fillStyle='#f7c460';
  for(let x=90;x<141;x+=4)ctx.fillRect(x,93.8,2,.14);
  for(const x of [113,117]){
    ctx.save();ctx.translate(x,83);if(x===117)ctx.rotate(Math.PI);
    ctx.fillRect(-.15,-1,.30,4);ctx.beginPath();ctx.moveTo(-1,-1);ctx.lineTo(0,-3);
    ctx.lineTo(1,-1);ctx.fill();ctx.restore();
  }
  const mat=new T.CanvasTexture(canvas);mat.colorSpace=T.SRGBColorSpace;mat.anisotropy=4;
  const pad=new T.Mesh(new T.PlaneGeometry(w,d),new T.MeshLambertMaterial({map:mat}));
  pad.rotation.x=-Math.PI/2;pad.position.set((left+right)/2,roadHeight+.001,(front+back)/2);
  pad.receiveShadow=true;pad.name='School ground parking';scene.add(pad);
  const panel=document.createElement('canvas');panel.width=768;panel.height=192;
  const p=panel.getContext('2d');p.fillStyle='#0b3c45';p.fillRect(0,0,768,192);
  p.fillStyle='#ffd586';p.font='bold 132px Arial';p.fillText('P',28,143);
  p.fillStyle='white';p.font='bold 66px Arial';p.fillText('PARKING',154,88);
  p.font='33px Arial';p.fillText('A   Cars & bikes       B   Buses & trucks',155,148);
  const tex=new T.CanvasTexture(panel);tex.colorSpace=T.SRGBColorSpace;
  for(const [x,z,angle] of [[128,113.7,Math.PI]]){
    const sign=new T.Mesh(new T.PlaneGeometry(5.6,1.4),new T.MeshBasicMaterial({map:tex,side:T.DoubleSide}));
    sign.rotation.y=angle;sign.position.set(x,2.4,z);scene.add(sign);
    for(const dx of [-2.35,2.35]){
      const pole=new T.Mesh(new T.BoxGeometry(.1,2.1,.1),new T.MeshLambertMaterial({color:0x173e43}));
      pole.position.set(x+dx,1.05,z);scene.add(pole);
    }
  }
}

export function addRides(scene,campus,extras) {
  let active=null,self=null,pedestrians=[],walking=visitors(Date.now());
  const vehicles=[],guests=new Map();
  // The renderer batches the campus after loading. Preserve two immutable
  // source hierarchies so late race joins still have separate paint slots.
  const templates={},shared=new Set();
  campus.traverse(o=>{
    const type=o.name.startsWith('Hatchback')?'Car':o.name.startsWith('Motorcycle')?'Bike':null;
    if(!type || templates[type])return;
    templates[type]=o.clone();
    templates[type].traverse(t=>{
      if(t.isMesh){shared.add(t.geometry);shared.add(t.material)}
    });
  });
  // Only the rideable clones should remain in the world.
  const duplicates=[];
  campus.traverse(o=>{if(/^(Hatchback|Motorcycle)/.test(o.name))duplicates.push(o)});
  for(const o of duplicates)o.removeFromParent();
  for(const [name,x,z] of serviceBays){
    const model=campus.getObjectByName(name);
    if(model)model.removeFromParent();
  }
  for(const x of [125.65,130.35])extras.push({x,z:113.7,w:.1,d:.1,minY:0,maxY:2.1});
  const frontage=buildLoop(scene,true),course=buildLoop(scene);
  course.visible=false;
  const apron=new T.Mesh(new T.BoxGeometry(14,.04,2.18),new T.MeshLambertMaterial({color:0x42484c}));
  apron.position.set(0,.02,1.57);scene.add(apron);
  addParking(scene);
  function place(v) {
    const {x,z,yaw}=v;
    Object.assign(v.box,{x,z},extents(v,yaw));
    v.body.position.set(x,roadHeight+.002,z);
    v.body.rotation.order='YXZ';
    v.body.rotation.y=yaw+Math.PI;
    v.roll(v.distance);
  }
  function createRide(spec){
    const large=spec.heavy && transportBody(campus,spec);
    const bike=spec.type==='Bike',body=large?large.body:templates[spec.type].clone();
    body.name='Ride • '+spec.label;
    body.rotation.set(0,0,0);body.scale.setScalar(1);
    body.matrixAutoUpdate=true;
    if(!large&&!spec.boat){customize(body,spec);finishVehicle(body,spec)}
    scene.add(body);
    const box={dynamic:true,minY:0,maxY:large?spec.height:bike?1.28:spec.id==='suv'?1.86:1.58};
    const v={...spec,box,body,speed:0,boosting:false,owner:null,occupied:false,
      roll:spec.boat?()=>{}:large?large.roll:details(body,bike),distance:0,riders:new Map()};
    place(v);
    return v;
  }
  for(const spec of fleet){
    if(spec.heavy?!campus.getObjectByName(spec.source):!templates[spec.type])continue;
    const v=createRide(spec);
    extras.push(v.box);vehicles.push(v);
  }

  for(const spec of boats){
    const v=createRide(spec);vehicles.push(v);extras.push(v.box);
  }
  // Never reparent an avatar between two occupied vehicles. The same outfit
  // may be worn simultaneously by several guests in a shared session.
  function occupant(v,outfit){
    const style=outfit||null;
    if(style===v.outfit)return;
    v.rider?.removeFromParent();v.rider=null;
    v.outfit=style;
    if(!style)return;
    if(!v.riders.has(style))v.riders.set(style,rider(style,v));
    v.rider=v.riders.get(style);
    v.body.add(v.rider);
  }

  // Race entrants are separate models. No pickups, ownership or collision
  // boxes for them enter the persistent free-ride fleet.
  function makeRacer(kind,slot,outfit,pose){
    if(!['car','bike'].includes(kind) || !pose)return null;
    const base=fleet.find(v=>v.id===kind);
    if(!templates[base.type])return null;
    const index=Number.isInteger(slot) && slot>=0 && slot<raceColors.length?slot:0;
    const v=createRide({...base,race:true,kind,slot:index,id:'race-'+kind,
      label:'Race '+kind+' '+(index+1),paint:raceColors[index],...raceSpeeds[kind],
      x:pose.x,z:pose.z,yaw:pose.yaw});
    occupant(v,outfit||'visitor');
    return v;
  }
  function release(v){
    v.body.removeFromParent();
    v.rider?.removeFromParent();
    const resources=new Set();
    function collect(o){
      if(!o.isMesh)return;
      resources.add(o.geometry);resources.add(o.material);
      if(o.isInstancedMesh)resources.add(o);
    }
    v.body.traverse(collect);
    for(const actor of v.riders.values()){
      actor.traverse(collect);
      // Clothing uses a shared vertex-colour material for every person.
      resources.delete(actor.getObjectByName('Torso').material);
    }
    v.riders.clear();
    for(const item of resources)if(!shared.has(item))item.dispose();
  }
  function startRace(kind,slot,outfit,pose){
    if(active)return null;
    active=makeRacer(kind,slot,outfit,pose);
    course.visible=true;frontage.visible=false;
    return active;
  }
  function correctRace({x,z,yaw,speed}){
    if(!active?.race)return;
    Object.assign(active,{x,z,yaw,speed,boosting:false});
    place(active);
  }
  function stopRace(){
    if(!active?.race)return null;
    course.visible=false;frontage.visible=true;
    const v=active;
    active=null;release(v);
    return v;
  }
  function removeGuest(id){
    const v=guests.get(id);
    if(!v)return;
    guests.delete(id);release(v);
  }
  function raceGuest(p){
    let v=guests.get(p.id);
    const slot=p.slot??0;
    if(v && (v.id!==p.vehicle || v.slot!==slot)){
      removeGuest(p.id);v=null;
    }
    if(!v){
      const kind=p.vehicle==='race-car'?'car':p.vehicle==='race-bike'?'bike':null;
      v=makeRacer(kind,slot,p.outfit,p);
      if(!v)return null;
      guests.set(p.id,v);
    }
    occupant(v,p.outfit||'visitor');
    v.speed=p.speed||0;
    v.distance+=Math.sign(v.speed)*Math.hypot(p.x-v.x,p.z-v.z);
    v.x=p.x;v.z=p.z;v.yaw=p.yaw;
    place(v);
    return v;
  }
  function near(x,z) {
    if(active)return null;
    return closest(x,z);
  }
  function closest(x,z) {
    let pick=null,best=1.64;
    for(const v of vehicles) {
      if(v.occupied)continue;
      const dx=x-v.x,dz=z-v.z,c=Math.cos(v.yaw),s=Math.sin(v.yaw);
      const distance=Math.hypot(Math.max(0,Math.abs(dx*c-dz*s)-v.width/2),
        Math.max(0,Math.abs(dx*s+dz*c)-v.length/2));
      if(distance<best){pick=v;best=distance;}
    }
    return pick;
  }
  function mount(v,outfit='visitor',position=null) {
    if(active || !vehicles.includes(v) || v.occupied)return false;
    if(position){
      v.x=position.x;v.z=position.z;v.yaw=position.yaw;v.speed=position.speed||0;
      place(v);
    }
    active=v;v.impact=null;v.rebound=0;
    v.owner=position?.owner || self;
    v.occupied=false;
    occupant(v,outfit);
    return true;
  }
  function overlaps(x,z,w,d,ignore) {
    return vehicles.some(v=>v!==ignore && Math.abs(x-v.x)<(w+v.box.w)/2+.055 &&
      Math.abs(z-v.z)<(d+v.box.d)/2+.055);
  }
  function free(v,x,z,w,d){
    return (v.boat?seaFit:canDrive)(x,z,w,d) && !overlaps(x,z,w,d,v) &&
      !walking.some(p=>blocksPerson(p,x,z,w,d,v)) && !pedestrians.some(p=>blocksPerson(p,x,z,w,d,v));
  }
  function pivot(v,w,d){
    const {x,z}=v;
    if(v.race)return roadFit(x,z,w,d);
    if(free(v,x,z,w,d))return {x,z};
    if(onRoad(x,z)){
      const fit=roadFit(x,z,w,d);
      // Never snap a vehicle back to the road while entering either gate.
      if(Math.hypot(fit.x-x,fit.z-z)<.15 && free(v,fit.x,fit.z,w,d))return fit;
    }
    // A pivot can slightly enlarge a car's bounding box. Move its centre
    // only by the amount of growth so it can turn away from an obstacle.
    const a=Math.max(0,(w-v.box.w)/2),b=Math.max(0,(d-v.box.d)/2);
    for(const i of [0,1,-1])for(const j of [0,1,-1]){
      if(!(i*a || j*b))continue;
      const tx=x+i*a,tz=z+j*b;
      if(free(v,tx,tz,w,d))return {x:tx,z:tz};
    }
    return null;
  }
  function move(v,dt,throttle,turn) {
    if(v.rebound>0){
      v.rebound-=dt;
      throttle=0;
    }
    const bike=v.type==='Bike';
    const top=v.boosting?v.boostSpeed:v.maxSpeed;
    const target=throttle*(throttle>0?top:v.heavy?2.9:4.1);
    const acceleration=v.heavy?(v.boosting?4.3:3.1):(bike?9:8)+(v.boosting?4:0);
    const braking=target*v.speed<0?22:coastDeceleration;
    const delta=(target*v.speed<0 || Math.abs(target)<Math.abs(v.speed)?braking:acceleration)*dt;
    v.speed+=clamp(target-v.speed,-delta,delta);
    // Keep full-lock turns inside the loop's 15 m bends even on boost.
    const gateTurn=!v.race&&Math.abs(v.x)<2&&Math.abs(v.z-4.94)<2.6&&Math.abs(v.speed)<1;
    const lotTurn=!v.race&&!v.boat&&Math.abs(v.speed)<1&&((v.x>=88&&v.x<=142&&v.z>=75&&v.z<117)||v.z>=164);
    if(gateTurn && turn && !throttle){
      // Ease a long vehicle into the turning space without crossing a post or a person.
      const x=v.x+clamp(-v.x,-dt*2,dt*2),z=v.z+clamp(4.94-v.z,-dt*2,dt*2);
      if(free(v,x,z,v.box.w,v.box.d)){v.x=x;v.z=z}
    }
    const rate=v.ship?Math.min(.31,Math.abs(v.speed)/43):gateTurn||lotTurn?1.25:v.heavy?Math.min(.82,Math.abs(v.speed)/(v.length>8?11:8.75)):
      Math.max(bike?1.92:1.48,Math.abs(v.speed)/11.5);
    const steering=turn*rate*(v.speed<-.12?-1:1);
    let yaw=v.yaw-steering*dt;
    if(!turn&&!v.race&&!v.boat&&Math.abs(v.x)<1.7&&v.z<7&&v.z>-26){
      const straight=Math.round(yaw/Math.PI)*Math.PI;
      if(Math.abs(straight-yaw)<.22)yaw+=clamp(straight-yaw,-dt*2,dt*2);
    }
    const {w,d}=extents(v,yaw);
    const position=pivot(v,w,d);
    if(position) {
      v.x=position.x;v.z=position.z;v.yaw=yaw;
      v.box.w=w;v.box.d=d;
    }
    const dx=-Math.sin(v.yaw)*v.speed*dt,dz=-Math.cos(v.yaw)*v.speed*dt;
    const tx=v.x+dx,tz=v.z+dz;
    const fit=v.race?roadFit(tx,tz,v.box.w,v.box.d):null;
    const blocked=fit?Math.hypot(fit.x-tx,fit.z-tz)>.0001:!free(v,tx,tz,v.box.w,v.box.d);
    if(!blocked){v.x=tx;v.z=tz;v.distance+=v.speed*dt;return}
    // A wheel brushing a kerb used to stop the entire car in one frame.
    // Keep the tangential motion, checking the complete footprint again.
    // Head-on contact still stops the vehicle, including while in reverse.
    const travel=Math.hypot(dx,dz);
    function slide(x,z){
      const along=(x-v.x)*dx+(z-v.z)*dz;
      const ds=Math.hypot(x-v.x,z-v.z);
      if(!travel || along<.50*travel*travel || ds>travel*1.001)return false;
      if(v.race){
        const q=roadFit(x,z,v.box.w,v.box.d);
        if(Math.hypot(q.x-x,q.z-z)>.0001)return false;
      }else if(!free(v,x,z,v.box.w,v.box.d))return false;
      v.x=x;v.z=z;v.distance+=Math.sign(v.speed)*ds;
      v.speed*=Math.exp(-.28*dt);
      return true;
    }
    const kerb=fit;
    if(kerb && slide(kerb.x,kerb.z))return;
    if(Math.abs(dx)>Math.abs(dz)?slide(tx,v.z):slide(v.x,tz))return;
    const speed=Math.abs(v.speed),now=performance.now();
    const person=p=>blocksPerson(p,tx,tz,v.box.w,v.box.d,v);
    if(v.race||speed<3.3||v.rebound>0||walking.some(person)||pedestrians.some(person)){
      v.speed=0;return;
    }
    if(!v.impact||now-v.impact.at>900){
      const vehicle=overlaps(tx,tz,v.box.w,v.box.d,v);
      v.impact={at:now,vehicle,kmh:Math.round(speed*3.6),strength:Math.min(1,speed/21)};
      v.rebound=.32;
      // Subsequent physics substeps check the retreat just like normal travel.
      v.speed=-Math.sign(v.speed)*Math.min(4,speed*(v.heavy?.11:.2));
    }else v.speed=0;
  }
  function step(dt,keys,stick={x:0,z:0},boost=false) {
    if(!active)return;
    const {right,forward}=movement(keys,stick);
    const throttle=clamp(forward,-1,1);
    const steer=clamp(right,-1,1);
    const v=active;
    v.boosting=throttle>0 && (boost || keys.has('ShiftLeft') || keys.has('ShiftRight'));
    // Limit free-drive travel per substep to about 10 cm near narrow gates.
    const n=Math.max(1,Math.ceil(dt*Math.max(60,v.race?0:Math.abs(v.speed)*10)));
    for(let i=0;i<n;i++)move(v,dt/n,throttle,steer);
    if(v.speed<=0)v.boosting=false;
    place(v);
  }
  function beside(v) {
    if(v.boat)return berth(boats.find(b=>b.id===v.id));
    if(!v)return null;
    // Prefer a door-side exit. At a kerb or next to the parked vehicle,
    // test the opposite side and then both ends before placing the walker.
    const sides=[[0,1],[0,-1],[1,0],[-1,0]];
    if(v.box.d>v.box.w)sides.reverse();
    for(const offset of [0,.47,-.47,.87,-.87])for(const [a,b] of sides){
      const x=v.x+a*(v.box.w/2+.62)+b*offset*v.box.w/2;
      const z=v.z+b*(v.box.d/2+.62)+a*offset*v.box.d/2;
      if(!canDrive(x,z,.64,.64) || overlaps(x,z,.64,.64))continue;
      if(!v.occupied && closest(x,z)!==v)continue;
      return {x,z,yaw:Math.atan2(x-v.x,z-v.z),floor:roadHeight};
    }
    return null;
  }
  function exit(){
    if(active?.race)return null;
    let location=beside(active);
    // A tightly parked vehicle can have all four door positions occupied.
    if(!location&&active){
      const v=active;
      for(let r=1;r<=6&&!location;r+=.5)for(let i=0;i<24;i++){
        const theta=i*Math.PI/12,dx=Math.sin(theta),dz=Math.cos(theta);
        const x=v.x+dx*(v.box.w/2+r),z=v.z+dz*(v.box.d/2+r);
        if(!free(v,x,z,.7,.7)||overlaps(x,z,.7,.7))continue;
        let clear=true;
        for(let k=1;k<12;k++)if(!canDrive(v.x+(x-v.x)*k/12,v.z+(z-v.z)*k/12,.45,.45)){clear=false;break}
        if(clear){location={x,z,yaw:theta,floor:roadHeight};break}
      }
    }
    if(!location)return null;
    active.speed=0;active.boosting=false;
    active.owner=null;
    occupant(active,null);
    if(active.boat){
      const home=boats.find(b=>b.id===active.id);
      Object.assign(active,{x:home.x,z:home.z,yaw:home.yaw});place(active);
    }
    active=null;
    return location;
  }
  function pickup(id){
    const v=vehicles.find(v=>v.id===id || v.type===id);
    if(!v)return null;
    if(v.boat)return berth(boats.find(b=>b.id===v.id));
    const spawn=fleet.find(f=>f.id===v.id);
    if(!v.heavy && Math.hypot(v.x-spawn.x,v.z-spawn.z)<.01 && Math.abs(v.yaw-spawn.yaw)<.01){
      const side=spawn.z>6?-1:1;
      const z=v.z+side*({car:2.62,bike:1.81}[v.id]??(v.type==='Car'?2.65:1.9));
      if(!overlaps(v.x,z,.64,.64) && closest(v.x,z)===v)
        return {x:v.x,z,yaw:side>0?0:Math.PI,pitch:v.type==='Car'?-.26:-.44,floor:roadHeight};
    }
    const spot=beside(v);
    return spot && {...spot,pitch:v.heavy?.01:-.32};
  }

  // Shorten the chase boom before a gatepost or wall enters the sightline.
  // Raise the camera as it retracts to keep the rider and the next turn in view.
  let cameraVehicle,previousRange=0,cameraTime=0;
  function camera(yaw=active?.yaw){
    if(!active)return null;
    const car=active.type==='Car',far=active.heavy?active.length*.5+6.1:car?6.3:4.45;
    const s=Math.sin(yaw),c=Math.cos(yaw);
    if(active.ship){
      const range=active.length*1.29;
      return {x:active.x+s*range,z:active.z+c*range,yaw,y:active.height+26,pitch:-.37};
    }
    if(active.boat)return {x:active.x+s*8,z:active.z+c*8,yaw,y:4,pitch:-.31};
    let range=far;
    for(let i=1;i<=32;i++){
      const d=far*i/32;
      if(!canDrive(active.x+d*s,active.z+d*c,.24,.24)){
        range=d-far/32;break;
      }
    }
    const now=performance.now();
    if(cameraVehicle===active&&now-cameraTime<500&&range>previousRange){
      range=previousRange+(range-previousRange)*(1-Math.exp(-(now-cameraTime)/150));
    }
    previousRange=range;cameraVehicle=active;cameraTime=now;
    // A tall chase view can intersect either arch although the road is clear.
    if(active.heavy && Math.abs(active.x)<6 && Math.min(Math.abs(active.z),Math.abs(active.z+25))<far+1){
      const gap=Math.min(Math.abs(active.z),Math.abs(active.z+25));
      const lift=Math.max(0,Math.min(1,(far+1-gap)/4));
      return {x:active.x+range*s,z:active.z+range*c,yaw,
        y:active.height+2.76+(1-range/far)*1.8+lift*5.2,
        pitch:-.41-(1-range/far)*.82-lift*.31*range/far};
    }
    const ratio=1-range/far;
    if(active.heavy)return {x:active.x+range*s,z:active.z+range*c,yaw,
      y:active.height+2.76+ratio*1.8,pitch:-.41-ratio*.82};
    return {x:active.x+range*s,z:active.z+range*c,yaw,
      y:(car?3.12:2.41)+ratio*.81,pitch:-.29-ratio*.66};
  }

  // Smooth nearby network updates over a few frames, including across the
  // ±pi seam. Large jumps and newly parked poses are authoritative instantly.
  let lastRows,rowIndex;
  function sync(rows,myId,dt=1/60){
    self=myId||null;
    if(!Array.isArray(rows))return false;
    let changed=false;
    if(rows!==lastRows){lastRows=rows;rowIndex=new Map(rows.map(row=>[row.id,row]))}
    const blend=1-Math.exp(-16*Math.max(0,dt));
    for(const v of vehicles){
      if(v===active){
        if(self)v.owner=self;
        continue;
      }
      const row=rowIndex.get(v.id);
      const owner=row?.owner||null,occupied=!!owner && owner!==self;
      const outfit=occupied?(row.outfit||'visitor'):null;
      if(v.owner!==owner || v.outfit!==outfit){
        v.owner=owner;v.occupied=occupied;occupant(v,outfit);changed=true;
      }
      if(!row || (owner && owner===self))continue;
      const dx=row.x-v.x,dz=row.z-v.z;
      const angle=row.yaw-v.yaw;
      const turn=Math.atan2(Math.sin(angle),Math.cos(angle));
      const distance=Math.hypot(dx,dz);
      v.speed=occupied?row.speed:0;
      if(distance<1e-7 && Math.abs(turn)<1e-7){
        if(v.ship&&occupied)v.elapsed=Math.min(.55,(v.elapsed||0)+dt);
        continue;
      }
      let t=!occupied || distance>5 || (distance<.005 && Math.abs(turn)<.003)?1:blend;
      // Spread a remote ship's motion across its observed update interval.
      // Drop the interpolation immediately on docking, teleport or a long stall.
      if(v.ship){
        if(v.sample!==row){
          v.span=Math.max(.1,Math.min(.55,v.elapsed||.24));
          v.elapsed=0;v.remaining=v.span;v.sample=row;
        }
        v.elapsed+=dt;
        if(occupied&&distance<14&&v.remaining>0){
          t=Math.min(1,dt/v.remaining);v.remaining-=dt;
        }
      }
      // A shortcut between two valid samples can cut through a gatepost
      // when a remote player brakes and turns between network updates.
      if(t<1){
        const {w,d}=extents(v,v.yaw+turn*t);
        if(!(v.boat?seaFit:canDrive)(v.x+dx*t,v.z+dz*t,w,d))t=1;
      }
      v.x+=dx*t;v.z+=dz*t;v.yaw+=turn*t;
      v.distance+=Math.sign(v.speed)*distance*t;
      place(v);changed=true;
    }
    return changed;
  }
  function traffic(others,correction){
    pedestrians=others.filter(p=>!p.vehicle);
    if(active && !active.race && correction?.id===active.id){
      Object.assign(active,{x:correction.x,z:correction.z,yaw:correction.yaw,speed:0,boosting:false});
      place(active);
      return active;
    }
  }
  // Suspension is purely visual. Never displace the collision footprint.
  let lastFrame=0;
  function animate(ms,now=Date.now()){
    walking=visitors(now);
    const dt=clamp((ms-lastFrame)/1000,.001,.1);lastFrame=ms;
    let dirty=false;
    function spring(v){
      if(v.boat){
        if(v.ship){
          v.body.position.y=.06;v.body.rotation.z=0;
          v.body.userData.wake.material.opacity=Math.min(.4,Math.max(0,v.speed)*.04);
          return;
        }
        v.body.position.y=.06+.055*Math.sin(ms*.0016+v.x*.3);
        v.body.rotation.z=(v.ship?.004:.026)*Math.sin(ms*.002+v.x);
        v.body.userData.wake.material.opacity=Math.min(.42,Math.max(0,v.speed)*.04);
        if(active===v||v.speed)dirty=true;
        return;
      }
      const body=v.body, bike=v.type==='Bike', speed=v.speed||0;
      const m=v.motion??={yaw:v.yaw,speed,lean:0,pitch:0};
      const dy=v.yaw-m.yaw;
      const rate=Math.atan2(Math.sin(dy),Math.cos(dy))/dt;
      const acc=(speed-m.speed)/dt;
      const braking=Math.abs(m.speed)>1 && acc*m.speed< -2;
      m.speed=speed;m.yaw=v.yaw;
      if(braking)m.brakeUntil=ms+180;
      const brake=ms<m.brakeUntil;
      if(body.userData.tailLight && brake!==m.brake){
        body.userData.tailLight.color.setHex(brake?0xff6244:0xa91c18);
        m.brake=brake;dirty=true;
      }
      const mix=1-Math.exp(-dt*9);
      const lean=bike?-clamp(rate*speed*.039,-.49,.49):clamp(rate*speed*.004,-.042,.042);
      const pitch=clamp(-acc*.004,-.045,.068)*(v.heavy?.32:1);
      m.lean+=(lean-m.lean)*mix;m.pitch+=(pitch-m.pitch)*mix;
      if(Math.abs(m.lean)+Math.abs(m.pitch)<.0005 && !speed)m.lean=m.pitch=0;
      if(body.rotation.z!==m.lean || body.rotation.x!==m.pitch)dirty=true;
      body.rotation.z=m.lean;body.rotation.x=m.pitch;
    }
    vehicles.forEach(spring);guests.forEach(spring);
    if(active?.race)spring(active);
    return dirty;
  }
  return {animate,near,mount,step,exit,pickup,sync,vehicles,camera,startRace,stopRace,correctRace,traffic,
    raceGuest,removeGuest,get active(){return active;}};
}
