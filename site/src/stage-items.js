import * as T from 'three';

// Items at the right side of the stage (as seen from the audience), from the
// daytime stage clip. Sizes and positions are estimates from that one view.
export function addStageItems(scene,box,canvasMap,surface,extras){
  const deck=1.12,black=0x1b1c22,metal=0xb9bdc4,white=0xf4f3ee,rail=0x8b8574,green=0x3f7a55;
  const solid=(x,z,w,d,h)=>extras.push({x,z,w,d,minY:deck,maxY:deck+h});
  const front=Math.PI/2;

  // Two quilted speaker covers on a flight case.
  const quilt=canvasMap(256,256,(ctx,w,h)=>{
    ctx.fillStyle='#191a20';ctx.fillRect(0,0,w,h);
    ctx.strokeStyle='#41434d';ctx.lineWidth=4;
    for(let i=-256;i<512;i+=48){
      ctx.beginPath();ctx.moveTo(i,0);ctx.lineTo(i+h,h);ctx.moveTo(i,h);ctx.lineTo(i+h,0);ctx.stroke();
    }
  });
  const sx=-18.1,sz=-56.9;
  box(sx,deck+.39,sz,.62,.78,.72,black);
  for(const dz of [-.36,0,.36])box(sx+.32,deck+.39,sz+dz,.02,.78,.035,metal);
  for(const y of [.02,.77])box(sx+.32,deck+y,sz,.02,.035,.72,metal);
  for(const y of [1.15,1.89]){
    box(sx,deck+y,sz,.5,.72,.56,black);
    surface(scene,quilt,sx+.252,deck+y,sz,.56,.72,front);
  }
  solid(sx,sz,.65,.75,2.3);

  // Two stacks of white plastic chairs.
  for(const [x,z,n] of [[-18.35,-55.85,11],[-17.9,-55.6,7]]){
    for(const a of [-.2,.2])for(const b of [-.2,.2])box(x+a,deck+.22,z+b,.05,.44,.05,white);
    for(let i=0;i<n;i++){
      const y=deck+.45+i*.07;
      box(x,y,z,.5,.035,.52,white);
      box(x-.24,y+.22,z,.035,.36,.48,white);
    }
    solid(x,z,.55,.56,1.6);
  }

  // Wheeled metal stand.
  const tx=-18.05,tz=-54.85;
  for(const a of [-.2,.2])for(const b of [-.27,.27])box(tx+a,deck+.7,tz+b,.035,1.4,.035,rail);
  for(const y of [.14,.62,1.1,1.4]){
    for(const a of [-.2,.2])box(tx+a,deck+y,tz,.035,.035,.56,rail);
    for(const b of [-.27,.27])box(tx,deck+y,tz+b,.43,.035,.035,rail);
  }
  solid(tx,tz,.45,.6,1.45);

  // Equipment under a blue tarpaulin, with creases and a gathered foot.
  const g=new T.CylinderGeometry(.36,.56,1.9,18,8);
  const p=g.attributes.position;
  for(let i=0;i<p.count;i++){
    const x=p.getX(i),y=p.getY(i),z=p.getZ(i);
    const a=Math.atan2(z,x),k=1+.13*Math.sin(a*7+y*4)+.07*Math.sin(a*3-y*9);
    p.setXYZ(i,x*k,y+(y>.9?.09*Math.sin(a*2):0),z*k);
  }
  g.computeVertexNormals();
  const tarp=new T.Mesh(g,new T.MeshPhongMaterial({color:0x1244c4,shininess:70,specular:0x7fa0ff,side:T.DoubleSide}));
  tarp.position.set(-18.1,deck+.95,-54);
  tarp.castShadow=true;scene.add(tarp);
  box(-18.1,deck+.2,-54,.98,.05,.98,0xc9a14a);
  solid(-18.1,-54,1.05,1.05,2);

  // Green steps in front of the stage (decoration; use the end stairs to climb).
  for(const dz of [-.5,.5])box(-16.84,.55,-55.3+dz,.07,1.1,.07,green);
  for(let i=0;i<4;i++)box(-16.84+(3-i)*.07,.2+i*.26,-55.3,.26,.06,1.0,i%2?green:0x8a6c48);
  extras.push({x:-16.75,z:-55.3,w:.45,d:1.1,minY:0,maxY:1.1});

  // Flower spray on the right-hand arch.
  const flowers=new T.InstancedMesh(new T.IcosahedronGeometry(1,0),new T.MeshLambertMaterial(),90);
  const colours=[0xf7c9c4,0xfff1dc,0xf3a9ae,0x9fb8e8,0x5d8a45,0x76a24e];
  for(let i=0;i<90;i++){
    const t=i/89,a=i*2.4,r=.3*Math.sin(Math.PI*(t*.85+.08));
    flowers.setMatrixAt(i,new T.Matrix4().makeScale(.09,.09,.09)
      .setPosition(-20.36+.07*Math.sin(a*1.7),4.45-t*.95+Math.sin(a)*r*.5,-57.5-t*.65+Math.cos(a)*r));
    flowers.setColorAt(i,new T.Color(colours[i%6]));
  }
  scene.add(flowers);

  // Corrugated canopy and lettering above the screen.
  const canopy=canvasMap(2048,300,(ctx,w,h)=>{
    for(let x=0;x<w;x+=28){
      ctx.fillStyle='#8d99a3';ctx.fillRect(x,0,28,h);
      ctx.fillStyle='#737f8a';ctx.fillRect(x+17,0,11,h);
    }
    ctx.textAlign='center';ctx.textBaseline='middle';
    ctx.font='bold 150px Georgia';ctx.fillStyle='#ffd21f';ctx.fillText('CHM SCHOOL',w/2,112);
    ctx.fillStyle='#17191d';ctx.fillRect(w/2-310,197,620,80);
    ctx.fillStyle='#fff';ctx.font='bold 62px Arial';ctx.fillText('1979 - 2005 BATCH',w/2,239);
  });
  box(-21.95,6.15,-54,.1,1.24,8.4,0x737f8a);
  surface(scene,canopy,-21.89,6.15,-54,8.4,1.23,front);
  for(const z of [-58,-50])box(-22.05,3.1,z,.09,6.2,.09,rail);
}
