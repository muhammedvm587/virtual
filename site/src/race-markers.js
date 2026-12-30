import * as T from 'three';
import {raceCourses} from './race-courses.js';
import {roadPoint,roadHeight} from './roads.js';
import {pondBounds} from './pond-layout.js';

// The markers belong to the current player's checkpoint sequence. They
// stay out of the static campus and the ordinary walk around the pond.
export function buildRaceMarkers(scene){
  const track=new T.Group(),gate=new T.Group(),buoy=new T.Group();
  track.name='Race markers';track.visible=false;track.add(gate,buoy);scene.add(track);
  const solid=color=>new T.MeshBasicMaterial({color});
  const ink=solid(0x082a32),white=solid(0xfff9db),gold=solid(0xffca54),teal=solid(0x29e2c1);
  const cube=new T.BoxGeometry();
  function bar(parent,x,y,z,w,h,d,mat){
    const mesh=new T.Mesh(cube,mat);
    mesh.position.set(x,y,z);mesh.scale.set(w,h,d);
    parent.add(mesh);return mesh;
  }
  function board(parent,w,h,px,py,y){
    const paper=document.createElement('canvas');paper.width=px;paper.height=py;
    const pen=paper.getContext('2d'),texture=new T.CanvasTexture(paper);texture.colorSpace=T.SRGBColorSpace;
    const face=new T.Mesh(new T.PlaneGeometry(w,h),new T.MeshBasicMaterial({map:texture,transparent:true}));
    face.position.set(0,y,.14);parent.add(face);
    return text=>{
      pen.clearRect(0,0,px,py);
      pen.fillStyle='#082a32';pen.strokeStyle='#ffce6c';pen.lineWidth=py*.048;
      pen.beginPath();pen.roundRect(py*.035,py*.035,px-py*.07,py*.93,py*(px===py?.465:.18));pen.fill();pen.stroke();
      pen.font='bold '+Math.floor(py*.57)+'px Arial';pen.textAlign='center';pen.textBaseline='middle';
      pen.fillStyle='#fff9e3';pen.fillText(text,px/2,py*.526,px-py*.3);texture.needsUpdate=true;
    };
  }
  const banner=board(gate,4.9,.97,760,150,4.26);
  const frame=new T.Group();gate.add(frame);
  for(const s of [-1,1]){
    bar(frame,s*.5,2,0,.023,4,.24,ink);
    bar(frame,s*.5,2,.132,.012,4,.025,teal);
    for(let j=0;j<3;j++){
      const arrow=bar(frame,s*.5,1+j*.87,.174,.042,.2,.038,gold);
      arrow.rotation.z=-s*.32;
    }
  }
  bar(frame,0,4.22,0,1.025,.28,.17,teal);
  const stripes=new T.Group();frame.add(stripes);
  for(let j=0;j<18;j++)for(let k=0;k<2;k++)bar(stripes,(j-8.5)/18,.032,k*.43,1/18,.02,.43,(j+k)%2?white:ink);
  const path=new T.Group();track.add(path);
  for(let i=0;i<5;i++){
    const arrow=new T.Group();path.add(arrow);
    for(const side of [-1,1]){
      const wing=bar(arrow,.36*side,0,0,.86,.024,.18,i===0?gold:teal);
      wing.rotation.y=-side*.53;
    }
  }
  const ring=new T.Mesh(new T.TorusGeometry(1.4,.095,8,52),gold);buoy.add(ring);
  for(let j=0;j<10;j++){
    const tape=new T.Mesh(new T.TorusGeometry(1.4,.1,7,5,.21),white);
    tape.rotation.z=j*Math.PI/5;buoy.add(tape);
  }
  const number=board(buoy,.95,.95,144,144,1.92);
  let key='';
  function update(kind,passed,player){
    const course=raceCourses[kind],point=course?.points[passed];
    track.visible=!!point;
    if(!point){key='';return}
    const swim=kind==='swim';
    gate.visible=path.visible=!swim;buoy.visible=swim;
    if(key!==kind+passed){
      key=kind+passed;
      const finish=passed===course.points.length-1;
      if(swim){
        buoy.position.set(point.x,pondBounds.level+.43,point.z);number(passed+1);
        ring.material=finish?teal:gold;
      }else{
        gate.position.set(point.x,roadHeight,point.z);
        gate.rotation.y=Math.atan2(point.nz*point.direction,-point.nx*point.direction);
        frame.scale.x=point.width*2;
        banner(finish?'FINISH':'GATE  '+String(passed+1).padStart(2,'0')+' / '+course.points.length);
        stripes.visible=finish;
        path.children.forEach((chevron,i)=>{
          const p=roadPoint(point.at+point.direction*(i-2)*4.1);
          chevron.position.set(p.x,roadHeight+.049,p.z);
          chevron.rotation.y=Math.atan2(p.nz*point.direction,-p.nx*point.direction);
        });
      }
    }
    if(swim)buoy.rotation.y=Math.atan2(player.x-point.x,player.z-point.z);
  }
  return {update};
}
