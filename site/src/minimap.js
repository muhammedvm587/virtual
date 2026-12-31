// Corner map: a top view of the loaded campus, with live position markers.
import {ships,seaBounds,boulevard} from './coast-plan.js';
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
    if(me.z>196){
      const unit=300/(2*seaBounds.half),sx=x=>165+x*unit,sz=z=>62+(z-179)*unit;
      ctx.save();ctx.fillStyle='#073748';ctx.fillRect(0,0,w,h);
      ctx.fillStyle='#11657a';ctx.fillRect(15,62,300,300);
      ctx.fillStyle='#efd299';ctx.fillRect(15,54,300,8);
      ctx.font='bold 19px Arial';ctx.textAlign='center';ctx.fillText('↑  SUNSET BEACH',165,36);
      for(const v of ships)ctx.fillRect(sx(v.dock)-1,62,3,19);
      for(const p of [...others,...fleet])if(p.z>179){
        ctx.fillStyle=p.ship?'#fff':'#61e6e0';ctx.fillRect(sx(p.x)-3,sz(p.z)-3,6,6);
      }
      ctx.fillStyle='#fff';ctx.fillText('OPEN SEA',165,407);
      ctx.translate(sx(me.x),sz(me.z));ctx.rotate(-me.yaw);ctx.fillStyle='#ffb443';
      ctx.beginPath();ctx.moveTo(0,-11);ctx.lineTo(8,9);ctx.lineTo(0,5);ctx.lineTo(-8,9);ctx.closePath();ctx.fill();ctx.restore();return;
    }
    if(me.z>54){
      ctx.save();ctx.translate(165,110);
      ctx.fillStyle='#467c59';ctx.fillRect(-165,-110,330,450);
      ctx.fillStyle='#e1c683';ctx.fillRect(-165,164,330,15);
      ctx.fillStyle='#117a94';ctx.fillRect(-165,179,330,161);
      ctx.strokeStyle='#313c46';ctx.lineJoin='round';ctx.lineWidth=22;
      ctx.beginPath();ctx.moveTo(-60,54);
      for(const [x,z] of boulevard)ctx.lineTo(x,z);
      ctx.closePath();ctx.moveTo(18,54);ctx.lineTo(18,152);ctx.stroke();
      ctx.strokeStyle='#ffd98f';ctx.lineWidth=2;ctx.stroke();
      ctx.fillStyle='#ffce7f';ctx.fillRect(-3,178,6,18);
      for(const v of ships)ctx.fillRect(v.dock-2,178,4,58);
      ctx.fillStyle='#fff';ctx.textAlign='center';ctx.font='bold 18px Arial';
      ctx.fillText('↑  Campus',0,22);ctx.fillText('Market',-43,132);
      ctx.fillText('Beach',-63,201);ctx.fillText('Pier',36,202);
      ctx.fillStyle='#124858';ctx.fillText('P',18,178);ctx.fillText('P',-18,178);
      for(const v of [...fleet,...others])if(v.z>53){
        ctx.fillStyle=v.boat?'#fff':'#4cfde2';ctx.fillRect(v.x-3,v.z-3,6,6);
      }
      ctx.translate(me.x,me.z);ctx.rotate(-me.yaw);ctx.fillStyle='#ffad46';ctx.strokeStyle='#122838';
      ctx.beginPath();ctx.moveTo(0,-13);ctx.lineTo(9,10);ctx.lineTo(0,5);ctx.lineTo(-9,10);ctx.closePath();
      ctx.fill();ctx.stroke();ctx.restore();return;
    }
    const follow=me.x-Math.max(-40,Math.min(40,me.x));
    x0=Math.max(0,Math.min(background.width-w,follow*3+117));
    z0=Math.max(0,Math.min(background.height-h,me.z>25?(me.z-25)*3+6:6));
    ctx.drawImage(background,x0,z0,w,h,0,0,w,h);
    ctx.fillStyle='#324454';ctx.fillRect(px(-73),pz(9.25),162,119);
    ctx.strokeStyle='#eef1e3';ctx.lineWidth=1;
    for(const x of [-70,-66,-62,-58,-54,-38,-34,-30,-26,-22]){
      ctx.beginPath();ctx.moveTo(px(x),pz(12));ctx.lineTo(px(x),pz(20));ctx.stroke();
    }
    ctx.fillStyle='#036a83';ctx.fillRect(px(-46)-14,pz(26)-14,28,28);
    ctx.fillStyle='white';ctx.font='bold 22px Arial';ctx.textAlign='center';ctx.textBaseline='middle';
    ctx.fillText('P',px(-46),pz(26));
    for(const [x,z,number] of [[-2,43,'49'],[62,26,'50']]){
      ctx.fillStyle='#126345';ctx.fillRect(px(x)-13,pz(z)-11,26,22);
      ctx.fillStyle='white';ctx.font='bold 17px Arial';ctx.fillText(number,px(x),pz(z));
    }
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
