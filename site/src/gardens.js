import * as T from 'three';
import {gardens} from './roads.js';

export function addGardens(scene,boxes,seats){
 const cubes=[],leaves=[];
 function box(x,y,z,w,h,d,tint,yaw=0){cubes.push([x,y,z,w,h,d,tint,yaw])}
 function solid(x,z,w,d,maxY){boxes.push({x,z,w,d,minY:0,maxY})}
 for(const g of gardens){
   const {x,z,left,right,near,far}=g;
   box((left+right)/2,-.055,(near+far)/2,right-left,.11,far-near,0x62874f);
   box(x,.008,(near+far)/2,3,.016,far-near,0xd4be99);
   box((left+right)/2,.007,z,right-left,.014,3.1,0xd4be99);
   for(const side of [-1,1]){
     const bx=x+side*3.5,bz=z+1.1;
     for(const dx of [-.85,.85]){
       box(bx+dx,.25,bz,.12,.5,.54,0x263e3d);
       seats.push({x:bx+dx*.63,y:1.19,z:bz,yaw:0,label:g.name+' bench'});
     }
     for(let i=-1;i<=1;i++)box(bx,.49,bz+i*.185,2.3,.08,.165,0xad6639);
     for(let i=0;i<3;i++)box(bx,.64+.15*i,bz+.26,2.3,.12,.08,0x975532);
     solid(bx,bz,2.3,.61,1.04);
     for(const offset of [-3.3,3.3]){
       const px=x+side*6,pz=z+offset;
       box(px,2.24,pz,.33,4.6,.33,0x836247);solid(px,pz,1.8,1.8,5);
       box(px,.18,pz,1.8,.36,1.8,0xe4dfce);
       box(px,.42,pz,1.65,.23,1.65,0x32644a);
       for(let i=0;i<9;i++){
         const a=i*2*Math.PI/9;
         leaves.push([px+Math.sin(a)*1.03,4.65+.25*Math.cos(i*4),pz+Math.cos(a)*1.03,
           .51,.21,1.61,[0x286243,0x4b8944,0x75a753][i%3],a]);
         box(px+.66*Math.sin(a),.59,pz+.66*Math.cos(a),.2,.16,.2,i%2?0xffae4c:0xee6369);
       }
     }
   }
   const c=document.createElement('canvas');c.width=768;c.height=144;
   const ctx=c.getContext('2d');ctx.fillStyle='#123c40';ctx.fillRect(0,0,768,144);
   ctx.fillStyle='#ffdb99';ctx.font='bold 64px Arial';ctx.textAlign='center';
   ctx.fillText(g.name.toUpperCase(),384,94);
   const map=new T.CanvasTexture(c);map.colorSpace=T.SRGBColorSpace;
   const sign=new T.Mesh(new T.PlaneGeometry(4.8,.9),new T.MeshBasicMaterial({map}));
   sign.position.set(x-3.9,1.64,z-2.7);scene.add(sign);
   for(const dx of [-2,2])box(x-3.9+dx,.76,z-2.7,.09,1.52,.09,0x283e39);
   solid(x-3.9,z-2.7,4.8,.14,2.1);
 }
 for(const [items,geometry] of [[cubes,new T.BoxGeometry()],[leaves,new T.SphereGeometry(1,8,5)]]){
   const mesh=new T.InstancedMesh(geometry,new T.MeshLambertMaterial(),items.length);
   const obj=new T.Object3D();
   items.forEach(([x,y,z,w,h,d,color,yaw=0],i)=>{
     obj.position.set(x,y,z);obj.rotation.set(items===leaves?.23:0,yaw,0,'YXZ');
     obj.scale.set(w,h,d);obj.updateMatrix();mesh.setMatrixAt(i,obj.matrix);mesh.setColorAt(i,new T.Color(color));
   });
   mesh.castShadow=mesh.receiveShadow=true;scene.add(mesh);
 }
}

