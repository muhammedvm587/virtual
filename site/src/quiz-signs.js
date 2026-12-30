import * as T from 'three';
import {spots,plaquePosition} from './quiz-spots.js';

function artwork(){
  const tile=document.createElement('canvas');
  tile.width=720;tile.height=480;
  const g=tile.getContext('2d');
  const gold='#f3cd82',cream='#fff9e8';
  g.fillStyle='#103e41';g.fillRect(0,0,720,480);
  g.lineWidth=4;g.strokeStyle=gold;g.strokeRect(15,15,690,450);
  g.textAlign='center';g.textBaseline='middle';
  g.fillStyle=gold;g.font='bold 32px Arial';
  g.fillText('D A R U L   F A L A H',360,79);
  g.fillStyle=cream;g.font='bold 126px Georgia';
  g.fillText('K  •  Quiz',360,206);
  g.fillStyle=gold;g.fillRect(120,296,480,3);
  g.beginPath();g.arc(224,373,39,0,2*Math.PI);g.fill();
  g.lineWidth=3;g.strokeStyle='#8d652e';
  g.beginPath();g.arc(224,373,30,0,2*Math.PI);g.stroke();
  g.fillStyle='#815419';g.font='bold 39px Georgia';g.fillText('✦',224,373);
  g.fillStyle=gold;g.font='bold 58px Arial';g.fillText('10 coins',405,373);
  const map=new T.CanvasTexture(tile);map.colorSpace=T.SRGBColorSpace;
  return new T.MeshBasicMaterial({map});
}

export function quizSigns(scene,extras){
  const face=artwork(),frame=new T.MeshLambertMaterial({color:0xb68649});
  const board=new T.BoxGeometry(1.018,.688,.065),print=new T.PlaneGeometry(.99,.66);
  for(const spot of spots){
    const {x,z}=plaquePosition(spot),y=spot.floor+1.59;
    const sign=new T.Mesh(board,frame);sign.name=spot.label;
    sign.position.set(x,y,z);sign.rotation.y=spot.yaw;
    const label=new T.Mesh(print,face);label.position.z=.034;
    sign.add(label);scene.add(sign);
    // The plaques are mounted flush. Cover their three-centimetre forward
    // projection without adding posts or barriers in the walking lane.
    const side=spot.yaw!==0;
    extras.push({x,z,w:side?.069:1.018,d:side?1.018:.069,minY:y-.344,maxY:y+.344});
  }
}
