import * as T from 'three';
import {crowdFabric,joint} from './crowd-motion.js';
import { mergeGeometries, mergeVertices } from '../vendor/BufferGeometryUtils.js';
import { chairShape } from './audience.js';
import { createPerson } from './people.js';

const floor=.055;
const red=0xe45136, hem=0xb13725, black=0x242229;

// The fabric hangs from all four edges, with a slight flare at the hem.
// Give each fold its own normals so the shadows follow the festoon lights.
function table() {
  const top=new T.BoxGeometry(1.714,.055,.866).translate(0,.7525,0);
  const vertices=[],colors=[],index=[];
  const swatch=new T.Color(black);
  function panel(x,z,dx,dz,n) {
    const start=vertices.length/3;
    for(let i=0;i<=n;i++){
      const ripple=i%2?.016:-.013;
      for(const [y,flare] of [[.033+.005*Math.sin(i),.021],[.69,0],[.735,-.003]]){
        const inset=ripple+flare;
        vertices.push(x+dx*i/n+Math.sign(dz)*inset,y,z+dz*i/n-Math.sign(dx)*inset);
        const shade=(i%2?1.27:.56)*(y<.1?.72:1);
        colors.push(swatch.r*shade,swatch.g*shade,swatch.b*shade);
      }
      if(!i)continue;
      for(let j=0;j<2;j++){
        const p=start+3*(i-1)+j;
        index.push(p,p+1,p+3,p+1,p+4,p+3);
      }
    }
  }
  panel(-.84,-.42,1.68,0,42);panel(.84,-.42,0,.84,22);
  panel(.84,.42,-1.68,0,42);panel(-.84,.42,0,-.84,22);
  const skirt=new T.BufferGeometry();
  skirt.setAttribute('position',new T.Float32BufferAttribute(vertices,3));
  skirt.setAttribute('color',new T.Float32BufferAttribute(colors,3));
  skirt.setIndex(index);skirt.computeVertexNormals();
  const trim=new T.BoxGeometry(1.719,.017,.871).translate(0,.727,0);
  for(const [part,color] of [[top,red],[trim,hem]]){
    const c=new T.Color(color),array=[];
    for(let i=0;i<part.attributes.position.count;i++)array.push(c.r,c.g,c.b);
    part.setAttribute('color',new T.Float32BufferAttribute(array,3));
    part.deleteAttribute('uv');
  }
  return mergeGeometries([top,trim,skirt]);
}

// One revolved profile covers the saucer, striped cup and tea surface.
function chai() {
  const cream=0xfff5db;
  const profile=[
    [0,0,cream],[.066,.001,cream],[.073,.012,cream],[.071,.015,0xc07a35],
    [.059,.009,cream],[.028,.007,cream],[.028,.016,cream],[.034,.065,cream],
    [.035,.069,0x952d20],[.036,.081,0xbe3727],[.036,.083,cream],
    [.038,.101,cream],[.034,.101,cream],[.033,.092,0xf4d294],
    [.028,.092,0xc37b3e],[0,.092,0x9a5327]
  ];
  const g=new T.LatheGeometry(profile.map(([x,y])=>new T.Vector2(x,y)),12);
  const rgb=[];
  for(let i=0;i<g.attributes.position.count;i++){
    const c=new T.Color(profile[i%profile.length][2]);
    rgb.push(c.r,c.g,c.b);
  }
  g.setAttribute('color',new T.Float32BufferAttribute(rgb,3));
  return g;
}

// Bake a handful of poses, then instance them. The staff face the tables,
// while customers turn to the server or to someone in their group.
function guest(style) {
  const casual=style==='maroon'||style==='navy';
  const student=style==='student'||style==='server';
  const actor=createPerson(casual?'visitor':student?'student':'usthad');
  const parts=[];
  actor.getObjectByName('Portrait').rotation.y=style==='server'?-.14:.13;
  actor.traverse(o=>{
    if(o.name==='Forearm' && (o.parent.position.x>0 || style==='server')){
      o.rotation.x=style==='server'?-1.45:-.89;
    }
  });
  actor.updateMatrixWorld(true);
  actor.traverseVisible(o=>{
    if(!o.isMesh || (!casual && o.name==='Thigh'))return;
    const g=o.geometry,c=g.attributes.color;
    if(student && o.name==='Torso') {
      // Remove the backpack and shoulder straps for the refreshment stall.
      const ids=g.index.array,keep=[];
      for(let j=0;j<ids.length;j+=3){
        const i=ids[j];
        if(c.getZ(i)>c.getX(i)*1.8 && c.getZ(i)>c.getY(i))continue;
        if(g.attributes.position.getZ(i)<-.21)continue;
        keep.push(i,ids[j+1],ids[j+2]);
      }
      g.setIndex(keep);
    }
    if(casual && (o.name==='Torso'||o.name==='Sleeve')){
      const shirt=new T.Color(style==='maroon'?0xa22e2b:0x174974);
      for(let i=0;i<c.count;i++)if(c.getZ(i)>c.getX(i))c.setXYZ(i,shirt.r,shirt.g,shirt.b);
    }
    g.applyMatrix4(o.matrixWorld);
    g.deleteAttribute('normal');
    const packed=mergeVertices(g,o.name==='Portrait' ? .016 : o.name==='Foot' ? .024 : .055);
    // Vertex welding collapses stitching and narrow details. Drop their
    // zero-area triangles before copying this pose to the rest of a group.
    const index=packed.index.array,faces=[];
    for(let i=0;i<index.length;i+=3){
      const a=index[i],b=index[i+1],c=index[i+2];
      if(a!==b && b!==c && a!==c)faces.push(a,b,c);
    }
    packed.setIndex(faces);
    packed.setAttribute('jointId',new T.BufferAttribute(new Float32Array(packed.attributes.position.count).fill(joint(o)),1));
    packed.computeVertexNormals();parts.push(packed);
  });
  actor.traverse(o=>o.geometry?.dispose());
  const geometry=mergeGeometries(parts);
  for(const part of parts)part.dispose();
  return geometry;
}

export function addTeaGuests(scene,seats,extras,register=()=>{}) {
  const group=new T.Group();group.name='Chaya Makkani • tables and guests';
  scene.add(group);
  const paint=new T.MeshLambertMaterial({vertexColors:true});
  function place(name,geometry,items,material=paint){
    const mesh=new T.InstancedMesh(geometry,material,items.length);
    const matrix=new T.Matrix4(),size=new T.Vector3();
    items.forEach(([x,z,yaw=0,scale=1,tint=0xffffff,y=floor],i)=>{
      matrix.makeRotationY(yaw).scale(size.setScalar(scale)).setPosition(x,y,z);
      mesh.setMatrixAt(i,matrix);mesh.setColorAt(i,new T.Color(tint));
    });
    mesh.name=name;mesh.castShadow=mesh.receiveShadow=true;
    group.add(mesh);
  }
  function solid(x,z,w,d,height){
    extras.push({x,z,w,d,minY:floor,maxY:floor+height});
  }
  const tables=[],chairs=[],cups=[];
  for(const z of [-21.84,-18.38])for(const x of [22.2,25.9,29.6,33.3]){
    tables.push([x,z]);
    solid(x,z,1.72,.87,.78);
    for(const side of [-1,1]){
      const yaw=side>0?0:Math.PI,cz=z+.82*side;
      for(const dx of [-.445,.445]){
        chairs.push([x+dx,cz,Math.PI+yaw,1,dx>0?0x234185:0x274998]);
        seats.push({label:'Chaya Makkani',x:x+dx,z:cz,y:floor+1.19,yaw});
        solid(x+dx,cz,.54,.56,.94);
      }
      const k=tables.length;
      cups.push([x+.41*side*Math.cos(k*2),z+side*(.195+.04*Math.sin(k)),0,1,0xffffff,floor+.781]);
    }
  }
  place('Pleated dining tables',table(),tables);
  place('Blue dining chairs',chairShape(),chairs,new T.MeshLambertMaterial());
  place('Tea and saucers',chai(),cups);

  // The gaps between the dining tables, the queue and the serving counter
  // remain open at x=24.05 and x=27.75 for walking and touch controls.
  const people={
    student:[
      [22.34,-14.55,.23,1],[23.16,-14.66,-.64,.95,0xffefd4],
      [24.98,-14.54,.18,.96],[25.49,-15.36,.6,.91,0xfff4d9],
      [26.44,-14.7,-.75,.96],[28.89,-14.59,.14,.95],
      [30.3,-15.42,-.9,1],[31.26,-14.8,.52,.96,0xffefcf],
      [32.92,-14.54,-.36,1],[32.07,-15.46,.78,.88],
      [30.86,-21.86,.96,.92]
    ],
    usthad:[
      [22.52,-15.55,.85,1.01],[25.84,-14.48,-.16,.99],
      [29.66,-14.6,-.26,1.01],[32.17,-14.54,-.11,.97]
    ],
    server:[[23.4,-12.45,3.26,1],[26.32,-12.45,2.94,1.03],[30.08,-12.45,3.42,.98],[32.5,-12.45,3.02,1]],
    maroon:[[23.43,-22.58,.26,.76]],
    navy:[[23.38,-21.5,2.91,.88]]
  };
  const guestPaint=crowdFabric(false);
  for(const [style,items] of Object.entries(people)){
    place('Tea stall • '+style,guest(style),items,guestPaint);
    for(const [x,z,,scale] of items)register(style,scene.position.x+x,floor+1.84*scale,scene.position.z+z);
    for(const [x,z,,scale] of items)solid(x,z,.42*scale,.4*scale,1.75*scale);
  }
  // The hanging bulbs do not cast real-time shadows on phones. Keep a soft
  // pool of shade under each pair of feet and beneath the tablecloths.
  const points=[],rgba=[],indices=[];
  function shade(x,z,w,d,alpha){
    const base=points.length/3;
    points.push(x,floor+.005,z);rgba.push(.023,.011,.006,alpha);
    for(let i=0;i<=20;i++){
      const angle=i*Math.PI/10;
      points.push(x+Math.cos(angle)*w,floor+.005,z+Math.sin(angle)*d);
      rgba.push(.023,.011,.006,0);
      if(i)indices.push(base,base+i+1,base+i);
    }
  }
  for(const [x,z,,scale] of Object.values(people).flat())shade(x,z,.49*scale,.41*scale,.68);
  for(const [x,z] of tables)shade(x,z,1.43,.86,.76);
  for(const [x,z] of chairs)shade(x,z,.53,.51,.39);
  const g=new T.BufferGeometry();
  g.setAttribute('position',new T.Float32BufferAttribute(points,3));
  g.setAttribute('color',new T.Float32BufferAttribute(rgba,4));
  g.setIndex(indices);
  const shadows=new T.Mesh(g,new T.MeshBasicMaterial({transparent:true,depthWrite:false,vertexColors:true}));
  shadows.name='Tea court / contact shadows';group.add(shadows);
}
