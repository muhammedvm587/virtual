// Corner map: a top view of the loaded campus, with live position markers.
import {roads,houses,ground} from './coast-plan.js';
import {spots} from './quiz-spots.js';
// Three.js X runs right on the map and -Z (into campus) runs up.
export const mapArea={west:-94,east:94,north:-112,south:63};

export function createMinimap(canvas,background){
  const ctx=canvas.getContext('2d');
  const {west,east,north,south}=mapArea;
  const w=canvas.width=330,h=canvas.height=450;
  let x0=0,z0=0;
  const px=x=>(x-west)/(east-west)*background.width-x0;
  const pz=z=>(z-north)/(south-north)*background.height-z0;
  let last='',next=0;
  return function draw(me,others,fleet=[]){
    const now=performance.now();if(now<next)return;next=now+85;
    const key=(me.floor>=3.9?'1':'0')+[me,...others,...fleet].map(p=>[p.x.toFixed(1),p.z.toFixed(1),(p.yaw||0).toFixed(1)]).join();
    if(key===last)return;
    last=key;
    if(me.x< -75||me.x>151||me.z< -110||me.z>198||(me.x>53&&me.z< -32)){
      ctx.save();
      ctx.fillStyle='#153437';ctx.fillRect(0,0,w,h);
      ctx.textAlign='center';ctx.fillStyle='#fff';ctx.font='bold 30px Arial';
      ctx.fillText('Main gate',165,70);
      ctx.fillText(Math.round(Math.hypot(me.x,me.z-6))+' m',165,404);
      ctx.translate(165,225);
      ctx.rotate(Math.atan2(-me.x,me.z-6)+me.yaw);
      ctx.fillStyle='#ffce80';ctx.beginPath();ctx.moveTo(0,-102);
      ctx.lineTo(68,65);ctx.lineTo(0,31);ctx.lineTo(-68,65);ctx.closePath();
      ctx.fill();ctx.restore();return;
    }
    if(me.z>9||me.x>62){
      ctx.save();ctx.fillStyle='#677e52';ctx.fillRect(0,0,w,h);
      ctx.translate(165,225);ctx.scale(1.7,1.7);ctx.translate(-me.x,-me.z);
      const path=poly=>{ctx.beginPath();for(const [x,z] of poly)ctx.lineTo(x,z)};
      path(ground);ctx.fillStyle='#b79769';ctx.fill();
      for(const line of roads){
        path(line);ctx.strokeStyle='#494f53';ctx.lineWidth=8;ctx.lineCap='round';ctx.stroke();
      }
      ctx.fillStyle='#494f53';ctx.fillRect(-69,2,140,8);
      ctx.fillStyle='#e1d9c0';for(const [,poly] of houses){path(poly);ctx.fill()}
      ctx.fillStyle='white';ctx.textAlign='center';ctx.font='bold 10px Arial';
      ctx.fillStyle='#307d9d';ctx.fillRect(10,14,29.1,19.5);
      ctx.fillStyle='#d8d4bc';ctx.fillRect(41,10,25,27);
      ctx.font='bold 7px Arial';ctx.fillStyle='#142a33';
      ctx.fillText('Masjid',53,24);ctx.fillText('Seethi Sahib School',121,134);ctx.fillText('P',115,94);
      ctx.fillStyle='white';ctx.fillText('Life Line Mart',47,85);ctx.fillText('CP',11,38);ctx.fillText('↑ Campus',0,0);
      for(const p of [...others,...fleet]){ctx.fillStyle=p.id?'#ffd693':'#5aedcb';ctx.fillRect(p.x-2,p.z-2,4,4)}
      ctx.translate(me.x,me.z);ctx.rotate(-me.yaw);
      path([[0,-8],[6,6],[0,3],[-6,6]]);ctx.closePath();ctx.fillStyle='#ffcb6b';ctx.fill();
      ctx.lineWidth=1;ctx.strokeStyle='#142927';ctx.stroke();ctx.restore();return;
    }
    const follow=me.x-Math.max(-40,Math.min(40,me.x));
    x0=Math.max(0,Math.min(background.width-w,follow*3+117));
    z0=Math.max(0,Math.min(background.height-h,me.z>25?(me.z-25)*3+6:6));
    ctx.drawImage(background,x0,z0,w,h,0,0,w,h);
    ctx.fillStyle='#993b2e';ctx.fillRect(px(11.5)-15,pz(36)-12,30,24);
    ctx.fillStyle='#fff';ctx.font='bold 16px Arial';ctx.textAlign='center';ctx.fillText('CP',px(11.5),pz(36)+6);
    for(const v of fleet){
      ctx.save();ctx.translate(px(v.x),pz(v.z));ctx.rotate(-v.yaw);
      ctx.fillStyle=v.heavy?'#ffbd59':'#abdfff';ctx.strokeStyle='#092932';ctx.lineWidth=1.4;
      ctx.beginPath();ctx.rect(-v.width*1.5,-v.length*1.5,v.width*3,v.length*3);ctx.fill();ctx.stroke();ctx.restore();
    }
    ctx.textAlign='center';ctx.textBaseline='middle';ctx.font='bold 20px Arial';
    const upper=me.floor>=3.9;
    const stops=upper?[[-12,-79,'11'],[2,-92,'18']]:
      [[-25,-78,'08'],[-4.32,-74,'↑'],[13,-78,'09'],[25,-86,'22'],[33,-78,'30'],[-11,-92,'12'],[2,-92,'13'],[20.85,-4,'23']];
    for(const [x,z,label] of stops){
      ctx.fillStyle='#092932ed';ctx.fillRect(px(x)-13,pz(z)-11,26,22);
      ctx.fillStyle='#fff5d5';ctx.fillText(label,px(x),pz(z));
    }
    for(const s of spots)if((s.floor>=3.9)===upper){
      ctx.fillStyle='#ffda91';ctx.strokeStyle='#112b32';ctx.lineWidth=2;
      ctx.beginPath();ctx.arc(px(s.x)+14,pz(s.z)+13,11,0,Math.PI*2);ctx.fill();ctx.stroke();
      ctx.fillStyle='#112b32';ctx.fillText('?',px(s.x)+14,pz(s.z)+14);
    }
    if(me.z<-62){
      ctx.fillStyle='#072b34';ctx.fillRect(8,8,76,30);
      ctx.fillStyle='#ffdf94';ctx.fillText(upper?'1F':'G',46,24);
    }
    ctx.lineWidth=2;ctx.strokeStyle='#062930';
    ctx.fillStyle='#5aedcb';
    for(const p of others){
      ctx.beginPath();ctx.arc(Math.min(w-6,Math.max(6,px(p.x))),Math.min(h-6,Math.max(6,pz(p.z))),6,0,Math.PI*2);ctx.fill();ctx.stroke();
    }
    ctx.save();
    ctx.translate(px(me.x),pz(me.z));ctx.rotate(-me.yaw);
    ctx.fillStyle='#ffda91';
    ctx.beginPath();ctx.moveTo(0,-13);ctx.lineTo(9,10);ctx.lineTo(0,5);ctx.lineTo(-9,10);ctx.closePath();
    ctx.fill();ctx.stroke();
    ctx.restore();
  };
}
