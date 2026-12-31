// Original low-poly figures. Local +Z is the front, metres, origin at the soles.
import * as THREE from 'three';
import { mergeGeometries } from '../vendor/BufferGeometryUtils.js';

const PI = Math.PI, TAU = 2 * PI, UP = new THREE.Vector3(0,1,0);
const fabric = new THREE.MeshStandardMaterial({ vertexColors:true, roughness:.88, metalness:0 });
const shoes = 0x3a2822, sole = 0x211e20, ink = 0x211e20, pearl = 0xfffbf1;
const gold = 0xd4aa5b, green = 0x116459, indigo = 0x223550;
const colours = new Map();
function pigment(code) {
  if (!colours.has(code)) colours.set(code,new THREE.Color(code));
  return colours.get(code);
}
const skinTones = [
  [0xae6846,0x8f4b36,0x73352c], [0xc98b63,0xa36246,0x834737],
  [0x96563c,0x783f2f,0x5e332b], [0xbe7953,0x98583a,0x733627]
];

// Assemble indexed geometry with per-vertex colour, not a draw call per button.
class Tailor {
  constructor(simple=false) {
    this.simple=simple; this.v=[]; this.f=[]; this.rgb=[];
  }
  point(x,y,z,col,shade=1) {
    this.v.push(x,y,z);
    const c=pigment(col);
    this.rgb.push(c.r*shade,c.g*shade,c.b*shade);
  }
  // Each horizontal contour describes height, half-width, half-depth, Z and X.
  shape(col,rows,n=14,pleats=0) {
    if(this.simple && n>=12) n=Math.ceil(n*.68);
    const start=this.v.length/3;
    rows.forEach(([y,w,d,z=0,x=0],j)=>{
      for(let i=0;i<n;i++){
        const a=i*TAU/n;
        const fold=pleats*(Math.sin(9*a+.21*j)+.44*Math.sin(6*a));
        this.point(x+Math.sin(a)*w*(1+fold),y,z+Math.cos(a)*d*(1+fold),col,1+fold*1.48);
        if(!j) continue;
        const p=start+(j-1)*n+i,q=start+(j-1)*n+(i+1)%n;
        this.f.push(p,q,p+n, q,q+n,p+n);
      }
    });
    const end=start+(rows.length-1)*n;
    for(let i=1;i<n-1;i++) this.f.push(start,start+i+1,start+i,end,end+i,end+i+1);
  }
  oval(col,x,y,z,w,h,d,n=10,levels=6){
    if(this.simple) levels=Math.min(levels,4);
    const rows=[];
    for(let j=0;j<=levels;j++){
      const lat=PI*(j/levels-.5),r=Math.max(.025,Math.cos(lat));
      rows.push([y+h*Math.sin(lat),r*w,r*d,z,x]);
    }
    this.shape(col,rows,n);
  }
  // A narrow tube through the supplied points, for piping, straps and folds.
  cord(col,r,points,n=5) {
    const start=this.v.length/3;
    let a=new THREE.Vector3(0,0,1);
    const pts=points.map(p=>new THREE.Vector3(...p));
    for(let j=0;j<pts.length;j++){
      const tangent=pts[Math.min(j+1,pts.length-1)].clone().sub(pts[Math.max(j-1,0)]).normalize();
      if(Math.abs(a.dot(tangent))>.97) a.copy(Math.abs(tangent.y)<.8 ? UP : new THREE.Vector3(1,0,0));
      const b=new THREE.Vector3().crossVectors(tangent,a).normalize();
      a.crossVectors(b,tangent).normalize();
      for(let i=0;i<n;i++){
        const angle=i*TAU/n;
        const v=pts[j].clone().addScaledVector(a,r*Math.cos(angle)).addScaledVector(b,r*Math.sin(angle));
        this.point(v.x,v.y,v.z,col);
        if(!j)continue;
        const p=start+(j-1)*n+i,q=start+(j-1)*n+(i+1)%n;
        this.f.push(p,q,p+n,q,q+n,p+n);
      }
    }
  }
  mesh(name,parent,x=0,y=0,z=0){
    const g=new THREE.BufferGeometry();
    g.setAttribute('position',new THREE.Float32BufferAttribute(this.v,3));
    g.setAttribute('color',new THREE.Float32BufferAttribute(this.rgb,3));
    g.setIndex(this.f); g.computeVertexNormals();
    const part=new THREE.Mesh(g,fabric);
    part.name=name; part.position.set(x,y,z); part.receiveShadow=true;
    parent.add(part);
    return part;
  }
}

function portrait(d,person,parent) {
  const {shade,skin,lips,beard,shaikh,usthad,student,hair}=person;
  d.shape(skin,[
    [-.116,.031,.045,.036],[-.098,.06,.075,.019],[-.054,.083,.094,.009],
    [-.016,.096,.106,.002],[.034,.098,.106],[.079,.087,.095,-.003],
    [.109,.063,.072,-.007],[.124,.025,.038,-.009]
  ],20);
  for(const k of [-1,1]){
    d.oval(skin,k*.096,-.021,-.003,.018,.032,.02,8);
    d.oval(shade,k*.103,-.019,.01,.009,.019,.007,7,4);
    d.oval(0xfff4e5,k*.039,.001,.099,.020,.009,.007,10,4);
    d.oval(0x32201d,k*.038,.001,.104,.009,.009,.006,9,4);
    if(!d.simple) d.oval(pearl,k*.038-.002,.004,.110,.0023,.0023,.001,6,3);
    d.cord(hair,.0048,[[k*.017,.022,.106],[k*.039,.026,.102],[k*.058,.023,.088],[k*.067,.019,.080]]);
    if(shaikh || usthad){
      const rim=[];
      for(let i=0;i<=12;i++){
        const t=TAU*i/12;
        rim.push([k*.041+.029*Math.sin(t),.001+.022*Math.cos(t),.117]);
      }
      d.cord(shaikh?0xbb8737:ink,.0026,rim,4);
      d.cord(shaikh?0xbb8737:ink,.0025,[[0,.005,.117],[k*.013,.005,.117]],4);
      d.cord(ink,.002,[[k*.069,.007,.117],[k*.098,.01,.047],[k*.1,.009,-.012]],4);
    }
  }
  d.shape(skin,[[-.043,.011,.011,.11],[-.037,.018,.017,.111],[-.023,.012,.015,.107],[.016,.008,.005,.1]],9);
  d.cord(lips,.0027,[[-.025,-.061,.097],[-.012,-.066,.103],[0,-.067,.104],[.012,-.066,.103],[.025,-.061,.097]]);
  if(shaikh||usthad){
    const chin=shaikh?-.172:-.145;
    d.shape(beard,[[chin,.023,.028,.05],[chin+.018,.054,.064,.039],[-.10,.079,.083,.024],[-.078,.084,.089,.014]],15,.025);
    for(const k of [-1,1]){
      d.cord(beard,.015,[[k*.088,.024,.038],[k*.086,-.028,.046],[k*.072,-.072,.067],[k*.047,-.098,.082]]);
      d.cord(beard,.006,[[0,-.05,.106],[k*.02,-.05,.105],[k*.036,-.058,.096],[k*.044,-.081,.09]]);
      if(shaikh) d.cord(0xcecbc2,.003,[[k*.089,-.033,.058],[k*.075,-.068,.078],[k*.053,-.112,.096],[k*.027,-.151,.097]]);
    }
  }
  d.oval(hair,0,.031,-.044,.101,.106,.083,14);
  for(const k of [-1,1])d.oval(hair,k*.085,.039,.006,.017,.045,.044,9);
  if(shaikh){
    d.oval(0xe0e3dd,0,.117,-.009,.134,.082,.142,18);
    for(let j=0;j<4;j++){
      const pts=[];
      for(let i=0;i<=24;i++){
        const a=TAU*i/24,w=.119+.011*Math.sin(j*.95);
        pts.push([Math.sin(a)*w,.078+j*.027+.018*Math.sin(a+j*.56),Math.cos(a)*(w+.009)-.007]);
      }
      d.cord(j%2?pearl:0xf4f4eb,.023,pts,7);
    }
    d.cord(pearl,.019,[[-.107,.146,.073],[-.042,.128,.137],[.046,.089,.133],[.109,.078,.092]]);
  } else if(student || usthad){
    d.shape(pearl,[[.056,.104,.113],[.065,.111,.122],[.108,.103,.114],[.14,.084,.094],[.151,.037,.05]],18);
    for(const y of [.066,.076,.098]){
      const l=[];
      for(let i=0;i<=20;i++)l.push([.111*Math.sin(i*TAU/20),y,.121*Math.cos(i*TAU/20)]);
      d.cord(usthad&&y===.076?0x9ca59d:0xe2dcca,.0028,l,4);
    }
  } else {
    d.oval(hair,0,.091,.025,.102,.065,.094,15);
    for(let j=0;j<5;j++){
      const a=(j-2)*.037;
      d.oval(hair,a,.1+.015*Math.cos(j),.073-.011*Math.abs(j-2),.042,.047,.047,10);
    }
  }
  return d.mesh('Portrait',parent,0,.675,.022);
}

function jacket(d,p) {
  const {cloth,skin,shaikh,usthad,student,visitor,detail}=p;
  d.shape(skin,[[.415,.077,.075],[.564,.06,.066,.017],[.62,.061,.071,.015]]);
  d.shape(cloth,[[-.079,visitor?.19:.158,visitor?.15:.116],[.017,visitor?.179:.155,visitor?.134:.119],[.14,.147,.118],[.255,.157,.117],
    [.343,.184,.126,.005],[.42,.201,.115],[.472,.18,.095],[.50,.099,.074],[.513,.067,.063]],20,.015);
  d.shape(cloth,[[.468,.094,.084],[.513,.077,.074],[.534,.073,.074]],16);
  if(!d.simple){
    d.cord(detail,.003,[[0,.515,.075],[0,.484,.097],[0,.417,.119],[0,.327,.139],[0,.25,.122]]);
    for(let i=0;i<4;i++) d.oval(pearl,.005,.454-i*.051,[.112,.127,.136,.136][i],.005,.005,.004,7,3);
  }
  if(shaikh){
    d.shape(0xede6d4,[[-.067,.12,.035,.123],[.254,.096,.037,.114],[.41,.067,.024,.107],[.49,.063,.021,.077]],14);
    for(const k of [-1,1]){
      const edge=[[-.012,.152],[.17,.141],[.32,.14],[.419,.119],[.489,.092],[.512,.061]];
      const line=edge.map(([y,z],j)=>[k*(.111-.011*j),y,z]);
      d.cord(gold,.011,line);
      d.cord(0xf6df94,.0032,line.map(([a,b,c])=>[a+k*.018,b,c-.009]));
    }
  } else if(usthad){
    d.cord(0xe8ded0,.046,[[.112,.16,.129],[.131,.33,.121],[.117,.468,.076],[.095,.489,-.036],[.12,.263,-.114],[.13,.02,-.121]]);
    d.cord(0xccad73,.006,[[.098,.15,.168],[.117,.33,.16],[.109,.465,.12],[.077,.53,.019],[.087,.491,-.07],[.102,.053,-.155]]);
    for(const y of [.157,.183])d.cord(gold,.005,[[.083,y,.162],[.164,y,.158]]);
  } else if(student){
    for(const k of [-1,1]){
      d.cord(green,.006,[[.066*k,.511,.046],[.059*k,.43,.118],[.031*k,.316,.139],[0,.257,.137]]);
    }
    d.shape(0xe5ece6,[[.174,.037,.006,.138],[.26,.037,.006,.138]],10);
    d.shape(green,[[.246,.037,.007,.139],[.26,.037,.007,.139]],10);
    d.oval(0x447482,0,.224,.145,.015,.015,.003,8);
  } else {
    for(const k of [-1,1])d.cord(detail,.014,[[k*.012,.418,.12],[k*.082,.476,.092],[k*.071,.512,.034]]);
    d.cord(detail,.007,[[-.134,.324,.102],[-.056,.324,.132]]);
    d.cord(detail,.003,[[-.132,.32,.102],[-.121,.255,.087],[-.061,.256,.116],[-.056,.32,.125]]);
  }
}

function makeArm(p,parent,k,simple){
  const a=new Tailor(simple),b=new Tailor(simple);
  const {cloth,skin,detail,visitor,shaikh}=p;
  a.shape(cloth,[[-.305,.051,.055],[-.247,.061,.065],[-.142,.063,.069],[-.036,.072,.08],[.035,.069,.071],[.069,.04,.048],[.082,.011,.018]],12,.019);
  const upper=a.mesh('Sleeve',parent,k*.198,.393,0);
  b.shape(visitor?skin:cloth,[[-.264,.037,.042],[-.206,.043,.049],[-.082,.052,.058],[.013,.052,.055],[.032,.041,.039]],12,.022);
  if(visitor){
    b.shape(detail,[[-.047,.065,.064],[.012,.063,.066]],10);
    if(k<0) {
      b.shape(ink,[[-.241,.043,.048],[-.214,.043,.05]],10);
      b.oval(0xbac1c3,-.041,-.228,.01,.009,.024,.024,10);
    }
  }else{
    b.shape(shaikh?gold:detail,[[-.264,.043,.047],[-.234,.045,.05]],12);
  }
  b.shape(skin,[[-.394,.012,.018,.027],[-.374,.023,.042,.019],[-.321,.032,.052,.007],[-.277,.031,.038],[-.244,.032,.038]],10);
  b.oval(skin,-k*.021,-.316,.043,.017,.039,.019,8,5);
  return {k,upper,lower:b.mesh('Forearm',upper,0,-.281,0)};
}

function makeLeg(p,parent,k,simple){
  const a=new Tailor(simple),b=new Tailor(simple),f=new Tailor(simple);
  const {trousers,skin,visitor}=p;
  const upperColour=visitor?trousers:p.cloth;
  a.shape(upperColour,[[-.45,.061,.059],[-.383,.067,.074],[-.247,.075,.082],[-.124,.08,.084],[0,.082,.078],[.048,.067,.061]],12,.018);
  const thigh=a.mesh('Thigh',parent,k*.086,0,0);
  b.shape(upperColour,[[-.374,.05,.057],[-.305,.055,.057],[-.177,.065,.075,-.014],[-.08,.067,.073],[.013,.069,.073]],12,.024);
  if(p.shaikh) b.shape(trousers,[[-.374,.051,.058],[-.26,.061,.066]],12);
  b.shape(skin,[[-.427,.033,.036],[-.357,.04,.047]],9);
  const shin=b.mesh('Shin',thigh,0,-.42,0);
  const foot=visitor?0x294659:shoes;
  f.shape(visitor?0xe1d6c5:sole,[[-.081,.052,.118,.054],[-.073,.059,.129,.054],[-.055,.059,.129,.054]],14);
  f.oval(visitor?foot:skin,0,-.029,.056,.052,.036,.118,12);
  f.oval(visitor?foot:skin,0,-.015,.008,.047,.049,.079,10);
  for(const z of [.052,.115])f.cord(foot,.014,[[-.051,-.039,z],[-.044,.003,z],[0,z>.1?.007:.023,z],[.044,.003,z],[.051,-.039,z]],6);
  if(visitor) for(const z of [.062,.084,.106])f.cord(pearl,.003,[[-.025,.011,z],[0,.024,z],[.025,.011,z]],4);
  return {k,thigh,shin,foot:f.mesh('Foot',shin,0,-.414,0)};
}

// Two garment cuts let long tunics fold over the thighs instead of
// passing through the bench when the player sits.
function garment(p,parent,sitting,simple){
  const d=new Tailor(simple);
  const hem=p.shaikh?-.709:p.usthad?-.728:-.755;
  const colour=p.student?0xedece3:p.cloth;
  const stripe=p.shaikh?gold:p.usthad?0xddd6bb:0x9ca9a4;
  const rows=sitting?
    [[-.365,.207,.131,.407],[-.235,.205,.135,.408],[-.106,.2,.15,.386],
      [-.089,.277,.334,.194],[-.03,.259,.353,.194],[.071,.232,.33,.178],
      [.095,.174,.18,.052],[.132,.154,.119]]:
    [[hem,.235,.187],[hem+.057,.222,.173],[-.451,.203,.156],[-.26,.195,.146],[-.094,.185,.14],[.057,.168,.125],[.102,.147,.112]];
  d.shape(colour,rows,24,.038);
  const [h,w,z,offset=0]=rows[0];
  d.shape(stripe,[[h+.009,w+.002,z+.003,offset],[h+.022,w+.002,z+.003,offset]],24,.034);
  if(p.shaikh && !sitting) {
    d.shape(0xeee6d5,[[hem,.141,.037,.16],[-.3,.112,.034,.133],[.018,.105,.035,.117]],12,.017);
    for(const k of [-1,1]) d.cord(gold,.009,[[k*.145,hem,.166],[k*.12,-.398,.154],[k*.11,.031,.15]]);
  }
  return d.mesh('Cloth',parent);
}

function build(outfit,simple,variant){
  const visitor=['visitor','ruby'].includes(outfit),shaikh=outfit==='shaikh',usthad=outfit==='usthad'||outfit==='jade',student=outfit==='student';
  const [skin,shade,lips]=skinTones[variant%skinTones.length];
  const cloth=outfit==='ruby'?0x912541:outfit==='jade'?0x157156:shaikh?0x182e2d:usthad?0xf7f2dd:student?0xf9faf7:[0x5488a8,0xa26c43,0x648474,0x517183][variant%4];
  const p={visitor,shaikh,usthad,student,skin,shade,lips,cloth,
    detail:shaikh?gold:usthad?0xc4b596:student?0xbfcfd6:0x335468,
    beard:shaikh?0xa29e95:0x2b2222,hair:shaikh?0x746b62:0x231d1b,
    trousers:visitor?indigo:shaikh?0xf3ead8:0xeeeadd};
  const actor=new THREE.Group(),hips=new THREE.Group();
  actor.name='Campus • '+outfit;
  hips.name='Hips';actor.add(hips);
  const top=new Tailor(simple);
  jacket(top,p);
  const torso=top.mesh('Torso',hips);
  const head=portrait(new Tailor(simple),p,torso);
  const legs=[-1,1].map(k=>makeLeg(p,hips,k,simple));
  const arms=[-1,1].map(k=>makeArm(p,torso,k,simple));
  const coat=visitor?null:garment(p,hips,false,simple);
  const lap=visitor||simple?null:garment(p,hips,true,simple);
  const pattern=coat?.geometry.attributes.position.array.slice();
  rigs.set(actor,{hips,torso,head,legs,arms,coat,lap,pattern,skin});
  posePerson(actor,{});
  return actor;
}
const rigs=new WeakMap();

const tumblerMaterial=new THREE.MeshStandardMaterial({
  color:0xc3ecf1,transparent:true,opacity:.23,roughness:.14,side:THREE.DoubleSide,depthWrite:false
});
const down=new THREE.Vector3(0,-1,0);

// Create the glass on demand so a crowd of visitors without drinks is free
// of the extra transparent draw. All dimensions are relative to the grip.
function chayaGlass(rig){
  const cup=new THREE.Group();cup.name='Chaya';rig.torso.add(cup);
  const profile=[[0,-.071],[.029,-.071],[.033,-.067],[.036,-.049],
    [.045,.073],[.045,.076],[.042,.076],[.032,-.056],[0,-.056]];
  const glass=new THREE.Mesh(new THREE.LatheGeometry(profile.map(p=>new THREE.Vector2(...p)),20),tumblerMaterial);
  glass.name='Clear tea glass';cup.add(glass);

  const tea=new Tailor();
  tea.shape(0xc76d31,[[-.055,.031,.031],[-.03,.034,.034],[.052,.04,.04]],18);
  tea.shape(0xeeb677,[[.052,.04,.04],[.056,.04,.04]],18);
  tea.shape(0xc97f41,[[.056,.034,.034],[.0567,.034,.034]],18);
  for(let i=0;i<13;i++){
    const t=i*TAU/13,r=.034+.002*Math.sin(i*17);
    tea.oval(0xffddaa,r*Math.sin(t),.057,r*Math.cos(t),.003,.0015,.003,5,3);
  }
  const liquid=tea.mesh('Milk tea',cup);
  const details=new Tailor();
  for(const [y,r] of [[-.067,.033],[-.058,.035],[.075,.044]]){
    const rim=[];
    for(let i=0;i<=20;i++)rim.push([r*Math.sin(i*TAU/20),y,r*Math.cos(i*TAU/20)]);
    details.cord(0xcbe4df,.0022,rim);
  }
  for(const k of [-1,1])details.cord(0xdaf4ed,.0013,[[k*.025,-.05,.025],[k*.032,.069,.032]]);
  // Fingers wrap round the front of the tumbler, with the thumb behind it.
  for(let i=0;i<4;i++){
    const y=.015-i*.014;
    details.cord(rig.skin,.0078,[[-.052,y,.003],[-.041,y,.029],[-.021,y,.041],[-.006-i*.003,y,.045]],7);
  }
  details.cord(rig.skin,.011,[[-.049,.009,-.006],[-.036,.019,-.03],[-.015,.029,-.04]],8);
  details.mesh('Glass rim and fingers',cup);
  return {cup,liquid,rest:liquid.geometry.attributes.position.array.slice(),start:null,
    target:new THREE.Vector3(),axis:new THREE.Vector3(),elbow:new THREE.Vector3(),direction:new THREE.Vector3()};
}

// Called after posePerson. The shoulder and glass target are both in torso
// space, so sitting, walking and standing use the same two-link arm solve.
export function poseTea(actor,holding,sipping,time){
  const rig=rigs.get(actor);
  if(!rig)return false;
  if(!holding){
    if(rig.tea){rig.tea.cup.visible=false;rig.tea.start=null}
    return false;
  }
  const tea=rig.tea??=chayaGlass(rig);
  const {cup,liquid,rest,target,axis,elbow,direction}=tea;
  const {upper,lower}=rig.arms[0];
  cup.visible=true;
  if(!sipping)tea.start=null;
  else if(tea.start===null)tea.start=time;
  const ms=time-tea.start;
  const smooth=t=>{const u=THREE.MathUtils.clamp(t,0,1);return u*u*(3-2*u)};
  const lift=sipping?smooth(ms/640)*smooth((2000-ms)/640):0;
  const tilt=sipping?-.37*smooth((ms-520)/350)*smooth((1460-ms)/300):0;
  // The back edge of the rim stays at the lips as the glass tips.
  cup.rotation.x=tilt-rig.torso.rotation.x*(1-lift);
  const mouth=target.set(0,-.067,.107).applyQuaternion(rig.head.quaternion).add(rig.head.position);
  mouth.y-=.075*Math.cos(tilt)+.044*Math.sin(tilt);
  mouth.z-=.075*Math.sin(tilt)-.044*Math.cos(tilt);
  cup.position.set(-.304,.346,.323).lerp(mouth,lift);
  cup.position.z+=.129*lift*(1-lift);
  // Keep the surface horizontal as the glass is raised to drink.
  const slope=Math.tan(tilt);
  if(tea.slope!==slope){
    const positions=liquid.geometry.attributes.position;
    for(let i=1;i<rest.length;i+=3)if(rest[i]>0)positions.array[i]=rest[i]+rest[i+1]*slope;
    positions.needsUpdate=true;tea.slope=slope;
  }

  target.copy(cup.position);target.x-=.053;
  axis.subVectors(target,upper.position);
  const distance=axis.length(),a=.281,b=.321;
  axis.normalize();
  const along=(a*a-b*b+distance*distance)/(2*distance);
  elbow.set(-.68,-1,.35);
  elbow.addScaledVector(axis,-elbow.dot(axis)).normalize();
  elbow.multiplyScalar(Math.sqrt(Math.max(0,a*a-along*along))).addScaledVector(axis,along);
  upper.quaternion.setFromUnitVectors(down,direction.copy(elbow).normalize());
  direction.subVectors(target,upper.position).sub(elbow).normalize();
  lower.quaternion.copy(upper.quaternion).invert();
  direction.applyQuaternion(lower.quaternion);
  lower.quaternion.setFromUnitVectors(down,direction);
  return !!sipping;
}

export function createPerson(outfit='student'){
  const styles=['student','visitor','usthad','shaikh','ruby','jade'];
  if(!styles.includes(outfit))outfit='student';
  return build(outfit,false,outfit==='student'?1:0);
}

export function posePerson(group,{sitting=false,speed=0,time=0,jumping=false,swimming=false}={}){
  const rig=rigs.get(group);if(!rig)return;
  const {hips,torso,head,arms,legs,coat,lap,pattern}=rig;
  const moving=Math.min(Math.abs(speed)/3.2,1),run=Math.max(0,Math.min(1,(Math.abs(speed)-4.2)/3));
  // Integrate cadence so switching from a walk to a sprint never swaps feet.
  const dt=Math.max(0,Math.min(.16,time-(rig.lastTime??time)));
  rig.lastTime=time;
  rig.phase=(rig.phase??0)+dt*(8.7+run*4.6)*Math.min(1,.24+moving);
  const t=rig.phase,phase=Math.sin(t)*moving;
  const idle=(1-moving)*(jumping||swimming?0:1);
  const breath=Math.sin(time*2.32+group.id*.37)*idle;
  const landed=rig.airborne&&!jumping&&!swimming&&!sitting;
  if(landed)rig.landing=time;
  rig.airborne=jumping;
  const compression=rig.landing==null?0:Math.sin(PI*Math.min(1,(time-rig.landing)/.29))*(sitting||jumping||swimming?0:1);
  hips.rotation.z=sitting||swimming?0:.043*phase;
  hips.position.x=sitting||swimming?0:.026*phase;
  const reach=phase*(.52+run*.24);
  const sway=Math.sin(time*1.48+group.id)*idle;
  const gesture=Math.max(0,Math.sin(time*1.12+group.id*2.3))**4*idle;
  hips.rotation.y=sitting||swimming?0:reach*.11;
  hips.position.y=sitting?.506:.915+.037*moving*Math.abs(Math.sin(t));
  torso.rotation.x=sitting?.04:jumping?.10:run*.13;
  torso.rotation.y=(sitting?.105:.055)*sway-reach*.34;
  head.rotation.y=-torso.rotation.y*.6;
  head.rotation.x=-torso.rotation.x*.66;
  hips.position.y+=.005*breath-.059*compression;
  torso.rotation.x+=.012*breath+.18*compression;
  torso.rotation.z=-hips.rotation.z*.82+.023*sway;
  head.rotation.y+=.105*idle*Math.sin(time*.94+group.id);
  head.rotation.x+=.029*breath+.065*gesture*Math.sin(time*5.4);
  for(const {k,upper,lower} of arms){
    // Reset the previous cup pose, including any sideward elbow bend.
    if(k<0 && rig.tea){upper.rotation.y=0;lower.rotation.y=0;lower.rotation.z=0}
    upper.rotation.z=k*(sitting?.035:.075+run*.072+(jumping?.21:0));
    upper.rotation.x=sitting?-.28:jumping?-.54:k*reach*.9;
    lower.rotation.x=sitting?-1.07:jumping?-.63:-.13-moving*.28-run*.69;
    if(!swimming&&!jumping){
      const talk=k>0?gesture:0;
      upper.rotation.x+=.045*sway*k-.27*talk;
      upper.rotation.z+=k*(.12*talk+.035*moving);
      lower.rotation.x-=.50*talk+.14*Math.max(0,-k*phase);
    }
  }
  for(const {k,thigh,shin,foot} of legs){
    const lift=Math.max(0,k*Math.cos(t))*moving;
    thigh.rotation.x=sitting?-PI/2:jumping?-.42-k*.19:-k*reach-lift*.27;
    shin.rotation.x=sitting?PI/2:jumping?.74:lift*(.67+.55*run);
    thigh.rotation.x-=compression*.38;shin.rotation.x+=compression*.76;
    foot.rotation.x=-(thigh.rotation.x+shin.rotation.x)+lift*.32-.11*Math.max(0,k*phase);
  }
  if(swimming){
    // Raise the shoulders to the surface and sweep both arms back. The
    // hips stay lower while treading water, with a small alternating kick.
    const cycle=time*(2.7+moving*2.1),sweep=Math.sin(cycle);
    hips.position.y=.926+.245*moving+.029*Math.sin(time*3.3);
    torso.rotation.x=.52+.59*moving+.055*sweep;
    torso.rotation.y=.06*Math.cos(cycle);
    head.rotation.x=-torso.rotation.x*.92;
    for(const {k,upper,lower} of arms){
      upper.rotation.z=k*(.79+.48*Math.cos(cycle));
      upper.rotation.x=-torso.rotation.x-1.32-.25*sweep;
      lower.rotation.x=-.25+.32*sweep;
    }
    for(const {k,thigh,shin,foot} of legs){
      thigh.rotation.x=.35+.5*moving+.25*k*Math.cos(cycle*2);
      shin.rotation.x=.41+.33*k*Math.sin(cycle*2);
      foot.rotation.x=.48;
    }
  }
  if(lap)lap.visible=sitting;
  if(coat){
    coat.visible=!sitting;
    if(!sitting) {
      const position=coat.geometry.attributes.position;
      for(let i=0;i<pattern.length;i+=3){
        const x=pattern[i],f=Math.max(0,-pattern[i+1]);
        const shift=f*(Math.max(-1,Math.min(1,x*8))*reach+(jumping?.17:0));
        position.array[i+2]=pattern[i+2]+shift;
        position.array[i+1]=pattern[i+1]+Math.abs(shift)*.25;
      }
      position.needsUpdate=true;
    }
  }
}

// NPCs use lower resolution geometry. Bake one draw per little conversation
// group so the renderer can skip the groups outside its field of view.
import {groups,visitors} from './visitors.js';
import {advanceCrowds} from './crowd-motion.js';
export function addPeople(scene,register=()=>{}){
  const crowd=new THREE.Group();
  crowd.name='Campus visitors';
  let counter=0;
  const live=[];
  for(const [style,x,y,z,angle] of groups.flat()){
    const person=build(style,true,counter++);
    person.scale.setScalar([.976,1.034,.948,1][counter%4]);
    person.name='Walking visitor '+counter;
    const tag=register(style,x,y+1.84*person.scale.y,z);
    person.position.set(x,y,z);person.rotation.y=angle;
    person.updateMatrixWorld(true);
    const pieces=[];
    person.traverseVisible(o=>{if(o.isMesh)pieces.push(o.geometry.clone().applyMatrix4(o.matrixWorld))});
    const distant=new THREE.Mesh(mergeGeometries(pieces),fabric);
    for(const piece of pieces)piece.dispose();
    distant.geometry.translate(-x,-y,-z).rotateY(-angle);
    distant.position.copy(person.position);distant.rotation.y=angle;
    person.visible=false;crowd.add(person,distant);
    live.push({person,tag,distant,seed:counter});
  }
  // Walk on the galleries, separated from motor traffic. The two lanes
  // have different endpoints and a short pause at each turn.
  const walkers=[['student',-18,-8,-73.44,.90],['visitor',12,27,-73.55,.90],
    ['usthad',-17,-9,-73.38,4.05]].map(([style,a,b,z,y],i)=>{
      const body=build(style,true,i+1);crowd.add(body);
      body.name='Gallery walker '+i;
      const tag=register(style,a,y+1.86,z);
      return {body,tag,a,b,z,y,pace:1.26+.12*i};
    });
  scene.add(crowd);
  let last=-Infinity;
  return (ms,viewer,compact,now)=>{
    if(ms-last<(compact?65:33))return false;
    last=ms;
    const t=ms/1000;
    advanceCrowds(now);
    const positions=visitors(now);
    for(const [i,{person,tag,distant,seed}] of live.entries()){
      const {x,y,z,yaw,speed}=positions[i];
      if(tag){tag.position.x=x;tag.position.z=z}
      const distance=Math.hypot(viewer.x-x,viewer.z-z);
      const close=distance<(compact?9:25);
      if(compact&&distance>55){person.visible=distant.visible=false;continue}
      person.visible=close;distant.visible=!close;
      const model=close?person:distant;
      model.position.set(x,y+(close?0:.024*speed*Math.abs(Math.sin(t*4))),z);
      model.rotation.y=yaw;
      if(!close)continue;
      const u=t+seed*1.74,wave=speed?0:Math.max(0,Math.sin(u*1.13))**2;
      posePerson(person,{time:t,speed:speed*1.6});
      const {head,arms,torso}=rigs.get(person);
      head.rotation.x+=wave*.1*Math.sin(5*u);
      if(!speed)torso.rotation.y=.1*Math.sin(u);
      const arm=arms[seed%2];
      const hello=Math.hypot(viewer.x-x,viewer.z-z)<4 && seed%2===0;
      arm.upper.rotation.x-=wave*(hello?1.1:.46);
      arm.lower.rotation.x-=wave*(hello?1.42:.91);
      arm.upper.rotation.z+=arm.k*wave*(hello?.65+.26*Math.sin(u*9):.23);
    }
    walkers.forEach(({body,tag,a,b,z,y,pace},i)=>{
      const seconds=(b-a)/pace,half=seconds+.65,u=(t+i*3.6)%(2*half),back=u>=half;
      const elapsed=u%half,turn=Math.max(0,(elapsed-seconds)/.65);
      const x=(back?b:a)+(back?-1:1)*pace*Math.min(seconds,elapsed);
      body.position.set(x,y,z);
      body.rotation.y=(back?-1:1)*PI*(.5-turn*turn*(3-2*turn));
      if(tag)tag.position.x=x;
      if(Math.hypot(viewer.x-x,viewer.z-z)<40){
        posePerson(body,{time:t,speed:turn?0:pace*1.66});
      }
    });
    return true;
  };
}

// Draw overflow visitors in one animated batch per outfit and posture.
// Nearby players keep the full joint rig, interactions and glass animation.
export function remoteCrowd(scene){
  const batches=new Map(),dummy=new THREE.Object3D();
  const clock={value:0};
  const cloth=new THREE.MeshLambertMaterial({vertexColors:true});
  cloth.onBeforeCompile=shader=>{
    shader.uniforms.campusClock=clock;
    shader.vertexShader='uniform float campusClock; attribute vec2 motion;\n'+shader.vertexShader.replace('#include <begin_vertex>',`
      #include <begin_vertex>
      float stride=sin(campusClock*9.+motion.y)*motion.x;
      float side=sign(position.x);
      float leg=clamp(.91-position.y,0.,1.);
      float arm=smoothstep(.14,.25,abs(position.x))*smoothstep(.82,.98,position.y)*(1.-smoothstep(.98,1.39,position.y));
      float swing=side*stride;
      transformed.z+=swing*(leg*.38-arm*.18);
      transformed.y+=abs(stride)*.028+leg*max(0.,swing)*.09;
      transformed.x+=.008*sin(campusClock*2.+motion.y)*smoothstep(.87,1.7,position.y);
    `);
  };
  function make(outfit,pose){
    const model=build(outfit,true,outfit==='student'?1:0);
    posePerson(model,{sitting:pose==='sit',swimming:pose==='swim',time:0});
    model.updateMatrixWorld(true);
    const pieces=[];
    model.traverseVisible(o=>{if(o.isMesh)pieces.push(o.geometry.clone().applyMatrix4(o.matrixWorld))});
    const geometry=mergeGeometries(pieces);
    for(const g of pieces)g.dispose();
    // Collapse sub-pixel detail on faces and clothing for the distant tier.
    const points=geometry.attributes.position,remap=[],cells=new Map(),indices=[];
    for(let i=0;i<points.count;i++){
      const key=[points.getX(i),points.getY(i),points.getZ(i)].map(v=>Math.round(v*23)).join('/');
      if(!cells.has(key))cells.set(key,i);
      remap.push(cells.get(key));
    }
    const src=geometry.index.array;
    for(let i=0;i<src.length;i+=3){
      const a=remap[src[i]],b=remap[src[i+1]],c=remap[src[i+2]];
      if(a!==b&&b!==c&&c!==a)indices.push(a,b,c);
    }
    geometry.setIndex(indices);
    const motion=new THREE.InstancedBufferAttribute(new Float32Array(200),2);
    geometry.setAttribute('motion',motion);
    const mesh=new THREE.InstancedMesh(geometry,cloth,100);
    mesh.name='Online visitors / '+outfit+' / '+pose;
    mesh.count=0;mesh.frustumCulled=false;scene.add(mesh);
    return mesh;
  }
  return {
    begin(time){
      clock.value=time*.001;
      for(const m of batches.values())m.count=0;
    },
    add(g){
      const p=g.state,pose=p.pose==='sit'||p.pose==='swim'?p.pose:'stand';
      const key=p.outfit+pose;
      let m=batches.get(key);
      if(!m){m=make(p.outfit,pose);batches.set(key,m)}
      const index=m.count++;
      dummy.position.set(g.x,g.y,g.z);
      dummy.rotation.set(0,g.yaw+Math.PI,0);dummy.updateMatrix();
      m.setMatrixAt(index,dummy.matrix);
      m.geometry.attributes.motion.setXY(index,pose==='stand'?Math.min(1,Math.abs(p.speed)/3):0,p.id.charCodeAt(0));
    },
    finish(){
      for(const m of batches.values()){
        m.visible=!!m.count;
        if(m.count){m.instanceMatrix.needsUpdate=true;m.geometry.attributes.motion.needsUpdate=true}
      }
    }
  };
}
