import * as T from 'three';

// Ground-floor fit-out from Untitled design (2). The building shell, stair
// wells and entrances are opened by the academy collision/layout code.
const grey=0x4e4b47,cream=0xeee7c3,steel=0xbcc4c7,oak=0x8d5337;
const graphite=0x312d2c,gold=0xc69f5d,sill=0xf2eee5;
const doorY=.92,doorHeight=2.19;

// A single instanced draw for each set of fixed trim or moving door fittings.
function joinery(parent) {
  const boxes=[],pipes=[];
  function box(x,y,z,w,h,d,c){
    boxes.push([new T.Matrix4().makeScale(w,h,d).setPosition(x,y,z),c]);
  }
  function pipe(x,y,z,X,Y,Z,r,c) {
    const a=new T.Vector3(x,y,z),b=new T.Vector3(X,Y,Z);
    const v=b.clone().sub(a);
    const length=v.length();
    const rotation=new T.Quaternion().setFromUnitVectors(new T.Vector3(0,1,0),v.normalize());
    pipes.push([new T.Matrix4().compose(a.lerp(b,.5),rotation,new T.Vector3(r,length,r)),c]);
  }
  function finish(){
    function batch(parts,geometry) {
      const batch=new T.InstancedMesh(geometry,new T.MeshLambertMaterial(),parts.length);
      const color=new T.Color();
      for(const [i,[transform,tint]] of parts.entries()){
        batch.setMatrixAt(i,transform);batch.setColorAt(i,color.set(tint));
      }
      batch.name=parent.name+' / trim';batch.receiveShadow=true;parent.add(batch);
    }
    if(boxes.length)batch(boxes,new T.BoxGeometry());
    if(pipes.length)batch(pipes,new T.CylinderGeometry(1,1,1,16));
  }
  return {box,pipe,finish};
}

function panel(parent,name,x,y,z,w,h,paint){
  const canvas=document.createElement('canvas');
  canvas.width=Math.max(256,Math.min(1024,Math.round(490*w)));
  canvas.height=Math.round(canvas.width*h/w);
  const ctx=canvas.getContext('2d');
  ctx.textAlign='center';ctx.textBaseline='middle';
  paint(ctx,canvas.width,canvas.height);
  const map=new T.CanvasTexture(canvas);map.colorSpace=T.SRGBColorSpace;
  const face=new T.Mesh(new T.PlaneGeometry(w,h),new T.MeshBasicMaterial({map,alphaTest:.45}));
  face.name=name;face.position.set(x,y,z);parent.add(face);
}

function plaque(parent,name,x,y,z,w,h,bg,fg,lines,border=true){
  panel(parent,name,x,y,z,w,h,(g,W,H)=>{
    g.fillStyle=bg;g.fillRect(0,0,W,H);
    if(border){
      g.strokeStyle=fg;g.lineWidth=2;g.strokeRect(7,7,W-14,H-14);
    }
    g.fillStyle=fg;
    for(const [text,pos,size,font='Arial'] of lines){
      g.font='bold '+Math.round(size*H)+'px '+font;
      g.fillText(text,W/2,H*pos,W*.91);
    }
  });
}

function woodPanel(g,W,H,carved,side) {
  // Draw the radial panels of the red office door as inset timber mouldings.
  // Both leaves share the same outline, mirrored about the meeting stile.
  if(side>0){g.translate(W,0);g.scale(-1,1)}
  g.scale(W/420,H/1000);
  g.fillStyle=carved?'#93553e':'#a77556';g.fillRect(0,0,420,1000);
  g.lineWidth=1;
  for(let i=0;i<700;i++){
    const start=i*1.46;
    g.strokeStyle=i%3?'#33120321':'#ffbc7545';g.beginPath();
    for(let j=0;j<=24;j++){
      const t=start+4*Math.sin(j*.32+i*.045)+1.4*Math.sin(i*.43+j*.66);
      if(carved)g.lineTo(t*.43,j*42);
      else g.lineTo(j*18,t);
    }
    g.stroke();
  }
  if(!carved){
    g.fillStyle='#6b432e';
    for(let i=1;i<9;i++)g.fillRect(0,i*111,420,2);
    g.fillStyle='#d7a172';g.fillRect(16,0,3,1000);
    return;
  }
  function carve(shape){
    const outline=new Path2D(shape);
    g.save();g.lineJoin='round';g.strokeStyle='#b87352';g.lineWidth=15;g.stroke(outline);
    g.translate(-2,-3);g.strokeStyle='#4c281e';g.lineWidth=9;g.stroke(outline);
    g.strokeStyle='#744130';g.lineWidth=4;g.stroke(outline);g.fillStyle='#57221529';g.fill(outline);g.restore();
  }
  carve('M34 45 L130 59 L192 199 Q170 212 149 256 L34 256 Z');
  carve('M159 58 Q278 20 368 33 L368 146 Q293 140 220 182 Z');
  carve('M35 287 H138 V606 H35 Z');
  carve('M184 607 V305 Q203 188 369 186 V607 Z');
  carve('M34 685 H139 V951 H34 Z');
  carve('M186 685 H369 V951 H186 Z');
  g.fillStyle='#613624';
  for(let i=0;i<40;i++)g.fillRect(395,15+24*i,10,10);
}

function entrance(parent,trim,x,r,kind,doors){
  const academic=kind==='Academic Office',main=kind==='Main Office';
  const edge=academic?grey:main?0x532b22:0x693c29;
  const width=academic?2*r:r;
  const frame=academic?.14:.11;
  const y=doorY+doorHeight/2,z=-74.936;
  for(const side of [-1,1])trim.box(x+side*(r+frame/2),y,z,frame,doorHeight+.04,.178,edge);
  trim.box(x,doorY+doorHeight+.064,z,2*r+frame*2,.132,.178,edge);
  const leaves=[];
  for(const s of (academic?[-1]:[-1,1])){
    const hinge=new T.Group();hinge.name=kind+(s<0?' / left':' / right');
    hinge.position.set(x+s*r,doorY,-74.953);parent.add(hinge);
    const bits=joinery(hinge),center=-s*width/2;
    bits.box(center,doorHeight/2,0,width-.01,doorHeight,.066,academic?0x74706d:edge);
    if(!academic)panel(hinge,kind+' / woodwork',center,doorHeight/2,.035,width-.012,doorHeight-.01,
      (g,w,h)=>woodPanel(g,w,h,main,s));
    if(academic || (!main && s<0)){
      const slit=academic?center:-s*width*.65;
      bits.box(slit,1.36,.043,.238,academic?.85:1.41,.02,edge);
      bits.box(slit,1.36,.058,.21,academic?.82:1.38,.017,0x253138);
      for(let i=0;i<4;i++)bits.box(slit,1.44+i*.079,.07,.207,.055,.01,0x839191);
    }
    const handle=-s*(width-.118);
    if(academic){
      bits.box(handle,1,.056,.062,.24,.028,gold);
      bits.pipe(handle,1.02,.068,handle,1.02,.138,.015,gold);
      bits.pipe(handle,1.02,.138,handle-.127,1.02,.138,.014,gold);
    }else{
      const len=main?.364:.94;
      for(const delta of [-1,1])bits.box(handle,1.13+delta*(len/2-.038),.089,.043,.04,.104,main?steel:edge);
      if(main)bits.pipe(handle,.934,.134,handle,1.326,.134,.019,steel);
      else bits.box(handle,1.13,.14,.071,len,.062,0xca9167);
    }
    bits.finish();leaves.push({hinge,s});
  }
  // The two other doors stay shut as filmed. Only Academic Office has
  // an interior and a corresponding opening through the original wall.
  if(academic)doors.push({x,r,leaves,angle:0});
}

function academicWing(group,trim,extras,doors){
  const {box,pipe}=trim;
  // The office has a narrow section of the five existing entry steps.
  // The visible tread lines align with the walking heights in collision.js.
  for(let i=0;i<5;i++){
    const z=-69.62-i*.34,h=(i+1)*.18;
    box(-24.92,h-.014,z-.17,4.66,.038,.34,0xbab7ac);
    box(-24.92,h-.094,z+.006,4.66,.153,.022,sill);
    box(-24.92,h-.018,z+.016,4.66,.029,.038,0x888581);
    for(let j=1;j<5;j++)box(-27.25+j*.932,h-.094,z+.018,.007,.152,.005,0xb8b3ae);
  }
  const colX=-27.004,colZ=-71.83;
  pipe(colX,.9,colZ,colX,3.921,colZ,.204,0xefd57c);
  pipe(colX,.9,colZ,colX,1.014,colZ,.222,sill);
  extras.push({x:colX,z:colZ,w:.41,d:.41,minY:.9,maxY:3.9});
  for(const [a,b] of [[-27.25,-26.66],[-25.34,-22.67]]){
    box((a+b)/2,2.38,-75.003,b-a,2.95,.14,0x696563);
    for(let cx=a+.018;cx<b;cx+=.037)
      box(cx,2.389,-74.916,.029,2.935,.041,0x99948e);
    box((a+b)/2,.954,-74.885,b-a,.107,.07,sill);
    extras.push({x:(a+b)/2,z:-75,w:b-a,d:.24,minY:.9,maxY:3.9});
  }
  for(let i=0;i<36;i++)box(-26.648+i*.037,3.51,-74.916,.029,.65,.04,0x99948e);
  box(-24.96,3.777,-74.901,4.59,.136,.282,graphite);
  entrance(group,trim,-26,.66,'Academic Office',doors);
  box(-26,3.317,-74.915,1.6,.337,.162,grey);
  plaque(group,'Academic office name',-26,3.317,-74.826,1.59,.318,'#554f4a','#ffe5a0',[
    ['مكتب الشؤون الأكاديمية',.29,.48],['ACADEMIC OFFICE',.742,.318]],false);
  plaque(group,'Academic office plaque',-24.92,2.455,-74.86,.5,.381,'#222930','#ecd183',[
    ['ACADEMIC OFFICE',.28,.133],['DARUL FALAH',.49,.092],['ISLAMIC ACADEMY',.64,.092]]);
  box(-23.78,2.326,-74.91,1.586,1.827,.15,grey);
  for(const off of [-1,0,1]){
    box(-23.78+off*.47,2.324,-74.826,.419,1.588,.027,0x183c44);
    for(let j=0;j<6;j++)box(-23.78+off*.47,1.73+j*.24,-74.8,.424,.023,.018,0x615350);
  }
  box(-22.832,2.31,-74.895,.152,.23,.093,0xaab1b2);
  box(-22.832,2.327,-74.845,.103,.109,.015,grey);
  // Polished treads and brushed steel rails on the existing left flight.
  for(let i=0;i<19;i++){
    const z=-72.66-.27*i,h=.9+3.13*(i+1)/19;
    box(-21.3325,h-.079,z+.137,2.49,.153,.021,0xfffcf1);
    box(-21.3325,h-.008,z,2.496,.022,.277,0xfdfdfb);
    box(-21.3325,h-.007,z+.14,2.5,.031,.025,0x454242);
  }
  for(const x of [-22.568,-20.097]){
    for(let i=0;i<6;i++){
      const z=-72.68-.96*i,y=1.054+i*.586;
      pipe(x,y-.1,z,x,y+.936,z,.029,steel);
    }
    for(const delta of [.25,.475,.7,.95])pipe(x,1.04+delta,-72.54,x,4.022+delta,-77.455,delta>.9?.048:.016,steel);
  }
}

// Interior finishes only. No collision, door or stair geometry is changed.
// One tile of mottled lime plaster is shared by all three wall orientations.
function veranda(group,trim){
  const piers=[[166,648,7],[870,1375,8]].map(([a,b,n])=>({
    start:3.8+(a-759)*.045,step:(b-a)*.045/n,n
  }));
  const plaster=document.createElement('canvas');
  plaster.width=plaster.height=256;
  const coat=plaster.getContext('2d');
  coat.fillStyle='#e9e9e9';coat.fillRect(0,0,256,256);
  let seed=1329;
  for(const size of [8,23,64,160]){
    const grain=document.createElement('canvas');grain.width=grain.height=size;
    const g=grain.getContext('2d');
    for(let i=0;i<size*size;i++){
      seed=(Math.imul(seed,1664525)+1013904223)>>>0;
      const value=134+(seed>>>25);
      g.fillStyle='rgb('+value+','+value+','+value+')';g.fillRect(i%size,Math.floor(i/size),1,1);
    }
    coat.globalAlpha=.18;coat.drawImage(grain,0,0,256,256);
  }
  const paving=document.createElement('canvas');
  paving.width=paving.height=512;
  const p=paving.getContext('2d');
  p.drawImage(plaster,0,0,512,512);
  p.fillStyle='#362c2359';
  for(let i=0;i<5;i++){
    p.fillRect(i*102.4,0,1.7,512);p.fillRect(0,i*102.4,512,1.7);
  }
  // Broad soft shadows repeat exactly at the pitch of each arcade, including
  // on phones where the scene renders without real-time shadow maps.
  for(const dx of [-512,0,512]){
    const shade=p.createLinearGradient(dx-100,0,dx+100,-44);
    for(const [t,a] of [[0,0],[.24,.16],[.43,.39],[.68,.28],[1,0]])
      shade.addColorStop(t,'rgba(43,36,30,'+a+')');
    p.fillStyle=shade;p.fillRect(0,0,512,512);
  }
  function faces(name,canvas){
    const coords=[],uv=[],indices=[],colors=[];
    function quad(a,b,c,d,tint,u=1,v=1,offset=0){
      const color=new T.Color(tint),i=coords.length/3;
      for(const pt of [a,b,c,d]){coords.push(...pt);colors.push(color.r,color.g,color.b)}
      uv.push(offset,0,offset+u,0,offset+u,v,offset,v);
      indices.push(i,i+1,i+2,i,i+2,i+3);
    }
    function finish(){
      const geo=new T.BufferGeometry();
      geo.setAttribute('position',new T.Float32BufferAttribute(coords,3));
      geo.setAttribute('color',new T.Float32BufferAttribute(colors,3));
      geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
      geo.setIndex(indices);geo.computeVertexNormals();
      const map=new T.CanvasTexture(canvas);
      map.wrapS=map.wrapT=T.RepeatWrapping;map.colorSpace=T.SRGBColorSpace;
      const mesh=new T.Mesh(geo,new T.MeshLambertMaterial({side:T.DoubleSide,vertexColors:true,map}));
      mesh.receiveShadow=true;mesh.name='Veranda / '+name;group.add(mesh);
    }
    return {quad,finish};
  }
  const finish=faces('lime plaster',plaster),floor=faces('tiles',paving);
  const wall=(a,b,z,low,high,c)=>finish.quad([a,low,z],[b,low,z],[b,high,z],[a,high,z],c,(b-a)/2,(high-low)/2);
  // Cut around both stair wells, the two front passages, the office fronts
  // and the existing library and reading room entrances.
  for(const [a,b,z] of [[-19.913,-7.31,-74.79],[-1.37,1.97,-75.086],
    [5.5,9.80,-75.084],[13.16,19.79,-75.084],[21.29,28.81,-75.084]]){
    wall(a,b,z,.908,3.756,0xc7bbb0);
  }
  for(const [a,b,i] of [[-27.2,-22.64,0],[-20.038,-7.26,0],[-1.365,2,0],
    [5.50,28.89,1],[31.28,34.73,1]]){
    const {start,step}=piers[i],y=.907;
    floor.quad([a,y,-72.04],[b,y,-72.04],[b,y,-75.08],[a,y,-75.08],
      0xb8b5ad,(b-a)/step,1,(a-start)/step);
    const h=3.744;
    finish.quad([a,h,-72.04],[b,h,-72.04],[b,h,-75.08],[a,h,-75.08],
      0xb29c81,(b-a)/2,1.5);
  }
  for(const {start,step,n} of piers){
    for(let i=0;i<=n;i++){
      const x=start+step*i;
      for(const [bottom,top,col] of [[.902,1.351,0x57483a],[1.351,3.745,0xd8b666]]){
        wall(x-.228,x+.228,-72.493,bottom,top,col);
        for(const side of [-1,1]){
          const X=x+side*.228;
          finish.quad([X,bottom,-72.05],[X,bottom,-72.493],[X,top,-72.493],[X,top,-72.05],col,.28,(top-bottom)/2);
        }
      }
    }
  }
  finish.finish();floor.finish();
  function grille(x,z,width){
    const {box}=trim;
    box(x,2.39,z,width,1.818,.125,0x472514);
    const w=width/2-.094;
    for(const side of [-1,1]){
      const cx=x+side*(w/2+.023);
      box(cx,2.39,z+.071,w,1.685,.027,0x153745);
      for(let j=0;j<6;j++)box(cx,1.778+.245*j,z+.103,w,.024,.025,0x64564b);
    }
    box(x,1.475,z+.027,width+.067,.071,.24,0xd4c8af);
  }
  for(const x of [-17.34,-14.48,-11.38,-8.52])grille(x,-74.745,1.792);
  for(const x of [16.49,18.74,23.375,26.57])grille(x,-74.898,1.41);
}

function corridor(group,trim,extras){
  const {box}=trim;
  // The wall in the original office bay now carries the information boards.
  box(-13.596,2.39,-74.903,12.574,2.976,.198,cream);
  extras.push({x:-13.596,z:-74.91,w:12.57,d:.231,minY:.9,maxY:3.9});
  box(-13.596,.961,-74.795,12.573,.125,.07,sill);
  veranda(group,trim);
  for(const x of [-17.34,-14.48,-11.38,-8.52]){
    extras.push({x,z:-74.73,w:1.79,d:.21,minY:1.48,maxY:3.31});
  }
  box(-19.114,2.52,-74.747,1.376,.956,.139,sill);
  panel(group,'Notice case',-19.114,2.52,-74.671,1.271,.842,(g,w,h)=>{
    g.fillStyle='#426b50';g.fillRect(0,0,w,h);
    for(let i=0;i<3;i++){
      g.save();g.translate(w*(.209+i*.27),h*.452);g.rotate(i===2?.35:-.05);
      g.fillStyle=i===0?'#dae7ed':'#f3efe9';g.fillRect(-w*.134,-h*.33,w*.268,h*.66);
      g.fillStyle='#385368';g.fillRect(-w*.081,-h*.288,w*.162,h*.019);
      g.fillStyle='#9a9c9e';
      for(let l=0;l<12;l++)g.fillRect(-w*.102,h*(-.214+l*.038),w*(l%3?.196:.15),h*.008);
      g.fillStyle='#bc5228';g.beginPath();g.arc(0,-h*.303,4,0,Math.PI*2);g.fill();g.restore();
    }
  });
  box(-19.114,2.076,-74.652,.074,.059,.045,grey);
  // Match the dark-blue framed vision board immediately before OFFICE.
  box(5.995,2.571,-74.972,.999,.779,.115,0x354473);
  panel(group,'Mission and vision',5.995,2.571,-74.907,.967,.746,(g,w,h)=>{
    g.fillStyle='#f8f6f1';g.fillRect(0,0,w,h);
    g.fillStyle='#26335d';g.font='bold '+h*.078+'px Arial';
    g.fillText('DARUL FALAH',.245*w,h*.117,w*.435);
    g.fillText('مجمع دار الفلاح',.752*w,h*.117,w*.435);
    g.font='bold '+h*.048+'px Arial';g.fillText('ISLAMIC ACADEMY',w*.245,h*.199);
    g.fillText('الإسلامي',.752*w,h*.199);
    for(let i=0;i<2;i++){
      const x=w*i/2;
      g.fillStyle='#2c3b69';g.fillRect(x,h*.267,w*.5,h*.127);
      g.fillStyle='#f7f5f2';g.font='bold '+h*.064+'px Georgia';
      g.fillText(i?'VISION':'MISSION',x+w*.25,h*.332);
      g.fillStyle='#838fa6';
      for(let j=0;j<9;j++)g.fillRect(x+.044*w,h*(.457+.048*j),w*(j%3?.41:.33),h*.011);
    }
    for(const [i,c] of ['#77c7c4','#3493bc','#24346b'].entries()){
      g.fillStyle=c;g.beginPath();g.moveTo(0,h);
      for(let j=0;j<=4;j++)g.lineTo(w*j/4,h*(.913+i*.035+.041*Math.cos(2*j)));
      g.lineTo(w,h);g.fill();
    }
  });
}

function hub(group,trim,doors){
  const {box}=trim;
  entrance(group,trim,32.5,.94,'Digital Hub',doors);
  box(34.147,2.367,-74.905,1.163,2.924,.118,0xede7d7);
  box(34.139,2.395,-74.83,1.043,1.111,.081,oak);
  box(34.139,2.395,-74.779,.979,1.046,.034,0xc6b8a2);
  box(34.139,2.395,-74.75,.906,.747,.047,oak);
  plaque(group,'Digital Hub inauguration plaque',34.139,2.395,-74.719,.846,.694,'#202225','#f3d99b',[
    ['AYSHA SAIDARAKATH MEMORIAL',.203,.083,'Georgia'],['DIGITAL HUB',.367,.13,'Georgia'],
    ['Inaugurated by',.531,.063,'Georgia'],['S. M. BASHEER',.665,.099,'Georgia'],
    ['ON 18ᵗʰ MAY 2022',.831,.069,'Georgia']]);
  panel(group,'Digital Hub arch',33.082,3.525,-74.761,3.241,.675,(g,w,h)=>{
    const y=t=>.059*h+Math.min(1,Math.pow((t-.53)/.393,2))*.46*h;
    g.beginPath();
    for(let i=0;i<=100;i++)g.lineTo(w*i/100,y(i/100));
    for(let i=100;i>=0;i--)g.lineTo(w*i/100,y(i/100)+h*.414);
    g.closePath();g.fillStyle='#c5b59d';g.fill();g.strokeStyle='#975438';g.lineWidth=9;g.stroke();
    const name='AYSHA SAIDARAKATH MEMORIAL DIGITAL HUB';
    g.font='900 '+Math.round(h*.184)+'px Arial';g.fillStyle='#251c19';
    const size=g.measureText(name).width,scale=Math.min(1,w*.765/size);
    let cursor=w*.53-size*scale/2;
    for(const c of name){
      const step=g.measureText(c).width*scale,t=(cursor+step/2)/w;
      g.save();g.translate(t*w,y(t)+h*.219);
      g.rotate(Math.atan2(y(t+.001)-y(t-.001),w*.002));g.scale(scale,1);
      g.fillText(c,0,0);g.restore();cursor+=step;
    }
  });
}

export function frontRooms(campus,scene,extras,seats){
  const group=new T.Group();group.name='Ground floor / college gallery';scene.add(group);
  const trim=joinery(group),doors=[];
  academicWing(group,trim,extras,doors);
  corridor(group,trim,extras);
  entrance(group,trim,7.6,.94,'Main Office',doors);
  plaque(group,'Main Office name',7.6,3.481,-74.933,1.09,.24,'#2b2720','#f8d992',[
    ['OFFICE   مكتب',.532,.57]]);
  hub(group,trim,doors);
  trim.finish();

  // Leaves swing inward. Keep the entire width clear during a crossing,
  // even for a runner, and keep the door open for a following visitor.
  return function update(player,dt,others=[]){
    let changed=false;
    for(const door of doors){
      const near=p=>Math.abs(p.x-door.x)<door.r+.45 && Math.abs(p.z+74.95)<1.55 &&
        (p.floor??p.y??.9)<3.8;
      const open=near(player)||others.some(near);
      const goal=open?Math.PI/2:0;
      if(door.angle===goal)continue;
      const turn=(open?11:4)*Math.max(0,dt);
      door.angle+=T.MathUtils.clamp(goal-door.angle,-turn,turn);
      for(const {hinge,s} of door.leaves)hinge.rotation.y=-s*door.angle;
      changed=true;
    }
    return changed;
  };
}
