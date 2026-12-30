import * as T from 'three';

// Local coordinates of the original GLB's cabs and axles (CampusTour/vehicles.py).
// Front is +Z. rides.js supplies the same yaw and ground offset as for the cars.
const coach={radius:.447,track:1.20,axles:[2.419,-2.214],driver:[-.535,.965,3.12]};
const minibus={radius:.38,track:1.075,axles:[1.8585,-1.701],driver:[-.475,.792,2.20]};
const lorry={radius:.44,track:1.17,axles:[2.34,-2.13],driver:[-.475,.866,2.462]};
function chassis(spec){
  return spec.source.startsWith('School_bus')?coach:spec.source.startsWith('Minibus')?minibus:lorry;
}

// Batch the solid paint, glass and two axles separately. Retain the GLB's
// original triangles and material colours. Source buses share immutable
// geometries, so do not edit a source geometry in place when freeing a bus.
function batch(){
  const points=[],normals=[],colors=[];
  function add(g,i,color,cy=0,cz=0){
    const {position:p,normal:n}=g.attributes;
    points.push(p.getX(i),p.getY(i)-cy,p.getZ(i)-cz);
    normals.push(n.getX(i),n.getY(i),n.getZ(i));
    colors.push(color.r,color.g,color.b);
  }
  function part(g,color){
    const tint=new T.Color(color);
    for(const i of g.index.array)add(g,i,tint);
    g.dispose();
  }
  function finish(name,glass=false){
    const g=new T.BufferGeometry();
    g.setAttribute('position',new T.Float32BufferAttribute(points,3));
    g.setAttribute('normal',new T.Float32BufferAttribute(normals,3));
    g.setAttribute('color',new T.Float32BufferAttribute(colors,3));
    const material=new T.MeshLambertMaterial({vertexColors:true,transparent:glass,
      opacity:glass?.42:1,depthWrite:!glass,side:glass?T.FrontSide:T.DoubleSide});
    const mesh=new T.Mesh(g,material);mesh.name=name;mesh.receiveShadow=!glass;
    return mesh;
  }
  return {add,part,finish};
}

function separate(original,{radius,axles,track,driver}){
  const shell=batch(),glass=batch(),wheels=[batch(),batch()];
  original.traverse(node=>{
    if(!node.isMesh)return;
    const g=node.geometry,p=g.attributes.position,ids=g.index.array;
    const {name,color}=node.material;
    const glazed=name==='Fleet glass'||name==='Fleet screen';
    const metal=name==='Fleet rubber'||name==='Fleet steel'||name==='Fleet silver';
    for(let i=0;i<ids.length;i+=3){
      const axle=p.getZ(ids[i])>0?0:1;
      // Reject the long steel chassis, grille bars and loading bed even
      // when one of their corners happens to touch a wheel.
      let onWheel=metal;
      for(let j=i;onWheel&&j<i+3;j++){
        const k=ids[j];
        onWheel=Math.abs(p.getX(k))>track-.50*radius &&
          Math.hypot(p.getY(k)-radius,p.getZ(k)-axles[axle])<radius+.002;
      }
      const out=onWheel?wheels[axle]:glazed?glass:shell;
      for(let j=i;j<i+3;j++)out.add(g,ids[j],color,onWheel?radius:0,onWheel?axles[axle]:0);
    }
  });
  // Visible hub details rotate with the original tyres. Both wheels of
  // each axle share a single pivot and angular velocity.
  for(const axle of wheels)for(const sign of [-1,1])for(let i=0;i<6;i++){
    const spoke=new T.BoxGeometry(.012,radius*.075,radius*.29);
    spoke.translate(sign*(track+.071*radius),0,radius*.36);
    spoke.rotateX(i*Math.PI/3);axle.part(spoke,0xd6dddf);
  }
  const [x,y,z]=driver;
  shell.part(new T.BoxGeometry(.526,.137,.506).translate(x,y+.351,z+.067),0x35434a);
  shell.part(new T.BoxGeometry(.524,.72,.109).translate(x,y+.645,z-.15),0x35434a);
  const wheel=new T.TorusGeometry(.182,.022,6,16).rotateX(.49);
  shell.part(wheel.translate(x,y+.795,z+.473),0x24272c);
  shell.part(new T.BoxGeometry(.37,.039,.046).translate(x,y+.795,z+.473),0x485255);
  return [shell.finish('Bodywork'),glass.finish('Cab glass',true),
    wheels[0].finish('Front wheels'),wheels[1].finish('Rear wheels')];
}

const cache=new WeakMap();
export function transportBody(campus,spec){
  const original=campus.getObjectByName(spec.source);
  if(!original)return null;
  const layout=chassis(spec),key=original.children[0]?.geometry||original.geometry;
  if(!cache.has(key))cache.set(key,separate(original,layout));
  const [shell,glass,front,rear]=cache.get(key).map(mesh=>mesh.clone());
  // Replace the parked instance rather than leaving a second vehicle behind.
  original.removeFromParent();
  const body=new T.Group();body.name='Ride • '+spec.label;
  front.position.set(0,layout.radius,layout.axles[0]);
  rear.position.set(0,layout.radius,layout.axles[1]);
  body.add(shell,glass,front,rear);
  const disc=new T.CircleGeometry(1,22);
  const colors=new Float32Array(disc.attributes.position.count*4);
  colors[3]=.6;
  disc.setAttribute('color',new T.BufferAttribute(colors,4));
  const shade=new T.Mesh(disc,new T.MeshBasicMaterial({vertexColors:true,transparent:true,depthWrite:false}));
  shade.rotation.x=-Math.PI/2;shade.scale.set(spec.width*.68,spec.length*.65,1);
  shade.position.y=.012;shade.name='Contact shadow';body.add(shade);
  function roll(distance){
    front.rotation.x=rear.rotation.x=distance/layout.radius;
  }
  return {body,roll};
}

// posePerson has already bent the rider's legs into the seated pose.
export function transportRider(person,v){
  person.position.fromArray(chassis(v).driver);
  person.scale.setScalar(.973);
  person.rotation.set(0,0,0);
  person.traverse(part=>{
    if(part.name==='Sleeve')part.rotation.x=-.868;
    if(part.name==='Forearm')part.rotation.x=-.714;
  });
  return person;
}
