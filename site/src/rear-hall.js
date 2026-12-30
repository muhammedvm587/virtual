import * as T from 'three';
import {builder} from './districts.js';

// Local dimensions follow the two existing hall openings in interiors.py.
// Moving toward +X in this corridor puts the windows on the left, as in
// download (4).mp4. Keep the lane along z=-86.56 clear from end to end.
const floor=.54;
const columns=[-18.78,-14,-9,-2.02,0,5.88,7,10.78];
const windows=[-17.38,-14.30,-8.92,-5.84,-2.64,-.55,3.78,5.79];

function removeShutters(campus){
  // The original mesh included large rectangles swinging into the aisle.
  // Replace only the four projecting lower shutters with smaller leaves.
  const wing=campus.getObjectByName('West_|_Al_Falah_Auditorium_and_dining');
  if(!wing)return;
  wing.updateWorldMatrix(true,true);
  for(const mesh of wing.children){
    if(!['West Walnut','West Cream'].includes(mesh.material?.name))continue;
    const g=mesh.geometry,indices=g.index?.array;
    if(!indices)continue;
    const v=new T.Vector3(),keep=[];
    function shutter(j){
      v.fromBufferAttribute(g.attributes.position,j).applyMatrix4(mesh.matrixWorld);
      return v.y>1.36 && v.y<3.02 && v.z>-87.79 && v.z<-87.09 &&
        [0,1,3,6].some(i=>Math.abs(v.x-windows[i]-.6946)<.04);
    }
    for(let i=0;i<indices.length;i+=3){
      const a=indices[i],b=indices[i+1],c=indices[i+2];
      if(!shutter(a)||!shutter(b)||!shutter(c))keep.push(a,b,c);
    }
    if(keep.length!==indices.length)g.setIndex(keep);
  }
}

// A single reusable plaster finish for the veranda. The darker stripe on
// each pier is painted onto its lower section, leaving the footprint alone.
function plaster(pier=false) {
  const tile=document.createElement('canvas');
  tile.width=tile.height=256;
  const c=tile.getContext('2d');
  c.fillStyle='#dbdbdb';c.fillRect(0,0,256,256);
  const noise=document.createElement('canvas');
  let seed=3827;
  for(const scale of [6,18,48,120,256]){
    noise.width=pier?Math.ceil(scale*.35):scale;noise.height=scale;
    const n=noise.getContext('2d');
    for(let y=0;y<scale;y++)for(let x=0;x<noise.width;x++){
      seed=(seed*16807)%2147483647;
      n.fillStyle=seed%2?'#fff':'#bbb';n.fillRect(x,y,1,1);
    }
    c.globalAlpha=scale<50?.26:.14;
    c.drawImage(noise,0,0,256,256);
  }
  if(pier){
    c.globalAlpha=.97;c.fillStyle='#483f43';c.fillRect(0,212,256,44);
  }
  const map=new T.CanvasTexture(tile);map.colorSpace=T.SRGBColorSpace;
  map.wrapS=map.wrapT=T.RepeatWrapping;map.anisotropy=4;
  return map;
}

function tiles(group){
  // Pale square tiles with a subtle band of daylight from the column side.
  // Bake the soft floor shadows into one strip instead of realtime mirrors.
  const tile=document.createElement('canvas');
  tile.width=2048;tile.height=192;
  const c=tile.getContext('2d');
  const left=-18.98,right=10.98,near=-85.46,far=-87.87;
  c.scale(tile.width/(right-left),tile.height/(near-far));
  c.translate(-left,-far);
  const grad=c.createLinearGradient(0,far,0,near);
  for(const [i,col] of [[0,'#8e8982'],[.21,'#c4c1b9'],[.65,'#d8d7d1'],[1,'#c9c4b7']])grad.addColorStop(i,col);
  c.fillStyle=grad;c.fillRect(left,far,right-left,near-far);
  for(const x of columns){
    c.save();
    c.translate(x,-85.7);c.transform(.86,0,.51,2.42,0,0);
    const shade=c.createRadialGradient(0,0,0,0,0,1);
    shade.addColorStop(0,'#312b23bd');shade.addColorStop(.54,'#493d354c');shade.addColorStop(1,'#493d3500');
    c.fillStyle=shade;c.fillRect(-1,-1,2,2);c.restore();
  }
  c.fillStyle='#806f5d88';
  for(let i=1;i<50;i++)c.fillRect(left+i*(right-left)/50,far,.012,near-far);
  for(let i=1;i<4;i++)c.fillRect(left,far+i*(near-far)/4,right-left,.012);
  const map=new T.CanvasTexture(tile);map.colorSpace=T.SRGBColorSpace;map.anisotropy=4;
  const strip=new T.Mesh(new T.PlaneGeometry(right-left,near-far),new T.MeshLambertMaterial({map}));
  strip.name='Rear hall / polished tile';strip.rotation.x=-Math.PI/2;
  strip.position.set((left+right)/2,floor+.008,(near+far)/2);strip.receiveShadow=true;
  group.add(strip);
}

export function rearHall(campus,scene,extras,seats){
  const hall=new T.Group();hall.name='Rear hall / gallery';scene.add(hall);
  const {box,part,solid,finish}=builder(hall,extras,[]);
  const warm=0xebcb7e,cream=0xf6ede0,stone=0xbfb6a5,dark=0x41200f;
  const steel=0xc6d1d3,shadow=0x59656e,blue=0x274e9b,trim=0x355fb6;
  removeShutters(campus);tiles(hall);
  for(const x of columns){
    part('pier',x,2.22,-85.70,.452,3.34,.498,warm);
    box(x,.625,-85.70,.468,.15,.512,0x493b33);
    part('plaster',x,3.58,-86.80,.438,.304,2.14,0xddc79c);
  }
  for(const [a,b] of [[-18.85,-12.55],[-10.45,.765],[2.485,7.265],[10.735,10.85]]){
    part('plaster',(a+b)/2,2.236,-87.879,b-a,3.38,.035,cream);
    box((a+b)/2,.61,-87.836,b-a,.125,.056,stone);
  }
  // Deep teal panes, walnut surrounds and dark horizontal metal grilles.
  windows.forEach((x,i)=>{
    box(x,2.19,-87.729,1.535,1.692,.058,dark);
    for(let j=-1;j<=1;j++){
      const open=(i===0||i===2||i===6)&&j===1;
      const cx=x+j*.478;
      box(cx,2.19,-87.697,.413,1.498,.022,open?0x132127:0x1c3c46);
      for(let k=0;k<6;k++)box(cx,1.566+k*.25,-87.679,.411,.027,.024,0x615248);
      if(open){
        box(x+.711,2.19,-87.475,.05,1.54,.45,dark);
        box(x+.711,2.19,-87.475,.056,1.426,.335,0x203f4b);
        solid(x+.711,-87.483,.055,.457,1.42,2.96);
      }
    }
    box(x,1.305,-87.756,1.661,.07,.241,stone);
    solid(x,-87.75,1.66,.242,1.27,3.04);
  });
  for(const [cx,width] of [[-11.5,2.1],[1.625,1.72]]){
    for(const s of [-1,1]){
      const x=cx+s*(width/2+.037);
      box(x,1.765,-87.786,.118,2.45,.079,dark);
      // Fold the doors flat against the inner wall for the shared aisle.
      const leaf=x+s*.405;
      box(leaf,1.727,-88.14,.82,2.35,.064,0x683f30);
      for(const y of [.995,1.726,2.456]){
        box(leaf,y,-88.18,.684,.632,.025,0x482b23);
        box(leaf,y,-88.196,.613,.548,.01,0x744636);
      }
      box(leaf+s*.272,1.543,-88.242,.041,.034,.138,steel);
      solid(leaf,-88.14,.82,.14,floor,2.91);
    }
    box(cx,3.024,-87.786,width+.19,.092,.072,dark);
  }
  for(const x of [-15.84,-7.40]){
    box(x,2.25,-87.823,1.04,1.13,.08,dark);
    box(x,2.25,-87.777,.991,1.084,.018,0x2a3036);
    box(x,1.696,-87.73,1.067,.036,.104,0x6c5140);
    box(x-.323,1.72,-87.706,.124,.013,.014,0xe2dec9);
  }

  // Sloping yellow waiting bench under a window (00:02–00:04).
  const benchX=-5.85;
  box(benchX,.987,-87.293,1.77,.074,.44,0xe6b427);
  part('wire',benchX,1.224,-87.528,1.77,.483,.058,0xf2c431,-.16);
  for(const side of [-1,1]){
    const x=benchX+side*.796;
    for(const z of [-87.46,-87.11])box(x,.86,z,.036,.62,.041,0x654829);
    box(x,1.176,-87.289,.042,.041,.445,0xeabc33);
  }
  solid(benchX,-87.33,1.79,.55,floor,1.47);
  for(const dx of [-.54,0,.54])seats.push({x:benchX+dx,z:-87.27,y:floor+1.19,yaw:Math.PI,label:'Yellow bench'});

  // Stainless water urn and stand on the column side, opposite the bench.
  const cx=-8.425,cz=-85.766;
  for(const dx of [-.194,.194])for(const dz of [-.194,.194])
    box(cx+dx,.839,cz+dz,.026,.58,.026,0x353531);
  box(cx,1.128,cz,.435,.03,.435,0x353531);
  part('rim',cx,1.50,cz,.41,.733,.41,steel);
  for(const y of [1.18,1.232,1.79,1.864])part('rim',cx,y,cz,.432,.019,.432,shadow);
  part('rim',cx,1.886,cz,.467,.029,.467,0xe5edef);
  box(cx,1.30,cz-.245,.043,.042,.143,steel);
  box(cx,1.255,cz-.302,.043,.096,.04,shadow);
  box(cx,1.363,cz-.28,.077,.019,.037,0x2c5992);
  solid(cx,cz-.036,.48,.55,floor,1.90);

  // Three slotted plastic chairs, backed against the column side of the
  // hall. The far chair faces back along the corridor, as in frame 00:09.
  for(const [x,z,angle] of [[.66,-85.78,0],[1.37,-85.78,0],[10.095,-85.77,Math.PI/2]]){
    const cs=Math.cos(angle),sn=Math.sin(angle);
    const chair=(dx,h,dz,w,b,d,col)=>box(x+dx*cs+dz*sn,floor+h,z+dz*cs-dx*sn,
      Math.abs(w*cs)+Math.abs(d*sn),b,Math.abs(d*cs)+Math.abs(w*sn),col);
    chair(0,.45,0,.47,.062,.458,blue);
    for(const s of [-1,1]){
      for(const dir of [-1,1])chair(s*.196,.227,dir*.182,.046,.437,.05,blue);
      chair(s*.214,.668,.188,.041,.466,.055,blue);
      chair(s*.21,.539,-.152,.031,.157,.038,blue);
      chair(s*.21,.621,.014,.052,.041,.338,trim);
    }
    for(let i=-4;i<=4;i++)chair(i*.026,.668,.204,.016,.419,.023,blue);
    for(let j=0;j<8;j++)chair(0,.50+j*.05,.207,.23,.016,.025,blue);
    chair(0,.895,.195,.45,.068,.047,trim);
    chair(0,.936,.193,.318,.03,.047,trim);
    solid(x,z,.49,.49,floor,floor+.954);
    seats.push({x,z,y:floor+1.19,yaw:angle,label:'Blue corridor chair'});
  }
  // The existing stair flights rise 1.825 m in 10 treads per flight. Follow
  // their exact slope and retain the opening to the first-floor landing.
  for(const [x,sign,base] of [[8.865,1,floor],[9.085,-1,2.365]]){
    const angle=Math.atan2(-sign*.31,.1825);
    for(const h of [.215,.41,.68,.91]){
      const d=h>.8?.092:.042;
      part('wire',x,base+1.00375+h,-91.11,d,Math.hypot(.31,.1825)*9+.08,d,steel,angle);
    }
    for(const i of [0,3,6,9]){
      const z=-91.11-sign*(i-4.5)*.31;
      part('rim',x,base+(i+1)*.1825+.45,z,.059,.9,.059,steel);
    }
    for(let i=0;i<10;i++){
      const z=-91.11-sign*(i-4.5)*.31,y=base+(i+1)*.1825;
      box(x-sign*.875,y+.003,z,1.794,.009,.301,0xdec1ae);
      box(x-sign*.875,y+.009,z+sign*.133,1.79,.008,.031,shadow);
    }
  }
  finish();
  const wallMap=plaster();
  hall.getObjectByName(hall.name+' / plaster').material.map=wallMap;
  hall.getObjectByName(hall.name+' / pier').material.map=plaster(true);
  // Flush paint on the underside of the existing slab at y=3.96.
  const ceiling=new T.PlaneGeometry(29.9,2.46);
  const uv=ceiling.attributes.uv;
  for(let i=0;i<uv.count;i++)uv.setX(i,uv.getX(i)*12);
  const paint=new T.Mesh(ceiling,new T.MeshLambertMaterial({map:wallMap,color:0xe2d1b1}));
  paint.name='Rear hall / veranda soffit';paint.rotation.x=Math.PI/2;
  paint.position.set(-4,3.956,-86.63);hall.add(paint);
}
