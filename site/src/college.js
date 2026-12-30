import * as T from 'three';

// Clip only selected material batches of the original academy. Interpolate
// edge normals at every cut, preserving the uncut floors and window bays.
function carve(group,limits,materials){
  const [left,right,low,high,far,near]=limits;
  for(const part of [...group.children]){
    const g=part.geometry;
    if(!g?.index || (materials && !materials(part.material.name)))continue;
    const {position:p,normal:n}=g.attributes,ids=g.index.array;
    const points=[],normals=[],indices=[],used=new Map();
    const vertex=i=>[p.getX(i),p.getY(i),p.getZ(i),n.getX(i),n.getY(i),n.getZ(i),i];
    function emit(v){
      if(v[6]!=null && used.has(v[6])){indices.push(used.get(v[6]));return}
      const idx=points.length/3;
      if(v[6]!=null)used.set(v[6],idx);
      points.push(v[0],v[1],v[2]);normals.push(v[3],v[4],v[5]);indices.push(idx);
    }
    function keep(poly){
      for(let j=2;j<poly.length;j++){emit(poly[0]);emit(poly[j-1]);emit(poly[j])}
    }
    let cut=false;
    for(let i=0;i<ids.length;i+=3){
      let poly=[vertex(ids[i]),vertex(ids[i+1]),vertex(ids[i+2])];
      if(poly.every(v=>v[0]<left)||poly.every(v=>v[0]>right)||poly.every(v=>v[1]<low)||
        poly.every(v=>v[1]>high)||poly.every(v=>v[2]<far)||poly.every(v=>v[2]>near)){keep(poly);continue}
      cut=true;
      for(let k=0;k<6 && poly.length;k++){
        const axis=k>>1,d=k%2?-1:1,limit=limits[k],remain=[],outside=[];
        for(let j=0;j<poly.length;j++){
          const a=poly[j],b=poly[(j+1)%poly.length],da=(a[axis]-limit)*d,db=(b[axis]-limit)*d;
          (da<0?outside:remain).push(a);
          if((da<0)!==(db<0)){
            const v=a.slice(0,6).map((val,t)=>val+(b[t]-val)*da/(da-db));
            remain.push(v);outside.push(v);
          }
        }
        keep(outside);poly=remain;
      }
    }
    if(!cut)continue;
    if(!indices.length){group.remove(part);continue}
    const trimmed=new T.BufferGeometry();
    trimmed.setAttribute('position',new T.Float32BufferAttribute(points,3));
    trimmed.setAttribute('normal',new T.Float32BufferAttribute(normals,3));
    trimmed.setIndex(indices);part.geometry=trimmed;
  }
}
export function college(campus,scene,seats){
  const structure=campus.getObjectByName('Darul_Falah_|_Academic_building');
  // In the source wing the divider is at local z=-57. Open the front
  // aisle between the two existing halls below their shared upper floor.
  const halls=campus.getObjectByName('West_|_Al_Falah_Auditorium_and_dining');
  carve(halls,[-33.12,-31.74,.541,2.91,-57.22,-56.78]);
  carve(halls,[-29.51,-28.78,.541,3.92,-65.39,-64.64]);
  const arcade=campus.getObjectByName('Darul_Falah_|_Pointed_galleries');
  carve(arcade,[-7.36,-1.34,.91,3.72,-74.99,-72.4],s=>s==='Front / 3');
  carve(structure,[11.36,11.73,3.61,3.91,-75.04,-72.23],s=>s==='Front / 3');
  const tower=campus.getObjectByName("Darul_Falah_|_Glazed_central_tower");
  carve(tower,[-2,10,-.2,3.75,-75,-72.55]);
  carve(structure,[2.03,5.45,.905,3.75,-84.91,-74.79]);
  carve(structure,[2.03,5.45,.49,1.01,-84.91,-83.7]);
  carve(structure,[-27.2,-22.71,.91,3.82,-75.36,-74.68],s=>s!=='Front / 4');
  carve(structure,[-26.66,-25.34,.899,3.27,-75.36,-74.68]);
  carve(structure,[31.41,34.69,.91,3.82,-75.36,-74.68],s=>s!=='Front / 4');
  carve(structure,[-15.3,-13.47,.92,3.6,-75.38,-74.68],s=>s!=='Front / 4');
  // Keep the original academic furniture and its seat positions together.
  const office=campus.getObjectByName('Darul_Falah_|_Office');
  const officeX=x=>-24.98+(x+11.86)*.503;
  office.scale.x=.503;office.position.x=officeX(0);
  for(const seat of seats)if(seat.label==='Academic office')seat.x=officeX(seat.x);
  for(const name of ['CONFERENCE_HALL','OPAC'])campus.getObjectByName(name)?.removeFromParent();
  const items=[],white=0xf2ede2,teal=0x103e41,oak=0x986444;
  const box=(x,y,z,w,h,d,c)=>items.push([x,y,z,w,h,d,c]);
  for(const z of [-89.68,-88.24])box(-4,1.75,z,.235,2.42,.09,oak);
  box(-4,2.95,-88.96,.25,.12,1.54,oak);
  function board(name,x,y,z,w,h,lines,bg='#103e41',color='#fff6dd',arc=false){
    const el=document.createElement('canvas');el.width=1200;el.height=Math.ceil(1200*h/w);
    const c=el.getContext('2d'),H=el.height;
    c.fillStyle=bg;
    if(arc){
      c.beginPath();c.moveTo(0,H);c.lineTo(0,H*.34);c.quadraticCurveTo(600,-H*.34,1200,H*.34);c.lineTo(1200,H);c.fill();
      c.fillStyle='#54392b';c.beginPath();c.moveTo(0,H*.34);c.quadraticCurveTo(600,-H*.34,1200,H*.34);c.lineTo(1200,H*.65);c.quadraticCurveTo(600,-H*.03,0,H*.65);c.fill();
      const chars=Array.from(lines[0]);c.font='bold 51px Arial';c.fillStyle='#fffaf2';c.textAlign='center';
      const len=chars.reduce((s,t)=>s+c.measureText(t).width,0),step=1120/len;
      let u=40;
      for(const t of chars){
        const dx=c.measureText(t).width*step,q=(u+dx/2-600)/600;
        c.save();c.translate(u+dx/2,H*(.215+.34*q*q));c.rotate(Math.atan(.68*H*q/600));c.fillText(t,0,0,dx);c.restore();u+=dx;
      }
      c.font='bold 69px Arial';c.fillText(lines[1],600,H*.84,985);
    }else{
      c.fillRect(0,0,1200,H);c.textAlign='center';c.textBaseline='middle';c.fillStyle=color;
      lines.forEach((t,i)=>{c.font='bold '+Math.floor(H*(lines.length===1?.56:i===0?.34:.23))+'px Arial';c.fillText(t,600,H*(i+.55)/lines.length,1130)});
    }
    const map=new T.CanvasTexture(el);map.colorSpace=T.SRGBColorSpace;
    const mesh=new T.Mesh(new T.PlaneGeometry(w,h),new T.MeshBasicMaterial({map,alphaTest:.5}));
    mesh.name=name;mesh.position.set(x,y,z);scene.add(mesh);
  }
  // Retain the original unbroken tower base and use the side gallery.
  box(3.74,.36,-83.92,3.42,.72,.44,white);
  box(3.74,.27,-84.74,3.42,.54,1.22,white);
  for(const side of [-1,1]){
    const x=3.74+1.71*side;
    box(x,2.31,-79.61,.10,2.88,8.93,white);
    for(const h of [1.1,1.8])box(x-side*.055,h,-79.61,.034,.09,8.9,teal);
    for(const j of [0,1,2,3])box(x-side*.055,2.33,-75.48-j*2.78,.05,2.87,.2,0xe1d5a8);
  }
  box(3.74,3.75,-79.66,3.52,.09,9.16,white);
  for(let j=5;j<18;j++)box(3.74,.905,-69.38-j*.822,3.39,.009,.012,0xb6aca1);
  for(const z of [-76.39,-79.61,-82.8])box(3.74,3.68,z,1.1,.06,.21,0xfffffc);
  board('Centre / directions',3.74,3.44,-75.14,3.29,.43,['Auditorium     •     Dining hall   ↑']);
  board('First floor / stairs',-21.34,3.58,-72.27,2.39,.31,['Computer lab   ↑   1F']);
  board('First floor / landing',-19.25,6.38,-75.37,1.49,.31,['Lab   →']);
  box(-14.42,2.34,-75.18,1.53,2.87,.15,0xd3cdbf);
  // Curved Cordoba surround and bilingual fascia from the 36 s view.
  for(const side of [-1,1]){
    box(11.495+side*1.18,2.06,-74.97,.93,2.31,.20,0xb68964);
    for(let i=1;i<8;i++)box(11.495+side*1.18,.91+i*.29,-74.864,.932,.009,.015,0x8d6247);
    box(11.495+side*.697,2.05,-74.99,.071,2.35,.31,oak);
  }
  board('Cordoba Library & Research Hub',11.495,3.54,-74.843,3.3,.71,
    ['CORDOBA LIBRARY & RESEARCH HUB','مكتبة قرطبة ومركز البحوث'],'#c09670','#ffffff',true);
  box(13.58,2.36,-74.95,.98,.83,.12,oak);
  board('Cordoba / plaque',13.58,2.36,-74.88,.91,.76,['CORDOBA','LIBRARY & RESEARCH HUB'],'#323332','#f3dd97');
  board('Conference Hall / First Batch',24.413,3.145,-80.863,1.64,.42,
    ['CONFERENCE HALL','SPONSORED BY FIRST BATCH'],'#774c32','#fff5ee');
  board('OPAC counter',21.035,2.62,-83.406,1.09,.33,['OPAC'],'#815637','#ffffff');
  const batch=new T.InstancedMesh(new T.BoxGeometry(),new T.MeshLambertMaterial(),items.length);
  const matrix=new T.Matrix4(),tint=new T.Color();
  items.forEach(([x,y,z,w,h,d,c],i)=>{
    batch.setMatrixAt(i,matrix.makeScale(w,h,d).setPosition(x,y,z));batch.setColorAt(i,tint.set(c));
  });
  batch.name='College / central passage and library';batch.castShadow=batch.receiveShadow=true;scene.add(batch);
  campus.updateMatrixWorld(true);
}
