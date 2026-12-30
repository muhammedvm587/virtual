import * as T from 'three';

// Stage and courtyard dressing from WA0087 and WA0089. Keep the stage deck,
// stairs, paraphernalia behind the LED wall and the front truss from Blender.
export function finishSetup(campus){
  const remove=[];
  campus.traverse(o=>{
    if(/^Chair.stack/i.test(o.name) && o.getWorldPosition(new T.Vector3()).z<-40)remove.push(o);
    if(!o.isMesh || !o.material.name.startsWith('Stage |'))return;
    const g=o.geometry, p=g.attributes.position;
    const point=new T.Vector3(),inverse=o.matrixWorld.clone().invert();
    const keep=[], skip=new Uint8Array(p.count);
    for(let i=0;i<p.count;i++){
      point.fromBufferAttribute(p,i).applyMatrix4(o.matrixWorld);
      const {x,y,z}=point,d=Math.abs(z+51);
      // Clear the flight cases, deck speaker stacks, assembly boards and old lamps.
      if((/cabinets|grille|brackets|truss/.test(o.material.name) &&
        ((x>-16.6 && x<-14.7 && y<1.4 && d<6.65) ||
         (x>-19 && x<-17.75 && d>6.25 && y>1.1) ||
         (x>-14.6 && d>6.45 && d<7.25 && y<.6))) ||
         (/boards|tape/.test(o.material.name) && x>-18) ||
         (x>-14.52 && x<-13.45 && d<7.54 && y>2.72 && y<3.6 && !/truss/.test(o.material.name)))
        skip[i]=1;
      if(x>-14.45 && x<-13.43 && d<7.86 && y>2.25 && y<2.95){
        // Only shift the horizontal lattice, leaving both posts vertical.
        if(/truss/.test(o.material.name) && d<=7.84){
          point.y+=3.17;point.applyMatrix4(inverse);p.setXYZ(i,point.x,point.y,point.z);
        }
      }
    }
    const ids=g.index.array;
    for(let j=0;j<ids.length;j+=3){
      if(skip[ids[j]] && skip[ids[j+1]] && skip[ids[j+2]])continue;
      keep.push(ids[j],ids[j+1],ids[j+2]);
    }
    if(!keep.length)remove.push(o);
    else {g.setIndex(keep);p.needsUpdate=true;g.computeBoundingBox();g.computeBoundingSphere()}
  });
  for(const o of remove)o.removeFromParent();
}

export function ceremony(scene,box,canvasMap,surface,extras){
  const trim=0xd2a14b,cream=0xffefc8,iron=0x222637;
  function panel(map,x,y,z,w,h){return surface(scene,map,x,y,z,w,h,Math.PI/2)}
  function solid(x,z,w,d){
    extras.push({x,z,w,d,minY:0,maxY:3});
  }
  const blue=canvasMap(2048,690,(ctx,w,h)=>{
    const g=ctx.createLinearGradient(0,0,0,h);
    g.addColorStop(0,'#13269f');g.addColorStop(.48,'#0c41c3');g.addColorStop(1,'#081561');
    ctx.fillStyle=g;ctx.fillRect(0,0,w,h);
    ctx.textAlign='center';
    for(let d of [-1,1]){
      const c=w/2+d*792;
      for(let i=0;i<24;i++){
        ctx.strokeStyle='#74d5ff28';ctx.lineWidth=3;
        ctx.beginPath();ctx.ellipse(c,300,134+i*5,244+i*16,i*.06,0,2*Math.PI);ctx.stroke();
      }
      ctx.font='bold 146px Georgia';ctx.fillStyle='#ffe49d';ctx.fillText('15',c,324);
      ctx.font='23px Arial';ctx.fillText('A N N I V E R S A R Y',c,381);
      ctx.fillStyle='#f7fbff';ctx.font='26px Georgia';ctx.fillText('2012   —   2026',c,443);
    }
    ctx.strokeStyle='#3ebaff';ctx.lineWidth=6;ctx.strokeRect(6,6,w-12,h-12);ctx.strokeRect(448,6,1152,h-12);
    ctx.fillStyle='#f3f9ff';ctx.font='bold 56px Georgia';ctx.fillText('Darul Falah Islamic Academy',w/2,108);
    ctx.fillStyle='#ffe38b';ctx.font='bold 49px "Nirmala UI", sans-serif';ctx.fillText('ദാറുൽ ഫലാഹ്',w/2,197);
    ctx.fillStyle='white';ctx.font='bold 119px "Nirmala UI", sans-serif';ctx.fillText('സമ്മേളനം',w/2,343,990);
    ctx.font='bold 42px Georgia';ctx.fillText('FIRST CONVOCATION',w/2,421);
    ctx.fillStyle='#ffdc83';ctx.font='bold 39px Arial';ctx.fillText('29   30   31   DECEMBER   2026',w/2,486);
  });
  const idle=panel(blue,-20.56,3.185,-51,12.04,4.044);
  // Keep the side panels visible. Fill unused space around portrait videos.
  const canvas=document.createElement('canvas');
  canvas.width=2048;canvas.height=690;
  const ctx=canvas.getContext('2d');
  ctx.drawImage(blue.image,0,0);
  ctx.fillStyle='#081555';ctx.fillRect(452,10,1144,670);
  const frame=new T.CanvasTexture(canvas);
  frame.colorSpace=T.SRGBColorSpace;
  frame.needsUpdate=true;
  const backing=panel(frame,-20.565,3.185,-51,12.04,4.044);
  backing.visible=false;
  // Matching cream arched wings and floral arrangements at the footlights.
  const arch=canvasMap(300,728,(ctx,w,h)=>{
    ctx.fillStyle='#f7e9cb';ctx.fillRect(0,0,w,h);
    ctx.beginPath();ctx.moveTo(39,h);ctx.lineTo(39,222);
    ctx.arc(150,222,111,Math.PI,Math.PI*2);ctx.lineTo(261,h);ctx.closePath();
    ctx.fillStyle='#ddc19c';ctx.fill();ctx.strokeStyle='#ac813c';ctx.lineWidth=6;ctx.stroke();ctx.clip();
    ctx.strokeStyle='#f7efdb';ctx.lineWidth=3;
    for(let i=-28;i<14;i++){
      ctx.beginPath();ctx.moveTo(i*28,0);ctx.lineTo(i*28+h,h);ctx.moveTo(i*28,h);ctx.lineTo(i*28+h,0);ctx.stroke();
    }
  });
  for(const k of [-1,1]){
    const z=-51+k*6.85;
    box(-20.59,2.825,z,.19,3.42,1.55,cream);
    panel(arch,-20.48,2.825,z,1.53,3.42);
    for(let i=0;i<4;i++)box(-20.39,4.40-i*.09,z+k*(.64-i*.115),.18,.14,.2,i%2?0x647448:trim);
  }
  // Engraved gold rostrum, microphones and visual border on the apron.
  box(-17.08,.523,-51,.09,1.04,15.25,0x30283d);
  box(-17.01,1.046,-51,.07,.044,15.25,trim);
  box(-17.98,1.708,-51,.48,1.19,.88,0xc89c5c);
  box(-17.98,2.319,-51,.61,.082,1.05,cream);
  box(-17.98,1.159,-51,.64,.082,.98,trim);
  const plaque=canvasMap(350,428,(ctx,w,h)=>{
    ctx.fillStyle='#edcf89';ctx.fillRect(0,0,w,h);
    ctx.strokeStyle='#8a642f';ctx.lineWidth=4;
    for(let i=0;i<8;i++)for(let j=0;j<10;j++){
      ctx.save();ctx.translate(22+44*i,22+44*j);ctx.rotate(Math.PI/4);ctx.strokeRect(-16,-16,32,32);ctx.restore();
    }
    ctx.beginPath();ctx.arc(175,182,107,0,Math.PI*2);ctx.fillStyle='#092e47';ctx.fill();
    ctx.textAlign='center';ctx.fillStyle='#ffdf8e';ctx.font='bold 109px Georgia';ctx.fillText('15',175,199);
    ctx.font='bold 20px Arial';ctx.fillText('DARUL FALAH',175,240);
  });
  panel(plaque,-17.729,1.709,-51,.846,1.098);
  solid(-17.98,-51,.42,.82);
  for(const z of [-51.2,-50.8]){
    box(-18.16,2.493,z,.025,.315,.025,iron);box(-18.2,2.66,z,.14,.055,.055,iron);
  }
  // Six warm lights on the high truss. Two free-standing PA towers flank the audience.
  for(const dz of [-6.55,-4.02,-1.34,1.34,4.02,6.55]){
    box(-14,6.07,-51+dz,.37,.34,.62,iron);
    box(-13.80,6.08,-51+dz,.04,.24,.49,cream);
  }
  for(const k of [-1,1]){
    const x=-11.9,z=-51+k*10.2;
    for(const a of [-1,1])for(const b of [-1,1])box(x+.46*a,3.72,z+.58*b,.064,7.44,.064,0xaeb2bf);
    for(let i=0;i<=7;i++){
      for(const b of [-1,1]){
        box(x,1.05*i,z+b*.58,.97,.054,.054,0xaeb2bf);
        box(x+.46*b,1.05*i,z,.054,.054,1.21,0xaeb2bf);
      }
    }
    for(let i=0;i<6;i++){
      box(x,6.65-i*.38,z,.67,.357,.92,0x181923);
      box(x+.342,6.65-i*.38,z,.03,.31,.84,0x292932);
    }
    solid(x,z,1,1.23);
  }
  // Mixing table, laptop and sound console at the back right of the seating.
  box(4.93,.86,-59.41,1.06,.08,2.44,0x363040);
  for(const x of [4.53,5.33])for(const z of [-60.47,-58.35])box(x,.44,z,.062,.88,.062,iron);
  box(4.91,.96,-59.84,.84,.145,1.29,iron);
  for(let j=0;j<14;j++)for(let i=0;i<5;i++)
    box(4.61+i*.134,1.051,-60.39+j*.084,.058,.034,.029,[0xdddddd,0xe1ac5c,0x68add8][(j+i)%3]);
  box(4.86,.92,-58.78,.45,.038,.68,iron);box(4.66,1.14,-58.78,.03,.45,.68,0x405667);
  solid(4.93,-59.41,1.1,2.5);
  const flowers=new T.InstancedMesh(new T.IcosahedronGeometry(1,0),new T.MeshLambertMaterial(),6*36);
  let i=0;
  for(const offset of [-6.28,-4.03,-1.25,1.25,4.03,6.28]){
    for(let j=0;j<36;j++){
      const a=j*2.4,r=Math.sqrt(j/36);
      flowers.setMatrixAt(i,new T.Matrix4().makeScale(.096,.114,.119)
        .setPosition(-17.136+Math.cos(a)*r*.19,1.21+.18*(1-r*r),-51+offset+Math.sin(a)*r*.40));
      flowers.setColorAt(i++,new T.Color(j>22?0x537436:j%3?0xfff4cc:0xf3bf38));
    }
  }
  scene.add(flowers);
  return {idle,backing};
}
