import * as T from 'three';
import {pondBounds,pondGarden,pondEntry,stepSurface} from './pond-layout.js';
export {pondBounds};

// The marked plan puts the red tea court between the road and the long
// purple building. Keep the furniture local to the tea court when moving it.
export const teaOrigin = {x:-6.9,z:9.1};
export function atCounter({x,z,floor,seated,air}){
  const u=x-teaOrigin.x,v=z-teaOrigin.z;
  return !seated && !air && floor<.3 && u>=22.05 && u<=33.55 && v>=-16.8 && v<=-14.08;
}
const teaView=(x,z,yaw,pitch)=>({x:x+teaOrigin.x,z:z+teaOrigin.z,yaw,pitch,floor:.055});
export const masjidX=33.4;
export const destinations = {
  5: {x:masjidX,z:6.55,yaw:Math.PI,pitch:.275},
  17: teaView(18.31,-20.06,-1.796,.125),
  23: teaView(27.75,-16.62,Math.PI,-.008),
  24: {x:pondEntry.x,z:11.8,yaw:Math.PI,pitch:-.27,floor:pondGarden.height}
};

export function districtAt(x,z) {
  if(x>=pondGarden.west && x<pondGarden.east && z>=9.4 && z<37)return 24;
  if (Math.abs(x-masjidX)<=13 && (z>9.4 || (z>=5.6 && Math.abs(x-masjidX)<4))) return 5;
  const u=x-teaOrigin.x,v=z-teaOrigin.z;
  if (u>21 && u<34.7 && v>-17 && v<-10.4) return 23;
  if (u>11.7 && u<41.75 && v>=-24.8 && v<=-10.7) return 17;
  return 0;
}

const teal=0x0a5050, timber=0x7f472e, honey=0xc88c55, ivory=0xfff3cf;
const brass=0xe0b865, slate=0x344746, glow=0xffe7a6;
const greenery=[0x3a783f,0x569442,0x84a945,0x255d40];

export function sign(parent,x,y,z,yaw,w,h,text,sub='') {
  const canvas=document.createElement('canvas');
  canvas.width=1024; canvas.height=Math.round(1024*h/w);
  const ctx=canvas.getContext('2d'), height=canvas.height;
  ctx.fillStyle='#0b4243';ctx.fillRect(0,0,1024,height);
  ctx.strokeStyle='#ecc17b';ctx.lineWidth=4;
  ctx.strokeRect(10,10,1004,height-20);
  ctx.textAlign='center';ctx.textBaseline='middle';
  ctx.fillStyle='#fff6de';
  ctx.font='bold '+Math.round(height*(sub ? .43 : .52))+'px Georgia';
  ctx.fillText(text,512,height*(sub ? .38 : .52),944);
  if (sub) {
    ctx.fillStyle='#ffe0a1';ctx.font='bold '+Math.round(height*.17)+'px Arial';
    ctx.fillText(sub,512,height*.76,920);
  }
  const map=new T.CanvasTexture(canvas);map.colorSpace=T.SRGBColorSpace;
  const mesh=new T.Mesh(new T.PlaneGeometry(w,h),new T.MeshBasicMaterial({map}));
  mesh.position.set(x,y,z);mesh.rotation.y=yaw;mesh.name=text;parent.add(mesh);
}

// Batch the tiny objects per building so phones can cull them together.
export function builder(group,extras,lamps) {
  const bins=new Map();
  function part(type,x,y,z,w,h,d,color,angle=0) {
    if(!bins.has(type))bins.set(type,[]);
    bins.get(type).push({x,y,z,w,h,d,color,angle});
  }
  function solid(x,z,w,d,minY=0,maxY=3.8) {extras.push({x,z,w,d,minY,maxY});}
  function box(x,y,z,w,h,d,color,block=false,angle=0) {
    part('box',x,y,z,w,h,d,color,angle);
    if(block)solid(x,z,w,d,y-h/2,y+h/2);
  }
  function lamp(x,y,z,w,h,d) {part('lamp',x,y,z,w,h,d,glow);}
  function pot(x,z,base=0,scale=1) {
    const s=scale;
    part('pot',x,base+.3*s,z,.76*s,.6*s,.76*s,0xa85337);
    part('rim',x,base+.57*s,z,.84*s,.09*s,.84*s,0xde9160);
    for(let i=0;i<8;i++){
      const a=2.4*i, r=(i%3)*.14*s;
      part('leaf',x+r*Math.cos(a),base+(.74+.31/(1+i))*s,z+r*Math.sin(a),.23*s,.52*s,.28*s,
        greenery[i%4],.93*Math.cos(a));
    }
    solid(x,z,.6*s,.6*s);
  }
  function finish() {
    for(const [kind,items] of bins){
      const geometry=kind==='leaf' ? new T.IcosahedronGeometry(1,0)
        : kind==='pot' ? new T.CylinderGeometry(.50,.34,1,12)
        : kind==='rim' ? new T.CylinderGeometry(.5,.5,1,12)
        : kind==='bulb' ? new T.SphereGeometry(.5,8,6)
        : new T.BoxGeometry();
      const lit=kind==='lamp' || kind==='bulb';
      const material=lit ? new T.MeshBasicMaterial() : new T.MeshLambertMaterial();
      const batch=new T.InstancedMesh(geometry,material,items.length);
      const m=new T.Matrix4(),v=new T.Vector3(),color=new T.Color();
      items.forEach(({x,y,z,w,h,d,color:c,angle},i)=>{
        if(kind==='wire')m.makeRotationX(angle);
        else m.makeRotationZ(angle);
        m.scale(v.set(w,h,d)).setPosition(x,y,z);
        batch.setMatrixAt(i,m);batch.setColorAt(i,color.set(c));
      });
      if(lit) lamps.push(material);
      batch.name=group.name+' / '+kind;
      batch.castShadow=batch.receiveShadow=!lit;
      group.add(batch);
    }
  }
  return {box,solid,lamp,pot,part,finish};
}

// A true opening through the terrain gives the steps room to descend.
export function groundWithPond(){
  const {west,east,front,back}=pondBounds;
  const field=new T.Shape();
  field.moveTo(-230,-230);field.lineTo(-230,230);field.lineTo(230,230);
  field.lineTo(230,-230);field.closePath();
  const hole=new T.Path();
  hole.moveTo(west,-back);hole.lineTo(east,-back);hole.lineTo(east,-front);
  hole.lineTo(west,-front);hole.closePath();field.holes.push(hole);
  return new T.ShapeGeometry(field);
}

// A shallow rippled surface remains visible in the standalone GLB. The game
// uses the same texture under its live reflection.
function pondSurface(){
  const {west,east,front,back,level}=pondBounds;
  const canvas=document.createElement('canvas');
  canvas.width=960;canvas.height=640;
  const ctx=canvas.getContext('2d'),pixels=ctx.createImageData(canvas.width,canvas.height);
  for(let j=0;j<canvas.height;j++)for(let i=0;i<canvas.width;i++){
    const u=i/canvas.width,v=j/canvas.height;
    const edge=Math.min(1,Math.min(u,1-u)*23,Math.min(v,1-v)*15);
    const wave=Math.sin(i*.081+j*.51+Math.sin(i*.06)*2.1)+Math.sin(i*.183-j*.66)+
      .54*Math.cos(i*.5-j*1.35+Math.sin(j*.022)*2.6);
    const k=.42+.49*edge+.074*Math.sin(4*u+6*v)+.06*Math.sin(u*18+v*11)+.043*wave;
    const o=(j*canvas.width+i)*4;
    pixels.data[o]=35*k;pixels.data[o+1]=112*k;pixels.data[o+2]=118*k;
    pixels.data[o+3]=255;
  }
  ctx.putImageData(pixels,0,0);
  const tex=new T.CanvasTexture(canvas);tex.colorSpace=T.SRGBColorSpace;tex.anisotropy=4;
  const water=new T.Mesh(new T.PlaneGeometry(east-west+.04,back-front+.04),
    new T.MeshBasicMaterial({map:tex,name:'Pond / deep green water'}));
  water.level=level;
  water.name='Pond / water';water.rotation.x=-Math.PI/2;
  water.position.set((west+east)/2,level,(back+front)/2);
  return water;
}

function pond(scene,extras,lamps){
  const group=new T.Group();group.name='Masjid pond';scene.add(group);
  const {box,solid,lamp,part,finish}=builder(group,extras,lamps);
  const {west,east,front,back,level}=pondBounds;
  const water=pondSurface();group.add(water);
  let state=241;
  const random=()=>((state=state*16807%2147483647)/2147483647);
  const pick=list=>list[Math.floor(random()*list.length)];
  const stone=[0x9b543d,0x874734,0xa65a40,0x944936,0x8d4a37,0xb1684c,0x804033];
  const rock=[0xbcb6a4,0xaaa698,0xb4b3a9,0xbfbcae,0xc8c0b0];
  // Four strips of paving leave the well open all the way to the water.
  function paving(x0,x1,z0,z1){
    const nx=Math.ceil((x1-x0)/.86),nz=Math.ceil((z1-z0)/.72);
    const w=(x1-x0)/nx,d=(z1-z0)/nz;
    box((x0+x1)/2,-.081,(z0+z1)/2,x1-x0,.222,z1-z0,0x817765);
    for(let i=0;i<nx;i++)for(let j=0;j<nz;j++)
      box(x0+(i+.5)*w,.041,z0+(j+.5)*d,w-.014,.028,d-.014,pick(rock));
  }
  const garden=pondGarden;
  paving(garden.west,garden.east,garden.front,front-.37);
  paving(garden.west,garden.east,back+.37,garden.back);
  paving(garden.west,west-.37,front-.37,back+.37);
  paving(east+.37,garden.east,front-.37,back+.37);
  // Staggered courses of laterite get darker at the waterline.
  function bank(side,x,z,length,height){
    const place=(offset,y,depth,w,h,d,color)=>{
      if(side)box(x+depth,y,z+offset,d,h,w,color);
      else box(x+offset,y,z+depth,w,h,d,color);
    };
    const base=level-.04;
    place(0,(height+base)/2,0,length,height-base,.316,0x5b3a2e);
    const rows=Math.round((height-base)/.198),step=(height-base)/rows;
    const run=length/Math.round(length/.50);
    for(let j=0;j<rows;j++){
      const y=base+(j+.5)*step;
      for(let i=0;i<Math.round(length/run)+(j%2);i++){
        const a=Math.max(0,(i-(j%2)*.5)*run),b=Math.min(length,(i+1-(j%2)*.5)*run);
        const tint=new T.Color(pick(stone)).multiplyScalar(.32+.67*Math.min(1,(y-base)/1.65));
        place((a+b-length)/2,y,0,b-a-.012,step-.013,.359+.018*random(),tint);
      }
    }
    const n=Math.round(length/.91);
    for(let i=0;i<n;i++)place(((i+.5)/n-.5)*length,height+.053,0,length/n-.01,.106,.429,pick(rock));
  }
  const {x:centre,halfWidth,steps,run,swimFloor}=pondEntry;
  const left=centre-halfWidth,right=centre+halfWidth;
  bank(false,(west-.38+left)/2,front-.19,left-west+.38,.58);
  bank(false,(east+.38+right)/2,front-.19,east+.38-right,.58);
  bank(false,(west+east)/2,back+.19,east-west+.76,1.02);
  for(const x of [west-.19,east+.19])bank(true,x,(front+back)/2,back-front,.797);

  // Stone treads continue into the pool. Brass nosings mark each edge.
  box(centre,garden.height-.14,front-.19,halfWidth*2,.28,.38,0xb7ab92);
  const bottom=swimFloor-.25;
  for(let i=0;i<steps;i++){
    const z=front+(i+.5)*run,top=stepSurface(z);
    box(centre,(top+bottom-.065)/2,z,halfWidth*2,top-bottom-.065,run,0x705443);
    box(centre,top-.0325,z,halfWidth*2,.065,run+.005,pick(rock));
    box(centre,top+.002,z+run*.35,halfWidth*2-.14,.005,.029,brass);
    for(const x of [left+.055,right-.055])box(x,top+.067,z,.11,.134,run,slate);
  }
  for(const s of [-1,1]){
    const post=centre+s*(halfWidth+.23),rail=centre+s*(halfWidth-.055),z=front-.19;
    // Matching laterite piers with ivory cornices and caged lanterns.
    box(post,.84,z,.46,1.58,.46,0x884832,true);
    for(const [y,w,h,color] of [[.16,.54,.21,slate],[.30,.52,.07,brass],[1.51,.51,.06,brass],
        [1.60,.58,.12,ivory],[1.71,.36,.10,teal],[2.18,.41,.075,teal],[2.25,.23,.065,brass]]){
      box(post,y,z,w,h,w,color);
    }
    lamp(post,1.97,z,.26,.35,.26);
    for(const dx of [-.145,.145])for(const dz of [-.145,.145])
      box(post+dx,1.96,z+dz,.031,.4,.031,teal);
    // Both gate leaves are swung inward along the rails.
    const a=z+.05,b=z+1.32;
    for(const y of [.28,.45,1.01])box(rail,y,(a+b)/2,.066,.064,b-a,teal);
    for(let j=0;j<=8;j++){
      const v=a+(b-a)*j/8,h=1.17+.18*Math.sin(Math.PI*j/8);
      box(rail,.5*(h+.14),v,.04,h-.14,.04,teal);
      part('wire',rail,h,v,.067,.093,.093,brass,Math.PI/4);
      if(j%2===1)part('wire',rail,.72,v,.042,.211,.211,brass,Math.PI/4);
    }
    for(const y of [.28,1.01])box(rail+s*.095,y,a,.20,.076,.077,brass);
    // A handrail descends just above the visible steps.
    const railTop=v=>stepSurface(v)+.89;
    const start=front+.1,end=front+run*14.65;
    for(let i=0;i<=5;i++){
      const v=start+(end-start)*i/5;
      box(rail,railTop(v)-.445,v,.057,.89,.057,teal);
    }
    const drop=railTop(start)-railTop(end);
    part('wire',rail,(railTop(start)+railTop(end))/2,(start+end)/2,
      .072,.071,Math.hypot(drop,end-start),brass,Math.atan2(drop,end-start));
  }
  for(const x of [west-.19,east+.19])for(const z of [front-.19,back+.19]){
    const h=z<20?1.04:1.39;
    box(x,h*.5,z,.493,h,.493,0x854a35);
    box(x,h,z,.57,.102,.57,0xcac0aa);
    box(x,h+.119,z,.24,.14,.24,slate);lamp(x,h+.31,z,.187,.26,.187);
    for(const dx of [-.105,.105])for(const dz of [-.105,.105])
      box(x+dx,h+.319,z+dz,.027,.302,.027,0x263a39);
    box(x,h+.485,z,.317,.074,.317,0x234441);
    box(x,h+.546,z,.194,.071,.194,0x334541);
  }
  // Edge planting and palms on the two wider banks.
  const palms=[[-13.85,17.98,6.22,.74],[-13.67,29.38,7.26,.68],
    [-6.52,36.05,6.17,.82],[17.67,36.08,6.91,-.87]];
  for(const [x,z,h,lean] of palms){
    box(x,.139,z,1.353,.169,1.353,0x7e6854);
    box(x,.233,z,1.22,.03,1.22,0x66513c);solid(x,z,1.36,1.36,.055,h);
    for(let j=0;j<17;j++){
      const t=(j+.5)/17,r=.32-.15*t;
      box(x+lean*t,.18+h*t,z,r,h/17+.027,r,j%3===0?0x765139:0x947050,false,-Math.atan2(lean,h));
    }
  }
  // Use one indexed mesh for the arched, segmented coconut leaves and
  // smaller ferns, including the foliage trailing down to the water.
  const xyz=[],rgb=[],idx=[];
  function strip(a,b,c,d,color){
    const i=xyz.length/3,k=new T.Color(color);
    for(const p of [a,b,c,d]){xyz.push(...p);rgb.push(k.r,k.g,k.b)}
    idx.push(i,i+1,i+2,i,i+2,i+3);
  }
  function fronds(x,y,z,r,n){
    for(let j=0;j<n;j++){
      const a=j*2.4+.21,U=Math.cos(a),V=Math.sin(a),L=r*(.76+.37*random());
      const bend=.67+random()*.53;
      const point=(t,b=0,k=0)=>[x+U*t*L-V*b*L,y+L*(bend*t-1.06*t*t+k),z+V*t*L+U*b*L];
      const count=r>1?18:8;
      for(let i=0;i<count;i++){
        const t=i/count,next=(i+1)/count;
        strip(point(t,-.008),point(t,.008),point(next,.008),point(next,-.008),0x777c30);
        for(const s of [-1,1]){
          const w=(.019+.133*Math.sin(Math.PI*t)**.65)*s;
          const e=next+Math.abs(w)*.48;
          strip(point(t),point(next),point(e,w,-.044),point(e-.03,w,-.069),
            pick([0x386239,0x508337,0x365f2c,0x68923e,0x618037]));
        }
      }
    }
  }
  for(const [x,z,h,lean] of palms){
    fronds(x+lean,h+.18,z,1.5+h*.27,14);
    fronds(x,.47,z,.82,11);
  }
  for(const [x,y,z] of [[west+.12,-.54,25.77],[west+.12,-.34,18.2],[13,-.43,back-.13],
      [-4,-.64,back-.13],[east-.12,-.51,19.61],[east-.12,-.57,25.8]]){
    fronds(x,y,z,.82,9);
    box(x,y-.05,z,.32,.18,.39,0x604437);
  }
  for(let j=0;j<47;j++){
    const x=west+.38+random()*(east-west-.76);
    for(let i=0,n=3+random()*10;i<n;i++){
      const y=1.07-.137*i,u=x+.075*Math.sin(i*1.46);
      strip([u-.105,y,back-.064],[u+.07,y+.073,back-.059],[u+.075,y-.077,back-.12],[u,y-.169,back-.111],
        pick([0x466631,0x476125,0x66823b,0x7a9440]));
    }
  }
  const leaves=new T.BufferGeometry();
  leaves.setAttribute('position',new T.Float32BufferAttribute(xyz,3));
  leaves.setAttribute('color',new T.Float32BufferAttribute(rgb,3));
  leaves.setIndex(idx);leaves.computeVertexNormals();
  const frondMesh=new T.Mesh(leaves,new T.MeshLambertMaterial({side:T.DoubleSide,vertexColors:true}));
  frondMesh.name='Pond / palms and ferns';frondMesh.castShadow=true;group.add(frondMesh);
  finish();
  return water;
}

function masjid(scene,campus,extras,lamps) {
  // The exporter bakes the courtyard, minaret, gallery and prayer hall into
  // one multi-material node. Rotate that whole node, without cloning its mesh.
  const model=campus.getObjectByName('Masjid_|_courtyard_and_minaret');
  if(!model)throw Error('The campus model is missing its masjid courtyard.');
  model.rotation.y=-Math.PI/2;
  model.position.set(masjidX-12,0,-12);
  model.updateMatrix();model.updateMatrixWorld(true);

  const group=new T.Group();group.name='Masjid grounds';scene.add(group);
  const {box,solid,lamp,pot,finish}=builder(group,extras,lamps);
  box(masjidX,-.24,23.25,26,.475,27.5,0x759351);
  // Contrasting step edges beyond the new road's paved crossing.
  box(masjidX,.17,19.675,3.2,.38,.66,0xb65c3f);
  for(let i=0;i<3;i++)box(masjidX,.12*(i+1)+.004,18.46+i*.31,3.21,.01,.052,ivory);
  for(const s of [-1,1]){
    box(masjidX+s*12.8,.32,23.2,.21,.64,27.4,ivory,true);
    box(masjidX+s*12.8,.665,23.2,.27,.058,27.4,teal);
    for(let i=0;i<6;i++)pot(masjidX+s*11.55,11.3+i*4.4,0,1.24);
    for(const z of [12.2,16.4])pot(masjidX+s*7.9,z,.05);
    // Timber shoe racks along the portico.
    const x=masjidX+s*3.48;
    box(x,.46,19.73,2.28,.8,.085,timber);
    for(let i=0;i<4;i++)box(x,.085+i*.274,19.52,2.3,.05,.495,honey);
    for(let i=0;i<5;i++)box(x-1.12+i*.56,.49,19.52,.044,.83,.46,timber);
    box(x,.077,19.50,2.29,.055,.49,slate);
    solid(x,19.5,2.29,.49,0,.95);
    // Lamps and trimmed capstones at the entry to the court.
    const gx=masjidX+s*2.8;
    box(gx,1.83,9.7,.52,.11,.52,teal);
    lamp(gx,2.06,9.7,.27,.38,.27);
    box(gx,2.27,9.7,.39,.08,.39,brass);
    for(const dx of [-.147,.147])for(const dz of [-.147,.147])box(gx+dx,2.06,9.7+dz,.035,.4,.035,teal);
    box(masjidX+s*6.39,.64,14.65,.09,1.24,.09,teal);
    lamp(masjidX+s*6.39,1.35,14.65,.16,.24,.16);
    for(let i=0;i<3;i++)lamp(masjidX+s*3.92,3.62,22+i*4.7,1.64,.05,.19);
  }
  box(masjidX,.33,36.86,25.7,.66,.23,ivory,true);
  box(masjidX,.68,36.86,25.8,.055,.29,teal);
  box(masjidX,4.27,19.78,7.8,.85,.18,teal);
  sign(group,masjidX,4.27,19.679,Math.PI,7.78,.83,'Darul Falah Masjid','THALIPARAMBA');
  sign(group,masjidX-4.52,1.13,9.61,Math.PI,2.60,.62,'Masjid','PLEASE KEEP QUIET');
  sign(group,masjidX+3.48,1.18,19.86,Math.PI,2.20,.41,'Footwear here');
  // Roadside guide, visible when leaving the main gate.
  box(masjidX-10.7,1.02,9.79,.10,2.01,.10,teal,true);
  box(masjidX-10.7,1.93,9.79,2.86,.68,.13,teal);
  sign(group,masjidX-10.7,1.93,9.71,Math.PI,2.83,.65,'←  Masjid');
  finish();
}

// In WA0003 the refreshment tables run beside a two-storey gallery.
// The turn into this court is on the near side of the anniversary arch.
function approach(scene,campus,extras,lamps) {
  const group=new T.Group();group.name='Chaya Makkani / approach';scene.add(group);
  const {box,solid,lamp,pot,finish}=builder(group,extras,lamps);
  // The old exported roof, storage shutters and posts occupied the turn.
  campus.getObjectByName('East_|_shaded_parking')?.removeFromParent();
  campus.getObjectByName('Entrance_|_service_wing')?.removeFromParent();
  const planters=campus.getObjectByName('Landscape_|_planters');
  planters?.traverse(mesh=>{
    if(!mesh.isMesh)return;
    const p=mesh.geometry.attributes.position;
    let moved=false;
    for(let i=0;i<p.count;i++){
      const x=p.getX(i),z=p.getZ(i);
      if(Math.abs(x-5.62)<3.3 && Math.abs(z+22.3)<3.3){
        p.setZ(i,z+3.56);moved=true;
      }
      if(Math.abs(x-27)<1.8 && Math.abs(z+4)<1.8){
        p.setX(i,x+10.5);moved=true;
      }
    }
    if(moved){p.needsUpdate=true;mesh.geometry.computeBoundingSphere();mesh.geometry.computeBoundingBox()}
  });
  const palm=campus.getObjectByName('Palm_crown006');
  if(palm){palm.position.x+=10.5;palm.updateMatrix()}
  // Replant the original road hedge behind the gallery, clear of the stall.
  campus.getObjectByName('Landscape_|_green_boundary')?.traverse(mesh=>{
    if(!mesh.isMesh)return;
    const p=mesh.geometry.attributes.position;
    for(let i=0;i<p.count;i++)if(p.getX(i)>15 && p.getX(i)<35 && p.getZ(i)>-4.65)
      p.setZ(i,p.getZ(i)-19.84);
    p.needsUpdate=true;mesh.geometry.computeBoundingBox();mesh.geometry.computeBoundingSphere();
  });
  solid(5.62,-18.74,3,2.56,0,1.4);
  let stacks=0;
  campus.traverse(node=>{
    if(/^Chair.stack/i.test(node.name) && Math.abs(node.position.z+23.4)<.1){
      node.position.set(30.34,.056,-12.79+stacks++*.7);node.updateMatrix();
      solid(node.position.x,node.position.z,.68,.68,.055,1.58);
    }
  });
  // First sign is visible from the main gate, the second marks the actual turn.
  function board(x,z,w,title,subtitle,offset=0){
    const y=2.6,h=.82;
    box(x+offset,y/2,z,.095,y,.095,teal,true);
    box(x,y,z,w,h,.105,teal);
    for(const d of [-1,1])box(x,y+d*h/2,z,w+.04,.028,.12,brass);
    lamp(x,y+h/2+.035,z,w*.89,.026,.072);
    sign(group,x,y,z+.057,0,w,h,title,subtitle);
    sign(group,x,y,z-.057,Math.PI,w,h,'Main gate  ↑');
  }
  board(3.83,-12.26,3.48,'Chaya Makkani  →','CHAYA    •    MAGGI',.22);
  sign(group,5.86,2.35,-14.26,Math.PI,3.1,.68,'←  Chaya Makkani');
  box(6.95,1.23,-14.19,.08,2.46,.08,teal,true);
  box(5.86,2.35,-14.20,3.14,.72,.085,teal);
  finish();
}

function teaEntry(scene,extras,lamps){
  const group=new T.Group();group.name='Chaya Makkani / buffet';scene.add(group);
  const {box,pot,finish}=builder(group,extras,lamps);
  // A low skirted buffet table beside the gallery entry.
  box(19.37,.472,-23.14,2.23,.83,.69,0xf4ecdf,true);
  for(let i=0;i<33;i++)box(18.31+i*.066,.47,-22.781,.03,.792,.058,0xfff7eb);
  box(19.37,.908,-23.14,2.32,.08,.767,0xd14326);
  for(const z of [-22.98,-16.27,-10.63])pot(39.32,z,.055,1.15);
  finish();
}

// Staggered brick paving extends from the turn to the far end of the court.
function paving(room) {
  const c=document.createElement('canvas');c.width=c.height=512;
  const ctx=c.getContext('2d');
  ctx.fillStyle='#90654f';ctx.fillRect(0,0,512,512);
  for(let j=0;j<16;j++)
    for(let i=-1;i<8;i++){
      const x=i*64+(j%2)*32,y=j*32;
      ctx.fillStyle=['#ca946c','#d79e72','#cf976f','#cf9b77','#ce9272'][(i+2+j*7+i*i*j)%5];
      ctx.fillRect(x+1,y+1,62,30);
      ctx.fillStyle='#e1b38d';ctx.fillRect(x+1,y+1,62,1);
    }
  const map=new T.CanvasTexture(c);map.colorSpace=T.SRGBColorSpace;
  map.wrapS=map.wrapT=T.RepeatWrapping;map.anisotropy=4;map.repeat.set(7,5);
  const material=new T.MeshLambertMaterial({map});
  function path(x,z,width,depth) {
    const g=new T.PlaneGeometry(width,depth);
    const uv=g.attributes.uv;
    for(let i=0;i<uv.count;i++){
      uv.setXY(i,((uv.getX(i)-.5)*width+x)/21,((uv.getY(i)-.5)*depth-z)/15);
    }
    const m=new T.Mesh(g,material);m.rotation.x=-Math.PI/2;
    m.position.set(x,.055,z);m.receiveShadow=true;m.name='Tea court / brick paving';room.add(m);
  }
  path(25.75,-17.75,31.9,14.1);
}

function teaCourt(scene,extras,lamps,bulbs) {
  const room=new T.Group();room.name='Chaya Makkani / dining court';scene.add(room);
  const {box,solid,part,lamp,finish}=builder(room,extras,lamps);
  const iron=0x34393b, plaster=0xfff0d6, dado=0x93745e;
  paving(room);
  // Full two-storey wing along the far edge of the marked tea area.
  const wing=31.02;
  box(wing,3.22,-26.705,31.76,6.44,3.97,plaster,true);
  box(wing,6.52,-25.982,32.14,.17,6.32,0xb0b3ab);
  box(wing,6.672,-25.982,31.98,.148,6.19,0x8d9797);
  box(wing,.617,-24.707,31.76,1.118,.05,dado);
  for(const h of [3.43,6.26])box(wing,h,-24.131,31.78,.187,1.675,plaster);
  box(wing,4.07,-23.35,31.7,1.05,.184,plaster);
  box(wing,4.637,-23.35,31.73,.086,.21,slate);
  for(let j=0;j<=10;j++){
    const x=15.25+3.153*j;
    box(x,3.17,-23.61,.184,6.34,.19,plaster,true);
    box(x,.284,-23.61,.28,.456,.302,dado);
    if(j===10)break;
    const dx=x+1.59;
    box(dx,1.13,-24.657,1.135,2.19,.108,0x593a30);
    box(dx,1.12,-24.578,.976,2.08,.079,0x83503a);
    box(dx+.37,1.075,-24.513,.047,.195,.067,brass);
    box(dx,2.49,-24.64,.452,.208,.062,slate);
    box(dx,5.19,-24.619,1.94,1.37,.115,0x34414c);
    for(let i=-2;i<=2;i++)box(dx+i*.442,5.19,-24.536,.048,1.39,.087,timber);
    lamp(dx,3.315,-23.943,.87,.044,.116);
    for(const h of [1.81,4.94]){
      box(dx,h,-28.717,1.87,1.31,.094,0x365467);
      for(const delta of [-.92,0,.92])box(dx+delta,h,-28.789,.057,1.36,.07,slate);
      box(dx,h+.72,-28.86,2.11,.092,.42,plaster);
    }
  }
  // Thin roof over the tables with open steel lattice trusses. The motorbikes
  // are outside the dining rows, along the uncovered right edge.
  box(27.96,6.7,-17.33,24.1,.094,12.46,0xd1cfc4);
  for(let k=0;k<23;k++)box(16+k*1.082,6.631,-17.33,.042,.058,12.44,0x9e9d96);
  for(let k=0;k<9;k++)box(27.96,6.577,-23.24+k*1.49,24.1,.072,.071,iron);
  for(let j=0;j<=6;j++){
    const x=16.56+j*3.81;
    for(const h of [6.14,6.492])box(x,h,-17.33,.108,.093,12.38,iron);
    for(let i=0;i<=24;i++)box(x,6.307,-23.31+i*.501,.077,.36,.066,iron);
    if(j%2===1)continue;
    for(const s of [-1,1])box(x+s*.118,3.16,-11.24,.074,6.31,.102,iron);
    for(let i=0;i<10;i++)box(x,.26+i*.63,-11.24,.311,.049,.088,iron);
    solid(x,-11.24,.336,.117);
  }
  // Rows of warm hanging bulbs follow shallow catenaries between columns.
  for(let r=0;r<5;r++){
    const x=20.08+r*3.95;
    const height=t=>3.69-2.4*t*(1-t)-r%2*.11;
    const span=12/17;
    for(const z of [-23.24,-11.24])box(x,(6.61+height(0))/2,z,.029,6.61-height(0),.029,iron);
    for(let i=0;i<=17;i++){
      const z=-23.24+i*span,h=height(i/17);
      if(i<17){
        const dy=height((i+1)/17)-h;
        part('wire',x,h+dy*.5,z+span/2,.017,.017,Math.hypot(span,dy)+.012,iron,-Math.atan2(dy,span));
      }
      box(x,h-.048,z,.052,.112,.052,iron);
      part('bulb',x,h-.158,z,.117,.144,.117,0xffdf9d);
      bulbs.push(x,h-.158,z);
    }
  }
  // The far end is enclosed with dark cloth like the rear of the stand.
  box(39.93,1.675,-17.316,.087,3.24,12.166,0x393b40,true);
  for(let j=0;j<12;j++)box(39.87,1.675,-22.86+j*.99,.087,3.24,.053,0x252c37);
  finish();
}

export function buildDistricts(scene,campus) {
  const extras=[],lamps=[],bulbs=[];
  masjid(scene,campus,extras,lamps);
  const water=pond(scene,extras,lamps);
  approach(scene,campus,extras,lamps);
  const tea=new T.Group();tea.name='Chaya Makkani and adjoining building';
  tea.position.set(teaOrigin.x,0,teaOrigin.z);scene.add(tea);
  const bounds=[];
  teaEntry(tea,bounds,lamps);
  teaCourt(tea,bounds,lamps,bulbs);
  for(let i=0;i<bulbs.length;i+=3){bulbs[i]+=teaOrigin.x;bulbs[i+2]+=teaOrigin.z}
  return {extras,tea,bounds,lamps,bulbs,water,night(on){
    for(const material of lamps)material.color.setScalar(on?2.5:.78);
  }};
}

