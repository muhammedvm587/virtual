import * as T from 'three';
import { builder } from './districts.js';

// The floral runner and the timber entrance are part of the original library.
// Continue the pattern across the wider carpet inside the meeting room.
function carpet(room){
  const canvas=document.createElement('canvas');
  canvas.width=896;canvas.height=1984;
  const c=canvas.getContext('2d');
  c.fillStyle='#832132';c.fillRect(0,0,896,1984);
  function oval(x,y,w,h,a,fill) {
    c.beginPath();c.ellipse(x,y,w,h,a,0,2*Math.PI);
    c.fillStyle=fill;c.fill();
  }
  function flower(x,y,size) {
    c.save();c.translate(x,y);c.scale(size,size);
    for(let j=0;j<8;j++){
      c.rotate(Math.PI/4);
      oval(0,36,15,33,0,'#a64c33');
      oval(0,35,12,26,0,'#d99851');
      oval(0,32,7,18,0,'#edb976');
      oval(0,28,4,11,0,'#ad4d31');
      oval(13,21,4,7,-.44,'#f7d69b');
    }
    oval(0,0,18,18,0,'#64202a');
    oval(0,0,11,11,0,'#eebd80');
    c.restore();
  }
  for(let row=0;row<20;row++){
    for(let i=0;i<5;i++){
      const x=64+i*192+(row%2)*96,y=80+row*96;
      for(let d of [-1,1]){
        c.beginPath();c.moveTo(x,y);c.quadraticCurveTo(x+64*d,y+32,x+96*d,y+96);
        c.strokeStyle='#d99b56';c.lineWidth=4;c.stroke();
        oval(x+69*d,y+53,9,20,-d*1.25,'#c67b4d');
        oval(x+49*d,y+51,7,16,-d*.18,'#eab268');
      }
      flower(x,y,row%2?.55:.95);
    }
  }
  for(const [b,w,color] of [[15,30,'#541c26'],[32,5,'#edb976'],[46,21,'#9d4129'],[59,4,'#edb976'],[66,7,'#541c26']]){
    c.strokeStyle=color;c.lineWidth=w;c.strokeRect(b,b,896-2*b,1984-2*b);
  }
  for(let y=51;y<1950;y+=32)for(let x of [46,850])flower(x,y,.161);
  for(let x=78;x<837;x+=32)for(let y of [46,1938])flower(x,y,.161);
  const tex=new T.CanvasTexture(canvas);tex.colorSpace=T.SRGBColorSpace;tex.anisotropy=4;
  const rug=new T.Mesh(new T.PlaneGeometry(4.202,9.32),new T.MeshLambertMaterial({map:tex}));
  rug.rotation.x=-Math.PI/2;rug.position.set(25.4,.938,-85.817);
  rug.receiveShadow=true;rug.name='Conference hall / woven carpet';room.add(rug);
}

// One batch of soft-edged shapes for seat cushions, arm pads and footstools.
function cushions(group,parts) {
  const g=new T.BoxGeometry(1,1,1,6,6,6),p=g.attributes.position;
  const v=new T.Vector3(),mid=new T.Vector3();
  for(let i=0;i<p.count;i++){
    v.fromBufferAttribute(p,i);mid.copy(v).clampScalar(-.31,.31);
    v.sub(mid).normalize().multiplyScalar(.19).add(mid);p.setXYZ(i,v.x,v.y,v.z);
  }
  g.computeVertexNormals();
  const mesh=new T.InstancedMesh(g,new T.MeshLambertMaterial(),parts.length);
  mesh.name='Conference hall / upholstered seating';
  const m=new T.Matrix4(),color=new T.Color(),size=new T.Vector3();
  parts.forEach(([x,y,z,w,h,d,tint,angle=0],i)=>{
    m.makeRotationZ(angle).scale(size.set(w,h,d)).setPosition(x,y,z);
    mesh.setMatrixAt(i,m);mesh.setColorAt(i,color.set(tint));
  });
  mesh.castShadow=mesh.receiveShadow=true;group.add(mesh);
}

export function addConferenceHall(scene,extras,seats){
  const room=new T.Group();room.name='Library / conference hall';scene.add(room);
  const {box,lamp,solid,pot,finish}=builder(room,extras,[]);
  const cream=0xf7edda,teak=0x945631,walnut=0x583424,brass=0xd5ab6a,olive=0x988750;
  const cx=25.4,soft=[];
  // Trim the original partition up to the ceiling. Keep the threshold at
  // x=24.413 unobstructed, with the academy crest on the right return.
  box(25.405,3.856,-81.04,4.48,.105,.146,cream);
  box(23.169,3.856,-82.614,.135,.105,3.15,cream);
  box(26.31,1.385,-80.94,2.321,.961,.062,0xece1c9);
  box(26.31,1.884,-80.922,2.32,.051,.106,cream);
  box(26.31,.986,-80.897,2.32,.158,.064,teak);
  box(26.245,2.698,-80.926,.712,.548,.047,teak);
  const mark=new T.TextureLoader().load(new URL('../assets/academy.png',import.meta.url).href);
  mark.colorSpace=T.SRGBColorSpace;
  const plaque=new T.Mesh(new T.PlaneGeometry(.665,.50),new T.MeshLambertMaterial({map:mark,alphaTest:.5}));
  plaque.name='Cordoba Library / academy crest';plaque.position.set(26.245,2.698,-80.895);room.add(plaque);
  // The first 3.5 m remain under the college. The single-storey extension
  // shares its finished floor level and sits below the upper gallery.
  box(cx,.419,-87.598,4.5,.962,6.107,0xe7dac7);
  box(cx,4.012,-87.6,4.51,.208,6.11,cream);
  box(cx,4.132,-87.62,4.78,.088,6.33,0xfdf9ed);
  box(cx,2.427,-90.585,4.5,3.145,.15,cream,true);
  box(cx,3.88,-90.68,4.71,.13,.15,teak);
  for(const s of [-1,1]){
    const outside=cx+s*2.184;
    box(outside,2.426,-87.304,.14,3.15,6.692,cream,true);
    box(outside+s*.08,3.88,-87.6,.10,.13,6.14,teak);
    const side=cx+s*2.102;
    box(side,1.018,-85.8,.052,.22,9.34,walnut);
    box(side,3.769,-85.82,.117,.075,9.35,teak);
    box(side,3.85,-85.82,.23,.106,9.35,cream);
    box(side-s*.066,3.792,-85.82,.031,.023,9.35,brass);
    for(const z of [-85.88,-88.79]){
      // Recessed wood blinds, with individual slats, valance and sill.
      box(side,2.586,z,.046,1.65,2.38,walnut);
      for(let i=0;i<23;i++)box(side-s*.04,1.877+i*.065,z,.038,.058,2.25,i%3===1?0x9a5e3b:0x875335);
      for(const q of [-1,1])box(side-s*.061,2.583,z+q*.76,.015,1.54,.026,0x764329);
      box(side-s*.05,3.397,z,.132,.146,2.49,teak);
      box(side-s*.052,1.754,z,.154,.066,2.45,teak);
    }
  }
  carpet(room);
  // Low armchairs face one another with a clear route from the offset door.
  for(const s of [-1,1]){
    const x=cx+s*1.72;
    for(let i=0;i<5;i++){
      const z=-83.36-i*1.295;
      const linen=i%2?0xceb188:0xdbc6a3;
      for(const a of [-1,1])for(const b of [-1,1])
        box(x+a*.277,1.096,z+b*.312,.083,.32,.083,walnut);
      box(x,1.225,z,.709,.113,.881,teak);
      box(x+s*.315,1.508,z,.089,.759,.847,walnut);
      soft.push([x-s*.027,1.346,z,.671,.16,.703,linen],
        [x+s*.211,1.661,z,.198,.613,.707,linen,-s*.093]);
      for(const b of [-1,1]){
        box(x,1.427,z+b*.397,.64,.335,.08,walnut);
        soft.push([x,1.606,z+b*.394,.706,.109,.13,teak]);
      }
      solid(x,z,.74,.898,.938,1.974);
      seats.push({x:x-s*.064,y:2.113,z,yaw:s*Math.PI/2,label:'Conference hall'});
    }
    for(const z of [-83.33,-85.72,-88.51]){
      box(cx+s*1.31,3.881,z,.254,.064,.246,brass);
      lamp(cx+s*1.31,3.845,z,.198,.017,.196);
    }
    pot(cx+1.59*s,-89.976,.94,.79);
  }
  // Wall monitor set into a slatted teak panel above a low media cabinet.
  box(cx,2.375,-90.464,3.15,2.918,.085,walnut);
  for(let j=-15;j<=15;j++)box(cx+j*.099,2.406,-90.399,.073,2.86,.066,j%3?teak:0x82492a);
  box(cx,2.626,-90.312,2.303,1.32,.115,0x241f1a);
  box(cx,2.626,-90.247,2.208,1.226,.019,0x232f32);
  box(cx,1.298,-90.102,2.463,.678,.557,teak,true);
  for(let j=-1;j<=1;j++){
    box(cx+j*.811,1.325,-89.801,.789,.511,.058,walnut);
    box(cx+j*.811,1.473,-89.76,.24,.018,.038,brass);
  }
  box(cx,1.662,-90.085,2.56,.07,.64,0xd49254);
  for(const z of [-83.96,-87.798]){
    box(cx,.987,z,.63,.084,1.009,walnut);
    soft.push([cx,1.197,z,.709,.388,1.087,olive]);
    box(cx,1.409,z,.65,.055,.958,teak);
    solid(cx,z,.706,1.081,.938,1.43);
    box(cx,1.508,z-.04,.247,.162,.204,0xe7dac7);
    for(let i=0;i<12;i++){
      const a=i*2.399, h=.244+Math.sin(i*3)*.087;
      const x=cx+Math.cos(a)*.122, f=z-.04+Math.sin(a)*.077;
      box(x,1.5+h*.47,f,.011,h,.016,0x567133);
      soft.push([x,1.5+h,f,.106,.079,.111,[cream,brass,0xb34332][i%3],a]);
    }
    box(cx,1.451,z+.296,.231,.027,.174,cream);
    box(cx+.06,1.471,z+.296,.012,.012,.134,0x484936);
  }
  // The original ceiling fan survives over the entrance. A second one
  // serves the extension, under the cove between the two banks of lights.
  box(cx,3.775,-87,.045,.26,.045,walnut);
  soft.push([cx,3.589,-87,.253,.157,.253,walnut]);
  for(const s of [-1,1]){
    box(cx+s*.364,3.61,-87,.617,.024,.123,walnut);
    box(cx,3.61,-87+s*.364,.123,.024,.617,walnut);
  }
  cushions(room,soft);
  finish();
}

