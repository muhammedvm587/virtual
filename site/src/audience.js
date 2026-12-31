import * as T from 'three';
import {crowdFabric,joint} from './crowd-motion.js';
import { mergeGeometries } from '../vendor/BufferGeometryUtils.js';
import { createPerson, posePerson } from './people.js';

// A moulded chair faces local +Z, just like the characters. Its rim curves
// around the shoulders and leaves ventilation slots between the back ribs.
export function chairShape(compact=false) {
  const pieces = [];
  function rail(x,y,z,w,h,d,rx=0,ry=0,rz=0) {
    const g = new T.BoxGeometry(w,h,d);
    g.rotateX(rx).rotateZ(rz).rotateY(ry).translate(x,y,z);
    pieces.push(g);
  }
  rail(0,.415,.069,.491,.052,.491);
  rail(0,.4,.313,.476,.057,.026,-.21);
  for (const side of [-1,1]) {
    for (const end of [-1,1]) {
      rail(side*.225,.199,.05+end*.212,.046,.403,.048,-end*.115,0,side*.098);
    }
    rail(side*.235,.642,-.171,.048,.49,.049,-.125);
    rail(side*.248,.51,.212,.035,.16,.037,-.22);
    rail(side*.248,.586,.034,.054,.036,.411,.06);
  }
  if(compact)rail(0,.7,-.19,.43,.41,.026,-.085);
  else for(let i=-3;i<=3;i++) {
    const s=i/3;
    rail(s*.177,.7,-.207+.033*s*s,.042,.407,.023,-.085,-s*.24);
  }
  for(let i=-1;i<=1;i++) {
    const x=i*.17, bend=i*i*.018;
    rail(x,.516,-.19+bend,.179,.08,.035,-.1,-i*.22);
    rail(x,.896-bend*.65,-.224+bend,.179,.083,.039,-.08,-i*.22,-i*.129);
  }
  const g=mergeGeometries(pieces);
  for(const piece of pieces)piece.dispose();
  return g;
}

// Bake each seated outfit once. Collapse fine cloth stitching into larger
// colour-matched vertices, retaining finer resolution for eyes and faces.
function seatedShape(style,compact) {
  const actor=createPerson(style);
  posePerson(actor,{sitting:true});
  actor.updateMatrixWorld(true);
  const pos=[],rgb=[],triangles=[],counts=[],joints=[];
  const point=new T.Vector3();
  actor.traverseVisible(mesh=>{
    if(!mesh.isMesh)return;
    if(style!=='visitor' && mesh.name==='Thigh')return; // hidden by the folded tunic
    const {position:p,color:c}=mesh.geometry.attributes;
    const index=mesh.geometry.index.array, map=new Map(), ids=[];
    const face=mesh.name==='Portrait';
    for(let i=0;i<p.count;i++) {
      point.fromBufferAttribute(p,i);
      // A student leaves the backpack off when sitting in a plastic chair.
      if(style==='student' && mesh.name==='Torso' && point.z<-.124)point.z=-.124;
      const grid=compact ? (face ? .042 : .092) : face ? (point.z>.079 && Math.abs(point.y)<.07 ? .011 : .032) :
        mesh.name==='Forearm' ? .052 : .071;
      const r=c.getX(i),g=c.getY(i),b=c.getZ(i);
      const tag=[grid,Math.round(point.x/grid),Math.round(point.y/grid),Math.round(point.z/grid),
        Math.round(r*4),Math.round(g*4),Math.round(b*4)].join('/');
      let j=map.get(tag);
      point.applyMatrix4(mesh.matrixWorld);
      if(j===undefined) {
        j=counts.length;map.set(tag,j);
        joints.push(joint(mesh));counts.push(1);pos.push(point.x,point.y,point.z);rgb.push(r,g,b);
      } else {
        counts[j]++;
        pos[3*j]+=point.x;pos[3*j+1]+=point.y;pos[3*j+2]+=point.z;
      }
      ids.push(j);
    }
    const seen=new Set();
    for(let i=0;i<index.length;i+=3) {
      const a=ids[index[i]],b=ids[index[i+1]],c=ids[index[i+2]];
      if(a===b || b===c || a===c)continue;
      const lo=Math.min(a,b,c),hi=Math.max(a,b,c);
      const key=(lo*4096+a+b+c-lo-hi)*4096+hi;
      if(!seen.has(key))triangles.push(a,b,c);
      seen.add(key);
    }
  });
  actor.traverse(o=>o.geometry?.dispose());
  for(let i=0;i<pos.length;i++)pos[i]/=counts[Math.floor(i/3)];
  const g=new T.BufferGeometry();
  g.setAttribute('position',new T.Float32BufferAttribute(pos,3));
  g.setAttribute('color',new T.Float32BufferAttribute(rgb,3));
  g.setAttribute('jointId',new T.Float32BufferAttribute(joints,1));
  g.setIndex(triangles);
  g.computeVertexNormals();
  return g;
}

function batch(scene,name,g,paint,items) {
  const mesh=new T.InstancedMesh(g,paint,items.length);
  mesh.name=name;
  const matrix=new T.Matrix4(),size=new T.Vector3();
  items.forEach(({x,y,z,angle,colour,width=1,height=1},i)=>{
    matrix.makeRotationY(angle).scale(size.set(width,height,1)).setPosition(x,y,z);
    mesh.setMatrixAt(i,matrix);
    mesh.setColorAt(i,new T.Color(colour));
  });
  mesh.castShadow=mesh.receiveShadow=true;
  scene.add(mesh);return mesh;
}

export function addAudience(scene,seats,extras,register=()=>{},compact=false) {
  const tags=[],bodies=[];
  const chairs=[],people={student:[],usthad:[],shaikh:[],visitor:[]};
  const west=Math.PI/2,center=-51;
  const whites=[0xffffff,0xfff4e4,0xf1f7ff,0xf8f3ed,0xeff8f3];
  const blues=[0x2254ad,0x235bba,0x2251a2,0x2658b5];
  function place(x,z,style,onStage=false) {
    const i=chairs.length, y=onStage?1.12:0;
    const angle=onStage?west:-west;
    chairs.push({x,y,z,angle,colour:onStage?0xfffcf4:blues[i%4]});
    if(!style) {
      seats.push({x,y:y+1.19,z,yaw:west,label:'Stage chair'});
      return;
    }
    tags.push(register(style,x,y+1.45,z));
    const colour=style==='visitor'?[0xffdcaa,0xbaffdf,0xffbbc7,0xffffff][i%4]:whites[i%5];
    people[style].push({x,y,z,angle:angle+.082*Math.sin(i*13),colour,
      width:.97+.045*Math.cos(i*19),height:1+.036*Math.cos(i*7)});
  }
  // The 1.95 m row spacing leaves walking room in front of the guests'
  // feet. Separate collision strips leave the centre aisle open throughout.
  const rows=[
    ['.USSS.S.','.SS.USSS'],
    ['.SS.VS.S','S.SS.S..'],
    ['S..S.SS.','.USSS..V'],
    ['..SU.S..','..S.SSS.'],
    ['.S.SS.V.','.SS...SU'],
    ['.S..VS..','..S.S..S'],
    ['..SS..V.','..V..SS.']
  ];
  const guest={S:'student',U:'usthad',V:'visitor'};
  rows.forEach((blocks,row)=>{
    const x=-10+row*1.95;
    blocks.forEach((block,half)=>{
      const side=half?1:-1;
      for(let i=0;i<block.length;i++)place(x,center+side*(1.5+i*.772),guest[block[i]]);
      extras.push({x:x-.145,z:center+side*(1.5+3.5*.772),w:.88,d:7*.772+.54,minY:0,maxY:1.38});
    });
  });
  // The lectern and both ends of the raised platform stay clear.
  for(const side of [-1,1]) {
    const appointments=side<0?['shaikh','usthad','usthad','visitor','usthad','visitor']:
      ['shaikh','usthad','visitor','usthad','usthad'];
    const pitch=4.36/(appointments.length-1);
    appointments.forEach((outfit,i)=>place(-19.28,center+side*(1.26+i*pitch),outfit,true));
    extras.push({x:-19.23,z:center+side*3.48,w:.65,d:4.72,minY:1.12,maxY:2.54});
  }
  batch(scene,'Convocation chairs',chairShape(compact),new T.MeshLambertMaterial(),chairs);
  const cloth=crowdFabric(true);
  for(const [outfit,instances] of Object.entries(people)) {
    bodies.push(batch(scene,'Convocation • '+outfit,seatedShape(outfit,compact),cloth,instances));
  }
  return visible=>{
    for(const body of bodies)if(body)body.visible=visible;
    for(const tag of tags)if(tag)tag.visible=visible;
  };
}
