import * as T from 'three';
import {boulevard,coastLamps,beachGroves,beachSignPosts} from './coast-plan.js';

function sign(parent,text,x,y,z,w,angle=0,bg='#064551'){
 const c=document.createElement('canvas');c.width=768;c.height=128;
 const ctx=c.getContext('2d');ctx.fillStyle=bg;ctx.fillRect(0,0,768,128);
 ctx.strokeStyle='#ffe2a6';ctx.lineWidth=4;ctx.strokeRect(6,6,756,116);
 ctx.font='bold 63px Arial';ctx.textAlign='center';ctx.fillStyle='#fff8df';ctx.fillText(text,384,87,715);
 const map=new T.CanvasTexture(c);map.colorSpace=T.SRGBColorSpace;
 const m=new T.Mesh(new T.PlaneGeometry(w,w/6),new T.MeshBasicMaterial({map}));
 m.position.set(x,y,z);m.rotation.y=angle;parent.add(m);
}
function batch(parent){
 const list=[];
 return {put(x,y,z,w,h,d,color,yaw=0,roll=0){list.push([x,y,z,w,h,d,color,yaw,roll])},
 finish(geo=new T.BoxGeometry(),lit=true){
   const mesh=new T.InstancedMesh(geo,lit?new T.MeshLambertMaterial():new T.MeshBasicMaterial(),list.length);
   const pose=new T.Object3D();
   list.forEach(([x,y,z,w,h,d,col,yaw,roll],i)=>{
     pose.position.set(x,y,z);pose.scale.set(w,h,d);pose.rotation.set(0,yaw,roll,'YXZ');
     pose.updateMatrix();mesh.setMatrixAt(i,pose.matrix);mesh.setColorAt(i,new T.Color(col));
   });
   mesh.receiveShadow=true;parent.add(mesh);
 }};
}

function streets(group){
 const asphalt=batch(group),lines=batch(group),lamps=batch(group),bulbs=batch(group);
 let next=0;
 function road(points,h){
   let length=0;next=0;
   for(let i=1;i<points.length;i++){
     const [x,z]=points[i-1],[u,v]=points[i];
     const d=Math.hypot(u-x,v-z),s=(u-x)/d,c=(v-z)/d,a=Math.atan2(s,c);
     const X=(x+u)/2,Z=(z+v)/2;
     asphalt.put(X,h,Z,24,.045,d+1,0x38454c,a);
     if(Z<75)continue;
     for(const side of [-1,1]){
       lines.put(X+c*side*11.7,h+.028,Z-s*side*11.7,.14,.01,d+.28,0xfff6dc,a);
       asphalt.put(X+c*side*12.75,h-.014,Z-s*side*12.75,1.52,.034,d+1,0xbda582,a);
     }
     for(;next<length+d;next+=5){
       const k=next-length;
       lines.put(x+k*s,h+.032,z+k*c,.17,.01,2.5,0xffca58,a);
     }
     length+=d;
   }
 }
 asphalt.put(0,.03,61,120,.045,24,0x38454c);
 for(let x=-46;x<48;x+=5){
   if(Math.abs(x-18)<13)continue;
   lines.put(x,.061,61,2.5,.01,.17,0xffca58);
   for(const z of [49.3,72.7])lines.put(x,.06,z,5,.01,.15,0xfff6dc);
 }
 road(boulevard,.022);road([[18,73],[18,140]],.025);
 for(const [px,pz,a] of coastLamps){
   const c=Math.cos(a),s=Math.sin(a);
   lamps.put(px,2.8,pz,.12,5.6,.12,0x233948);
   lamps.put(px-c*.55,5.6,pz+s*.55,1.25,.12,.21,0x233948,a);
   bulbs.put(px-c,5.49,pz+s,.68,.14,.35,0xffecb0,a);
 }
 asphalt.finish();lines.finish();lamps.finish();bulbs.finish(undefined,false);
 for(const x of [-60,18,60]){
   sign(group,x===18?'BEACH   •   DIRECT':'COAST LOOP   ↑',x+15,2.6,77,5,Math.PI);
   const post=new T.Mesh(new T.BoxGeometry(.13,2.45,.14),new T.MeshLambertMaterial({color:0x253c43}));
   post.position.set(x+15,1.2,77.1);group.add(post);
 }
}

function market(group,extras){
 const building=batch(group),fruit=batch(group);
 const box=(x,y,z,w,h,d,c,solid=false)=>{
   building.put(x,y,z,w,h,d,c);
   if(solid)extras.push({x,z,w,d,minY:y-h/2,maxY:y+h/2});
 };
 box(-20,.012,133,17,.024,11,0xe7c598);
 box(-20,2,127.55,17,4,.18,0xffe1b2,true);
 box(-20,4.12,133.4,18,.32,12.5,0x184850);
 for(const side of [-1,1]){
   box(-20+side*8.4,2,133,.2,4,11,0xe2b37e,true);
   box(-20+side*5.15,1.8,138.35,6.8,3.6,.15,0x558789,true);
   for(const y of [.26,3.48])box(-20+side*5.15,y,138.45,6.8,.22,.16,0x183b3d);
   for(let j=0;j<3;j++)box(-20+side*(1.8+j*3.25),1.86,138.48,.14,3.6,.14,0x183b3d);
 }
 for(let i=0;i<24;i++){
   const x=-28.625+i*.75,col=i%2?0xffeed2:0xd15236;
   box(x,3.57,139.58,.75,.12,2.4,col);box(x,3.36,140.73,.75,.39,.13,col);
 }
 sign(group,'COAST MARKET',-20,4.31,139.73,8.6,0);
 sign(group,'FRUIT   •   JUICE   •   SNACKS',-20,3.02,127.72,7,0,'#a53820');
 for(const x of [-25,-20,-15]){
   box(x,.89,128.46,4,1.78,.94,0x744631,true);
   for(let j=0;j<3;j++){
     box(x,.71+j*.51,128.98,4.06,.08,.15,0xeabf81);
     for(let k=0;k<12;k++)box(x-1.82+k*.33,.97+j*.51,128.86,.245,.38,.34,[0xdf5c42,0xf2bc42,0x70ac95,0x245c70][(j+k)%4]);
   }
 }
 for(const x of [-24.1,-15.9])for(const z of [133,138.55]){
   box(x,.47,z,4,.94,1.54,0x8c532d,true);
   for(let i=0;i<4;i++){
     const cx=x-1.5+i;
     box(cx,.99,z,.94,.16,1.45,0xdaa76b);
     for(let j=0;j<12;j++)fruit.put(cx+(j%3-1)*.28,1.16+(j%2)*.04,z+(Math.floor(j/3)-1.5)*.31,.146,.16,.146,[0xd93724,0x8fb83c,0xffa22d,0x723061][i]);
   }
 }
 for(const x of [-25,-20,-15])box(x,3.92,133,2,.09,.42,0xfff6ba);
 building.finish();fruit.finish(new T.IcosahedronGeometry(1,0));
}

export function createCoast(scene,extras,seats){
 const group=new T.Group();group.name='Coast road and beach';scene.add(group);
 streets(group);market(group,extras);
 for(const [x,z] of [...coastLamps,[-45,77.1],[33,77.1],[75,77.1]])
   extras.push({x,z,w:.16,d:.16,minY:0,maxY:2.5});
 const resort=new T.Group();
 group.add(resort);
 const boxes=batch(resort),palms=batch(resort),shade=batch(resort);
 boxes.put(0,-.045,169,350,.09,21,0xf1d293);
 boxes.put(0,-.22,116,332,.38,132,0x7a9c58);
 for(const {i,x,z,px,pz} of beachGroves){
   boxes.put(x,2.54,z,.32,5.14,.32,0x93613e);
   extras.push({x,z,w:.35,d:.35,minY:0,maxY:5});
   for(let j=0;j<9;j++){
     const a=j*Math.PI*2/9;
     palms.put(x+Math.sin(a)*1.41,5.05+.34*Math.sin(3*j),z+Math.cos(a)*1.41,.61,.22,1.99,
       [0x176249,0x459c50,0x67a456][j%3],a);
   }
   if(i%2===0){
     extras.push({x:px,z:pz,w:.12,d:.12,minY:0,maxY:2.45});
     boxes.put(px,1.2,pz,.075,2.45,.075,0xb78756);
     shade.put(px,2.45,pz,1.7,.68,1.7,[0x009c9e,0xf07546,0xffb234][Math.abs(i)%3]);
     boxes.put(px,.36,pz+1,2.3,.16,.57,0xfef4cb);
     for(const side of [-1,1]){
       boxes.put(px+side*.92,.18,pz+1,.14,.38,.55,0x804432);
       seats.push({x:px+side*.54,z:pz+1,y:1.14,yaw:Math.PI,label:'Beach seat'});
     }
     extras.push({x:px,z:pz+1,w:2.3,d:.57,minY:0,maxY:.47});
   }
 }
 for(let i=0;i<43;i++)boxes.put(0,.295,178.02+i*.435,3.6,.125,.415,i%2?0x9f6947:0xbd875c);
 for(const side of [-1,1])for(let i=0;i<4;i++){
   boxes.put(1.72*side,.25,178+i*2.7,.18,1.65,.18,0x62361d);
   boxes.put(1.72*side,1.1,178+i*2.7,.21,.16,.21,0xffefd3);
 }
 for(let i=0;i<3;i++)boxes.put(0,.04+i*.1,177.15+i*.29,3.6,.1,.29,0xcb9b73);
 sign(group,'SUNSET BEACH',-30.8,2,175,5.5,Math.PI);
 for(const x of beachSignPosts){
   boxes.put(x,.83,175,.12,1.9,.12,0x754929);
   extras.push({x,z:175,w:.13,d:.13,minY:0,maxY:2});
 }
 // Flush parking stripes on the sand. Leave the central pier steps accessible.
 for(const side of [-1,1]){
   for(let i=0;i<5;i++)boxes.put(side*(5+i*4.5),.01,172,.12,.013,9.5,0xfff6dc);
   boxes.put(side*14,.01,176.75,18,.013,.12,0xfff6dc);
 }
 sign(resort,'BOAT RIDES   ↑',0,4.7,177.8,5.8,Math.PI);
 for(const x of [-1.72,1.72])boxes.put(x,2.2,177.8,.14,4.4,.14,0x62361d);
 for(const x of [-81,81])for(let z=185;z<267;z+=9)boxes.put(x,.22,z,.48,.62,.48,0xff7434);
 for(let i=-8;i<=8;i++)boxes.put(i*10,.22,265,.48,.62,.48,0xff7434);
 boxes.finish();palms.finish(new T.SphereGeometry(1,7,4));shade.finish(new T.ConeGeometry(1,1,10));
 const uniforms={phase:{value:0},dark:{value:0}};
 const sea=new T.Mesh(new T.PlaneGeometry(610,335,135,96),new T.ShaderMaterial({
   uniforms,side:T.DoubleSide,
   vertexShader:`uniform float phase;varying vec2 p;
     void main(){
       vec3 q=position;
       p=vec2(q.x,167.5-q.y);
       q.z+=smoothstep(0.,9.,p.y)*(.075*sin(.84*p.y+phase)+.055*sin(.63*p.x+.3*p.y-phase));
       gl_Position=projectionMatrix*modelViewMatrix*vec4(q,1.);
     }`,
   fragmentShader:`uniform float phase;uniform float dark;varying vec2 p;
     void main(){
       float swell=sin(p.x*.43+phase)*.42+sin(p.x*.75-p.y*.6-phase)*.23;
       float wave=sin(p.y*2.1+swell+phase*1.6);
       vec3 water=mix(vec3(.035,.63,.52),vec3(.007,.104,.235),smoothstep(.0,37.,p.y));
       float foam=(1.-smoothstep(.5,4.,p.y))*(.3+.6*smoothstep(.4,.98,wave));
       float shine=pow(max(0.,sin(p.y*6.+swell*6.+phase)*cos(p.x*1.46+phase*.8)),12.);
       water=mix(water,vec3(.91,.98,.94),foam)+vec3(.47,.49,.42)*shine;
       water=mix(water,vec3(.6,.77,.88),smoothstep(82.,235.,p.y));
       gl_FragColor=vec4(water*mix(1.,.075,dark),1.);
       #include <colorspace_fragment>
     }`
 }));
 sea.rotation.x=-Math.PI/2;sea.position.set(0,.003,346.5);resort.add(sea);
 let last=0;
 return (time,z,night)=>{
   group.visible=z>5;
   resort.visible=z>63;
   uniforms.dark.value=night;
   if(z<100||time-last<40)return false;
   last=time;uniforms.phase.value=time*.0016;return true;
 };
}

export function boatBody(v){
 const root=new T.Group(),trim=batch(root);
 const hull=new T.Shape();
 hull.moveTo(-1.02,-2.36);hull.lineTo(1.02,-2.36);hull.lineTo(1.02,.46);
 hull.quadraticCurveTo(.92,1.88,0,2.52);hull.quadraticCurveTo(-.92,1.88,-1.02,.46);hull.closePath();
 for(const [y,h,color,scale] of [[-.29,.68,v.paint,1],[.39,.1,0xf5ebcc,1.016],[.49,.055,0xdeaf79,.88]]){
   const g=new T.ExtrudeGeometry(hull,{depth:h,bevelEnabled:false,curveSegments:7});
   g.rotateX(Math.PI/2);g.translate(0,h,0);
   const mesh=new T.Mesh(g,new T.MeshStandardMaterial({color,roughness:.34}));
   mesh.scale.set(scale,1,scale);mesh.position.y=y;root.add(mesh);
 }
 for(const x of [-1,1])trim.put(x,.63,-.86,.09,.32,2.94,v.paint);
 for(const z of [-1.54,-.5])trim.put(0,.69,z,1.64,.25,.48,0xf6f2dd);
 trim.put(0,.8,.47,1.33,.56,.38,0x15465c);
 trim.put(0,1.19,.63,1.48,.37,.075,0x7aa1ac);
 trim.put(0,.5,-2.44,.55,.94,.43,0x212e36);
 trim.finish();
 const spray=new T.BufferGeometry();
 spray.setAttribute('position',new T.Float32BufferAttribute([-1,2.4,0,-2.35,-2.4,0,-.45,2.4,0,.45,2.4,0,2.35,-2.4,0,1,2.4,0],3));
 const wake=new T.Mesh(spray,new T.MeshBasicMaterial({color:0xe0ffff,side:T.DoubleSide,transparent:true,opacity:0,depthWrite:false}));
 wake.rotation.x=-Math.PI/2;wake.position.set(0,.1,-4.68);root.add(wake);
 root.userData.wake=wake;
 return root;
}

