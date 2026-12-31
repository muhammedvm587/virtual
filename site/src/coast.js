import * as T from 'three';
import {sign} from './districts.js';
import {roads,houses,ground} from './coast-plan.js';

// Batch the mapped walls, roof polygons and street surfaces into a single mesh.
export function buildNeighbourhood(scene){
 const positions=[],colors=[],color=new T.Color();
 function triangle(a,b,c,tint){
  positions.push(...a,...b,...c);
  color.setHex(tint);for(let j=0;j<3;j++)colors.push(color.r,color.g,color.b);
 }
 function face(poly,y,tint){
  const pts=poly.map(([x,z])=>new T.Vector2(x,z));
  const vertices=poly.map(([x,z])=>[x,y,z]);
  for(const [a,b,c] of T.ShapeUtils.triangulateShape(pts,[]))triangle(vertices[a],vertices[c],vertices[b],tint);
 }
 face([[-750,-750],[750,-750],[750,750],[-750,750]],-.12,0x7c995c);
 face(ground,.009,0xb79769);
 // Subtle contact shading along the base of each wall.

 for(const [id,poly] of houses){
  const h=id===1101524509?13.4:poly.length>7?6.6:3.6;
  face(poly,h,0xb4afa1);
  for(let i=0;i<poly.length;i++){
   const [x,z]=poly[i],[u,v]=poly[(i+1)%poly.length];
   const wall=(low,high,tint)=>{
    const a=[x,low,z],b=[u,low,v],c=[u,high,v],d=[x,high,z];
    triangle(a,b,c,tint);triangle(a,c,d,tint);
   };
   const length=Math.hypot(u-x,v-z)||1;
   const dx=(v-z)*.65/length,dz=(x-u)*.65/length;
   face([[x-dx,z-dz],[u-dx,v-dz],[u+dx,v+dz],[x+dx,z+dz]],.013,0x52663f);
   if(id===1101524509&&length>6){
    const count=Math.floor(length/3.6);
    for(let level=0;level<4;level++)for(let j=0;j<count;j++){
     const point=(k,y)=>[x+(u-x)*(j+k)/count+dx*.04,y+3.22*level,z+(v-z)*(j+k)/count+dz*.04];
     for(const shift of [-1,1]){
      const q=(k,y)=>{const p=point(k,y);p[0]+=dx*(shift*.09-.04);p[2]+=dz*(shift*.09-.04);return p};
      const a=q(.16,1.02),b=q(.84,1.02),c=q(.84,2.45),d=q(.16,2.45);
      triangle(a,b,c,0x433838);triangle(a,c,d,0x433838);
      const e=q(0,2.61),f=q(1,2.61),g=q(1,2.84),m=q(0,2.84);
      triangle(e,f,g,0xf9edd9);triangle(e,g,m,0xf9edd9);
     }
    }
   }
   wall(-.14,.32,0x827468);wall(.32,h-.22,0xe1d9c0);wall(h-.22,h,0xf4ebd8);
  }
 }
 for(const line of roads)for(let i=1;i<line.length;i++){
  const [x,z]=line[i-1],[u,v]=line[i],len=Math.hypot(u-x,v-z);
  const nx=(v-z)/len,nz=(x-u)/len;
  for(const [r,y,tint] of [[4.45,.019,0xa68c72],[4,.045,0x575b5c]]){
   face([[x+nx*r,z+nz*r],[u+nx*r,v+nz*r],[u-nx*r,v-nz*r],[x-nx*r,z-nz*r]],y,tint);
   for(const [a,b] of [[x,z],[u,v]])face(Array.from({length:16},(_,j)=>[a+r*Math.cos(j*Math.PI/8),b+r*Math.sin(j*Math.PI/8)]),y,tint);
  }
 }
 // The two storefronts are oriented towards the lanes from the recording.
 function storefront(name,cx,cz,angle,cp){
  const group=new T.Group();scene.add(group);
  group.position.set(cx,0,cz);group.rotation.y=angle;
  const cos=Math.cos(angle),sin=Math.sin(angle);
  const at=(x,y,z)=>[cx+x*cos+z*sin,y,cz-x*sin+z*cos];
  function panel(x,y,z,w,h,tint,slope=0){
   const a=at(x-w/2,y,z),b=at(x+w/2,y,z),c=at(x+w/2,y+h,z+slope),d=at(x-w/2,y+h,z+slope);
   triangle(a,b,c,tint);triangle(a,c,d,tint);
  }
  panel(0,.1,.03,6,2.7,0x604939);
  panel(0,.16,.06,3,2.3,0x281f1b);
  for(const side of [-1,1]){
   panel(side*2.25,.12,.07,1.46,2.48,cp?0x68898d:0x9b3730);
   for(let i=0;i<16;i++)panel(side*2.25,.18+i*.15,.09,1.38,.025,0x41464b);
  }
  for(let i=0;i<10;i++)for(let j=0;j<3;j++)
   panel(-1.26+i*.28,1.1+j*.34,.1,.21,.26,[0xf4a338,0xa73e33,0x80a960,0xf6d766][(i+j*3)%4]);
  panel(0,.12,.16,3.06,.87,0x725444);panel(0,1,.18,3.2,.085,0xeadac0);
  for(let i=0;i<32;i++)panel(-3.1+i*.2,2.35,1.28,.205,.49,cp?(i%2?0xb04a40:0x9c3438):0x554539,-1.27);
  if(cp)panel(0,2.13,1.29,6.4,.23,0xc33830);
  sign(group,0,3.14,.12,0,5.9,.79,name);
 }
 storefront('CP Store',50.02,15.5,Math.PI/2,true);
 storefront('Life Line Mart',9.94,113.5,-Math.PI/2+.153,false);
 sign(scene,-83,10.1,133.75,Math.PI+.136,16,1.85,'Seethi Sahib School');
 const g=new T.BufferGeometry();
 g.setAttribute('position',new T.Float32BufferAttribute(positions,3));
 g.setAttribute('color',new T.Float32BufferAttribute(colors,3));g.computeVertexNormals();
 const mesh=new T.Mesh(g,new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide}));
 mesh.name='Kundamkuzhi | OpenStreetMap';scene.add(mesh);
}
