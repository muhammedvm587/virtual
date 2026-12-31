import * as T from 'three';
import {pondBounds,pondEntry,stairEnd} from './pond-layout.js';

const finish=[pondEntry.x,stairEnd+1.8];
export const courses=[
  {name:'Buoy sprint',limit:45,points:[[4.5,26.4],[-4,29],[-4,21.5],[.4,24.8],finish]},
  {name:'Pond circuit',limit:75,points:[[10,24],[15.4,18.4],[15.4,29.8],[5.5,30.6],[-6,29.9],[-6.2,18.7],[.2,20.8],finish]}
];
for(const course of courses)for(const point of course.points){
  if(point!==finish)point[0]+=pondEntry.x-4.5;
}
const byId=id=>document.getElementById(id);
export function swimmingCourse(scene,player,notify){
  const group=new T.Group();group.name='Swim challenge';group.visible=false;scene.add(group);
  const level=pondBounds.level;
  const gold=new T.MeshBasicMaterial({color:0xffbf35});
  const stripe=new T.MeshBasicMaterial({color:0xfffbdf});
  const hoop=new T.Mesh(new T.TorusGeometry(1.08,.079,9,56),gold);
  group.add(hoop);
  for(let k=0;k<8;k++){
    const tape=new T.Mesh(new T.TorusGeometry(1.08,.083,8,6,.18),stripe);
    tape.rotation.z=k*Math.PI/4;hoop.add(tape);
  }
  const marker=document.createElement('canvas');marker.width=marker.height=128;
  const pen=marker.getContext('2d'),texture=new T.CanvasTexture(marker);texture.colorSpace=T.SRGBColorSpace;
  const disc=new T.Sprite(new T.SpriteMaterial({map:texture,depthWrite:false}));
  disc.scale.set(.74,.74,1);group.add(disc);
  const panel=byId('swim-panel'),race=byId('race'),select=byId('course'),guide=byId('guide');
  const stats=byId('race-stats'),direction=byId('bearing'),range=byId('range');
  let index=0,passed=0,elapsed=0,entered=false,running=false;
  const recordKey=()=>'df-swim-v1-'+index;
  function best(){
    try{return Number(localStorage.getItem(recordKey()))||0}catch{return 0}
  }
  function controls(){
    const record=best();
    const touch=byId('app').classList.contains('touch');
    race.textContent=(running?'Stop':'Start')+(touch?'':' · C');
    select.hidden=running;select.textContent=courses[index].name+(touch?' ⇄':' · B');
    stats.textContent=running?'':courses[index].points.length+' rings · '+courses[index].limit+' s'+(record?'  •  Best '+record.toFixed(1)+' s':'');
    group.visible=running;
  }
  function target(){
    const [x,z]=courses[index].points[passed];
    group.position.set(x,level+.43,z);
    pen.clearRect(0,0,128,128);pen.beginPath();pen.arc(64,64,58,0,2*Math.PI);
    pen.fillStyle='#073945';pen.fill();pen.lineWidth=8;pen.strokeStyle='#ffc549';pen.stroke();
    pen.fillStyle='#fffbe5';pen.textAlign='center';pen.textBaseline='middle';pen.font='bold 70px Arial';
    pen.fillText(passed+1,64,68);texture.needsUpdate=true;
  }
  function choose(){
    if(player.z>179 || !player.swimming || running)return;
    index=(index+1)%courses.length;controls();
  }
  function start(){
    if(player.z>179 || !player.swimming)return;
    running=!running;passed=0;elapsed=0;
    if(running){target();notify('Swim through the numbered rings in order. Follow the gold arrow.',2700)}
    controls();
  }
  race.onclick=start;select.onclick=choose;
  function step(dt){
    const swim=player.z<179&&player.swimming;
    if(entered!==swim){
      entered=swim;panel.hidden=!swim;running=false;controls();
      document.getElementById('app').classList.toggle('swimming',swim);
      byId('run').textContent=swim?'Fast':'Run';
      if(swim)notify('Swim freely or enter a race in Races. Use Shift or Fast to speed up.',3400);
    }
    if(!swim)return;
    const course=courses[index];
    if(running){
      elapsed+=dt;
      if(elapsed>course.limit){
        running=false;controls();notify('Time up. Try another swim or switch courses.',3400);
      }else{
        const [x,z]=course.points[passed];
        if(Math.hypot(player.x-x,player.z-z)<1.28){
          if(++passed===course.points.length){
            running=false;
            const record=best(),won=!record || elapsed<record;
            if(won)try{localStorage.setItem(recordKey(),elapsed)}catch{}
            notify(course.name+' complete in '+elapsed.toFixed(1)+' s'+(won?' · New best!':'!'),5200);
            controls();
          }else target();
        }
        if(running)stats.textContent=course.name+'   '+passed+'/'+course.points.length+'   ·   '+Math.ceil(course.limit-elapsed)+' s';
      }
    }
    const [x,z]=running?course.points[passed]:[pondEntry.x,stairEnd-.55];
    const dx=x-player.x,dz=z-player.z;
    const desired=Math.atan2(-dx,-dz);
    direction.style.transform='rotate('+(player.yaw-desired)+'rad)';
    const distance=Math.ceil(Math.hypot(dx,dz));
    range.textContent=(running?'Ring '+(passed+1):'Steps')+' · '+distance+' m';
    guide.title=running?'Direction to the next ring':'Direction to the exit steps';
    if(running){
      group.rotation.y=Math.atan2(-dx,-dz);
      const bob=.072*Math.sin(elapsed*3);
      hoop.position.y=bob;disc.position.y=1.51+bob;
    }
  }
  function reset(){
    entered=false;running=false;passed=0;panel.hidden=true;group.visible=false;
    byId('app').classList.remove('swimming');byId('run').textContent='Run';
  }
  return {step,choose,start,reset,get status(){return {running,course:courses[index].name,passed,best:best()}}};
}
