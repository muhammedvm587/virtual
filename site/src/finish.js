import * as T from 'three';

// Isolate finishes on cloned vehicles so a racing livery never changes the fleet.
export function finishVehicle(body,spec){
 const cache=new Map();
 body.traverse(mesh=>{
  if(!mesh.isMesh||!mesh.material.isMeshStandardMaterial)return;
  const src=mesh.material,name=src.name;
  if(!/^Fleet /.test(name))return;
  if(cache.has(src)){mesh.material=cache.get(src);return}
  let m=src.clone();
  if(/white|blue|teal|green|school|van/.test(name)){
   m=new T.MeshPhysicalMaterial();
   T.MeshStandardMaterial.prototype.copy.call(m,src);
   m.defines={STANDARD:'',PHYSICAL:''};
   m.metalness=.37;m.roughness=.27;m.clearcoat=.92;m.clearcoatRoughness=.12;
  }else if(/silver|steel|mirror/.test(name)){
   m.metalness=.7;m.roughness=name.endsWith('mirror')?.09:.24;
  }else if(/rubber|trim/.test(name)){
   m.metalness=.02;m.roughness=.81;
  }else if(/glass|screen/.test(name)){
   m.roughness=.09;m.metalness=.25;
  }
  cache.set(src,m);mesh.material=m;
 });
 if(spec.model)return;
 const bike=spec.type==='Bike';
 const rim=new T.InstancedMesh(new T.TorusGeometry(bike?.212:.179,.012,6,36),
  new T.MeshStandardMaterial({color:0xb6c0c6,metalness:.72,roughness:.23}),4);
 let i=0;
 for(const z of bike?[.66,-.66]:[1.297,-1.285])for(const side of [-1,1]){
  rim.setMatrixAt(i++,new T.Matrix4().makeRotationY(Math.PI/2).setPosition(side*(bike?.089:.92),bike?.294:.313,z));
 }
 body.add(rim);
 if(bike)return;
 // Satin grille slats, bumper trim, running lights and a recessed plate surround.
 const parts=[];
 for(let j=0;j<5;j++)parts.push([0,.315+j*.042,2.09,.78,.019,.028,0x24292d]);
 for(const side of [-1,1]){
  parts.push([side*.59,.648,2.093,.29,.018,.018,0xe4f4ff]);
  parts.push([side*.644,.415,-2.077,.21,.026,.015,0xaf1b18]);
 }
 parts.push([0,.475,-2.075,.5,.147,.022,0x181c20],[0,.475,-2.089,.45,.104,.01,0xe1e0d7]);
 for(let j=0;j<8;j++)parts.push([-.17+j*.048,.475,-2.097,.022,.049,.007,0x263134]);
 const trim=new T.InstancedMesh(new T.BoxGeometry(),new T.MeshStandardMaterial({roughness:.34,metalness:.26}),parts.length);
 parts.forEach(([x,y,z,w,h,d,color],i)=>{
  trim.setMatrixAt(i,new T.Matrix4().makeScale(w,h,d).setPosition(x,y,z));
  trim.setColorAt(i,new T.Color(color));
 });
 body.add(trim);
}
