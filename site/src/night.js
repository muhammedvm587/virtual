import * as T from 'three';

// Strings of small bulbs on the two gallery wings and tower. Render each set
// as a single point cloud, independent of the number of bulbs.
function lights(points,color,size,halo=false){
  const geometry=new T.BufferGeometry();
  geometry.setAttribute('position',new T.Float32BufferAttribute(points,3));
  const canvas=document.createElement('canvas');canvas.width=canvas.height=96;
  const c=canvas.getContext('2d'),g=c.createRadialGradient(48,48,0,48,48,48);
  for(const [at,a] of (halo?[[0,1],[.046,.89],[.13,.37],[.33,.13],[.7,.025],[1,0]]:
      [[0,1],[.12,1],[.23,.8],[.4,.24],[.65,.08],[1,0]]))
    g.addColorStop(at,'rgba(255,255,255,'+a+')');
  c.fillStyle=g;c.fillRect(0,0,96,96);
  const group=new T.Points(geometry,new T.PointsMaterial({
    map:new T.CanvasTexture(canvas),color,size,transparent:true,
    depthWrite:false,blending:T.AdditiveBlending,fog:false
  }));
  group.name='Festival lighting';return group;
}

export function festival(scene,extras,teaBulbs){
  const night=new T.Group();night.name='Night decorations';
  const glow=lights(teaBulbs,0xffc37a,1.38,true);
  glow.name='Tea court bulb glow';night.add(glow);
  const lanterns=lights([-10.19,1.35,13.81,19.29,1.35,13.81,-10.19,1.7,33.69,19.29,1.7,33.69,2.87,1.97,13.81,6.13,1.97,13.81],0xffc685,2.48,true);
  lanterns.name='Pond lantern glow';night.add(lanterns);
  const lamps=[],white=[],spots=[],blue=[],red=[];
  function strings(x1,x2,z,top,bottom,step){
    for(let i=0;i<=Math.round((x2-x1)/step);i++){
      const x=x1+i*step;
      for(let y=top;y>bottom;y-=.337){
        lamps.push(x+.026*Math.sin(i+2*y),y,z+.034*Math.cos(y*.8+i));
      }
    }
  }
  for(const [left,right] of [[-26.65,-1.55],[9.06,34.65]]){
    strings(left,right,-71.28,15.58,3.6,.392);
    for(let x=left+.75;x<right;x+=3.1)white.push(x,3.81,-71.43);
  }
  strings(-.4,2.04,-69.28,16.26,2.25,.41);
  strings(5.54,8.02,-69.28,16.26,2.25,.41);
  for(const x of [-.84,3.8,8.42])white.push(x,16.39,-69.19);
  for(let i=0;i<6;i++)spots.push(-13.73,6.11,-51+[-6.55,-4.02,-1.34,1.34,4.02,6.55][i]);
  for(let x=-.42,i=0;x<8.2;x+=.56,i++)if(x<2 || x>5.5)(i%3===0?blue:red).push(x,.36,-67.37);
  // Small lamps at the two arches and along the central path.
  for(let side of [-1,1]){
    for(let i=0;i<9;i++)lamps.push(3.74*side,1.38+i*.389,.67);
    white.push(3.41*side,4.93,.8,3.51*side,5.49,-24.27);
    for(let i=0;i<22;i++)lamps.push(3.54*side,.66+i*.206,-24.20);
  }
  for(let x=-3.7;x<3.76;x+=.2)lamps.push(x,5.91,.68,x,6.03,-24.14);
  night.add(lights(lamps,0xff9e24,.64),lights(lamps,0x996b1f,.27),
    lights(white,0xacdfff,4.6,true),lights(spots,0xffaf47,6.4,true),lights(spots,0xffe2a4,1.71),
    lights(red,0xf94768,1.4,true),lights(blue,0x4fafff,1.4,true));
  scene.add(night);
  // A bank of local lamps is selected by distance to limit fragment work on phones.
  const sources=[
    [-15.4,5,-51,0xffdfad,118,20],[-8,6,-51,0xffca92,80,22],
    [3.8,8.3,-64.7,0xffd99b,165,22],[-13,7,-66,0xffce72,215,23],[21.5,7,-66,0xffce72,228,23],
    [0,4.1,3.52,0xffd496,68,15],[0,3.8,-19.6,0xffe1a1,79,16],
    [13.75,3.88,-11.76,0xffe1b4,36,13],[18.5,3.58,-6.06,0xffddaa,32,13],
    [21.92,3.82,-11.9,0xffe4b7,41,14],[25.41,3.72,-5.51,0xffdeaa,30,13],
    [29.68,4.14,-11.44,0xffdeb4,34,13],[7.7,3.21,-10.6,0xffddad,28,11],
    [53.4,5.7,15.35,0xffecbe,128,21],[53.4,4.12,26.3,0xffdf9c,106,22],
    [10.24,2.78,14.47,0xffd79a,34,15],[38.73,2.78,14.47,0xffdda5,34,15],
    [24.5,3.12,14.4,0xffdc99,48,13],[24.55,5,23,0x9bd7ff,97,28],
    [38.38,2.22,32.85,0xffd193,39,16],[10.65,2.22,32.85,0xffd193,39,16],
    [-12,3.59,-79,0xfff2db,42,10],[-12,6.88,-79,0xfff2db,42,10],
    [14,3.08,-79,0xfff2db,13,10,1.25],[22.8,3.07,-79,0xfff2db,12,10,1.25],
    [18.32,3.04,-77.57,0xfff4de,6,8,1.25],
    [25.4,3.1,-83.1,0xffefdb,5.3,6,1.25],[25.4,3.15,-86.3,0xffefde,6.35,6,1.25],
    [25.4,3.07,-89.31,0xffefde,5.2,6,1.25],
    [-11.5,3.75,-92,0xffefdd,17,10],[1.62,3.74,-92,0xffefdd,17,10],
    [-11.5,7.05,-92,0xffefdd,16,10],[1.62,7.05,-92,0xffefdd,16,10],
    [-4,3.64,-86,0xffedd4,54,13],
    [-4.32,3.04,-73.1,0xffefd9,10,8,1.25],[-4.32,3.08,-79,0xffefd9,15,9,1.25],
    [3.7,4.3,-36,0xffcd87,58,20]
  ];
  const pool=Array.from({length:4},()=>new T.PointLight(0xffffff,0));
  night.add(...pool);
  let prevX=Infinity,prevZ=Infinity;
  function update(x,z){
    if(!night.visible || Math.hypot(x-prevX,z-prevZ)<2)return;
    prevX=x;prevZ=z;
    const atPond=x>5 && x<40.6 && z>=9.4 && z<37;
    const score=s=>Math.hypot(x-s[0],z-s[2])-.30*s[5]-(atPond && s[2]===32.85?7:0);
    const near=sources.slice().sort((a,b)=>score(a)-score(b));
    pool.forEach((lamp,i)=>{
      const [a,b,c,color,intensity,distance,decay=2]=near[i];
      lamp.position.set(a,b,c);lamp.color.set(color);
      lamp.intensity=intensity;lamp.distance=distance;lamp.decay=decay;
    });
  }
  // Keep both ends of the display inside the tower frontage.
  for(const x of [.15,7.37]){
    const base=new T.Mesh(new T.BoxGeometry(3.3,.32,1.06),new T.MeshLambertMaterial({color:0xf9ede2}));
    base.position.set(x,.16,-67.86);scene.add(base);
    extras.push({x,z:-67.86,w:3.3,d:1.06,minY:0,maxY:.39});
  }
  const letters=document.createElement('canvas');letters.width=2048;letters.height=192;
  const ctx=letters.getContext('2d');
  ctx.font='900 179px Arial';ctx.fillStyle='#ffe7bf';ctx.textAlign='center';
  ctx.fillText('DARUL FALAH @ 15',1024,181,2010);
  const map=new T.CanvasTexture(letters);map.colorSpace=T.SRGBColorSpace;
  const word=new T.Mesh(new T.PlaneGeometry(4.72,.46),new T.MeshBasicMaterial({map,alphaTest:.34}));
  word.position.set(3.66,2.04,-69.40);scene.add(word);
  return {update,toggle(on){
    night.visible=on;prevX=Infinity;
    word.material.color.set(on?0xffcf88:0x16464b);
  }};
}


