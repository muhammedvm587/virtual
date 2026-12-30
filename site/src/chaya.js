import * as T from 'three';
import { builder } from './districts.js';

const floor=.055, top=1.035;
const cream=0xffefd2, red=0xb83e24, brass=0xe9b85d, wood=0x603425, iron=0x2a2625;
const steel=0xaebac0, shine=0xf4f5ed, shadow=0x566069;

// Painted fascia facing the queue. The cup and bowl share the lettering texture.
function fascia(group){
  const canvas=document.createElement('canvas');
  canvas.width=1280;canvas.height=288;
  const c=canvas.getContext('2d');
  c.fillStyle='#52251d';c.fillRect(0,0,1280,288);
  c.strokeStyle='#edb95b';c.lineWidth=5;c.strokeRect(11,11,1258,266);
  c.lineWidth=2;c.strokeRect(20,20,1240,248);
  c.textAlign='center';c.textBaseline='middle';
  c.fillStyle='#fff3d1';c.font='bold 112px Georgia';
  c.fillText('Chaya Makkani',640,113,880);
  c.fillStyle='#ffd27b';c.font='bold 47px Arial';
  c.fillText('CHAYA  •  MAGGI',640,217);
  for(const x of [224,884])c.fillRect(x,215,172,3);
  c.lineWidth=8;c.lineCap='round';c.lineJoin='round';
  for(const x of [116,1164]){
    c.save();c.translate(x,142);c.beginPath();
    for(const d of [-22,0,22]){
      c.moveTo(d,-15);c.bezierCurveTo(d+18,-36,d-16,-40,d,-60);
    }
    c.moveTo(-50,60);c.lineTo(50,60);
    if(x<640){
      c.moveTo(-40,0);c.lineTo(36,0);c.quadraticCurveTo(34,48,0,48);
      c.quadraticCurveTo(-38,48,-40,0);
      c.moveTo(37,4);c.bezierCurveTo(71,-4,65,36,28,33);
    }else{
      c.moveTo(-54,0);c.lineTo(54,0);c.quadraticCurveTo(46,49,0,49);
      c.quadraticCurveTo(-46,49,-54,0);c.moveTo(26,0);c.lineTo(57,-50);
    }
    c.stroke();c.restore();
  }
  const map=new T.CanvasTexture(canvas);map.colorSpace=T.SRGBColorSpace;
  const board=new T.Mesh(new T.PlaneGeometry(3.84,.864),new T.MeshBasicMaterial({map}));
  board.name='Chaya Makkani / painted menu';
  board.position.set(27.75,2.375,-11.205);board.rotation.y=Math.PI;
  group.add(board);
}

// A raised counter card behind the tea tray. The feet sit on the worktop,
// leaving both the serving lane and the path between the tables clear.
function chayaCard(group,box){
  const x=28.08,z=-13.047,y=1.502;
  for(const dx of [-.414,.414]){
    box(x+dx,top+.179,z,.017,.358,.017,brass);
    box(x+dx,top+.009,z,.11,.018,.071,wood);
  }
  box(x,y,z,1.126,.315,.035,wood);
  const canvas=document.createElement('canvas');
  canvas.width=640;canvas.height=174;
  const c=canvas.getContext('2d');
  c.fillStyle='#ffefd2';c.fillRect(0,0,640,174);
  c.strokeStyle='#c38633';c.lineWidth=6;c.strokeRect(8,8,624,158);
  c.fillStyle='#52251d';c.textBaseline='middle';c.textAlign='center';
  c.font='bold 93px Georgia';c.fillText('Free chaya',375,90,451);
  c.strokeStyle='#a73821';c.lineWidth=8;c.lineJoin='round';c.lineCap='round';
  c.beginPath();
  for(const dx of [65,86,107]){
    c.moveTo(dx,59);c.bezierCurveTo(dx+11,48,dx-12,43,dx,32);
  }
  c.moveTo(49,76);c.lineTo(123,76);c.lineTo(112,135);c.lineTo(60,135);c.closePath();
  c.moveTo(56,97);c.lineTo(116,97);c.stroke();
  const map=new T.CanvasTexture(canvas);map.colorSpace=T.SRGBColorSpace;
  const face=new T.Mesh(new T.PlaneGeometry(1.098,.2985),new T.MeshBasicMaterial({map}));
  face.name='Chaya Makkani / Free chaya';
  face.position.set(x,y,z-.019);face.rotation.y=Math.PI;group.add(face);
}

// A single indexed mesh for the two hanging fabrics and the small serving
// pieces. The folds and the curved profiles remain visible from both sides.
function details(group){
  const xyz=[],rgb=[],indices=[],color=new T.Color();
  function point(x,y,z,tint,value=1){
    xyz.push(x,y,z);color.set(tint).multiplyScalar(value);
    rgb.push(color.r,color.g,color.b);
  }
  function cloth(x,z,w,bottom,height,folds,depth,tint){
    const count=folds*5;
    for(let i=0;i<=count;i++){
      const t=i/count, start=xyz.length/3;
      for(let j=0;j<=5;j++){
        const v=j/5, wave=t*folds*2*Math.PI+.35*Math.sin(t*29+v*2);
        const offset=Math.sin(wave)+.24*Math.sin(2*wave);
        const sag=height*.014*Math.sin(t*5*Math.PI)**2;
        point(x+t*w,bottom+v*height-sag,
          z+depth*offset*(1-.42*v),tint,.88+.23*Math.sin(wave+.7));
        if(i && j){
          const p=start+j;
          indices.push(p-7,p-6,p-1,p-1,p-6,p);
        }
      }
    }
  }
  cloth(22,-11,11,.095,2.855,32,.054,0x26252b);
  cloth(22.13,-13.805,11.34,.091,.875,72,.032,0x332930);

  // Each profile is a list of [radius, height from base, finish].
  function turn(x,y,z,profile,n=14,metal=false){
    let prev;
    for(const [r,h,tint] of profile){
      const ring=xyz.length/3;
      for(let j=0;j<(r?n:1);j++){
        const a=2*Math.PI*j/n;
        const glint=metal ? .88+.27*Math.sin(3*a)+.17*Math.cos(7*a) : 1;
        point(x+Math.cos(a)*r,y+h,z+Math.sin(a)*r,tint,glint);
      }
      if(prev){
        for(let j=0;j<n;j++){
          const k=(j+1)%n;
          const a=prev.index+(prev.r?j:0),b=prev.index+(prev.r?k:0);
          const c=ring+(r?j:0),d=ring+(r?k:0);
          if(prev.r)indices.push(a,c,b);
          if(r)indices.push(b,c,d);
        }
      }
      prev={index:ring,r};
    }
  }
  function noodles(x,y,z){
    // Flat, crinkled strands sit just above the saffron broth.
    for(let i=0;i<=70;i++){
      const a=i*.36, r=.012+.0013*i+.004*Math.sin(8*a);
      const p=xyz.length/3;
      for(const dr of [0,.011])point(x+(r+dr)*Math.cos(a),y,z+(r+dr)*Math.sin(a),0xffdc69);
      if(i)indices.push(p-2,p,p-1,p-1,p,p+1);
    }
  }
  function finish(){
    const geo=new T.BufferGeometry();
    geo.setAttribute('position',new T.Float32BufferAttribute(xyz,3));
    geo.setAttribute('color',new T.Float32BufferAttribute(rgb,3));
    geo.setIndex(indices);geo.computeVertexNormals();
    const mesh=new T.Mesh(geo,new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide}));
    mesh.name='Chaya Makkani / textiles and service ware';
    mesh.castShadow=mesh.receiveShadow=true;group.add(mesh);
  }
  return {turn,noodles,finish};
}

export function addCounter(scene,extras,lamps){
  const group=new T.Group();group.name='Chaya Makkani';scene.add(group);
  const {box,solid,finish}=builder(group,extras,lamps);
  const ware=details(group);
  const {turn,noodles}=ware;

  // The server aisle runs between the two footprints at z = -12.45.
  solid(27.8,-13.43,11.4,.84,floor,top);
  solid(27.5,-11,11,.16,floor,3);
  box(27.8,.515,-13.42,11.31,.865,.63,0x251e22);
  box(27.8,.975,-13.43,11.4,.12,.836,red);
  box(27.8,.933,-13.43,11.4,.014,.84,brass);
  box(27.8,1.019,-13.43,11.4,.008,.84,0xf77948);
  for(const x of [22.045,32.955])box(x,1.525,-11,.09,2.94,.1,iron);
  box(27.5,2.95,-11,11,.086,.09,iron);
  for(const x of [26.26,29.24])box(x,2.849,-11.103,.034,.232,.04,brass);
  box(27.75,2.375,-11.15,3.9,.92,.1,wood);
  fascia(group);

  function tray(x,w){
    box(x,top+.017,-13.48,w,.034,.595,wood);
    for(const dz of [-.29,.29])box(x,top+.04,-13.48,w,.029,.015,brass);
    for(const s of [-1,1])box(x+s*(w/2-.008),top+.04,-13.48,.016,.029,.56,brass);
    return top+.034;
  }
  function tea(x){
    const y=tray(x,.91);
    for(const dx of [-.303,-.101,.101,.303])for(const z of [-13.61,-13.35]){
      turn(x+dx,y,z,[[.037,0,cream],[.044,.029,cream],[.046,.032,red],
        [.054,.085,red],[.055,.09,cream],[.06,.126,cream],[.053,.127,cream],
        [.05,.115,0xb95f24],[0,.115,0xd5823e]],12);
    }
  }
  function maggi(x){
    const y=tray(x,1.015);
    for(const dx of [-.316,0,.316])for(const z of [-13.615,-13.345]){
      const bx=x+dx;
      turn(bx,y,z,[[.072,0,cream],[.083,.024,cream],[.119,.066,cream],[.121,.071,red],
        [.127,.083,red],[.132,.094,cream],[.122,.102,cream],[.118,.091,0xe89621],[0,.091,0xed901a]]);
      noodles(bx,y+.094,z);
      for(let i=0;i<5;i++){
        const a=i*2.4+bx,r=.036+i*.012;
        box(bx+Math.cos(a)*r,y+.103,z+Math.sin(a)*r,.023,.018,.019,i%2?0xc54522:0x628537);
      }
    }
  }
  function urn(x){
    const z=-13.346;
    turn(x,top,z,[[.158,0,iron],[.184,.035,iron],[.18,.09,shadow],[.156,.112,steel],
      [.18,.143,shine],[.18,.514,steel],[.187,.528,shadow],[.193,.553,shine],
      [.139,.591,steel],[.05,.604,shine],[.05,.637,iron],[0,.646,iron]],24,true);
    for(const s of [-1,1]){
      box(x+s*.204,top+.462,z,.081,.035,.137,iron);
      box(x+s*.241,top+.422,z,.027,.107,.126,iron);
    }
    box(x,top+.207,z-.202,.044,.042,.115,brass);
    box(x,top+.189,z-.259,.042,.078,.04,steel);
    box(x,top+.258,z-.245,.034,.065,.028,iron);
    box(x,top+.294,z-.251,.043,.028,.099,red);
    box(x,top+.011,z-.268,.166,.022,.154,shadow);
  }
  function pot(x){
    const z=-13.397;
    turn(x,top,z,[[.203,0,shadow],[.245,.038,steel],[.249,.205,steel],[.263,.222,shine],
      [.25,.242,shadow],[.245,.249,shine],[.156,.301,steel],[.037,.312,shine],
      [.047,.35,iron],[0,.35,iron]],22,true);
    for(const s of [-1,1])box(x+s*.284,top+.185,z,.109,.039,.116,iron);
  }
  function tins(x){
    for(let i=0;i<3;i++){
      const h=.21+i*.07;
      turn(x+(i-1)*.234,top,-13.38,[[.096,0,steel],[.101,.015,shine],[.099,h,steel],
        [.105,h+.01,shadow],[.105,h+.037,brass],[0,h+.037,brass]],14,true);
    }
  }
  pot(22.83);maggi(24.02);tins(25.16);pot(26.19);
  maggi(27.19);tea(28.29);urn(29.24);
  tea(30.23);tins(31.25);urn(32.06);tea(32.9);
  chayaCard(group,box);
  ware.finish();finish();
}
