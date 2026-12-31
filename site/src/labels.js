import * as T from 'three';

// The seated crowds are batched. Their name anchors are registered when
// each seat is placed, so the people can still share geometry.
const mobile=matchMedia('(pointer:coarse)').matches;
const first='Adil Rayyan Anas Yasin Hamza Nabeel Faris Zaid Rahim Shamil Ilyas Sameer Junaid Ameen Ashraf Noufal Saif Haris Yusuf Bilal Zayan Imran Salman Nihal Rashid Irfan Rafi Basil Faiz Rayan Hasan Faisal Umar Nizar Niyas Rameez Aadil Adnan Arif Hashim Sadiq Rafeeq Jamal Ismail Siraj Rihan Afsal Anwar Rizwan Fawaz'.split(' ');
const titles={shaikh:'Shaikh ',usthad:'Usthad '};
const measure=document.createElement('canvas').getContext('2d');
measure.font='600 31px "Segoe UI",Arial,sans-serif';
function badge(title,live){
  const canvas=document.createElement('canvas'),ctx=canvas.getContext('2d');
  const font='600 31px "Segoe UI",Arial,sans-serif';
  ctx.font=font;
  const w=canvas.width=Math.min(466,Math.ceil(ctx.measureText(title).width)+68);
  canvas.height=60;
  ctx.fillStyle=live?'#062930f5':'#10232de0';
  ctx.strokeStyle=live?'#5aedcb':'#ffdea576';ctx.lineWidth=2;
  ctx.beginPath();ctx.roundRect(2,2,w-4,56,27);ctx.fill();ctx.stroke();
  ctx.fillStyle=live?'#6af4c7':'#f4cb83';
  ctx.beginPath();ctx.arc(22,30,6.5,0,Math.PI*2);ctx.fill();
  ctx.fillStyle='#fffdf4';ctx.font=font;ctx.textBaseline='middle';
  ctx.fillText(title,38,30,w-53);
  const map=new T.CanvasTexture(canvas);map.colorSpace=T.SRGBColorSpace;
  const mesh=new T.Sprite(new T.SpriteMaterial({map,depthWrite:false,fog:false}));
  mesh.center.set(.5,0);mesh.renderOrder=live?12:11;
  mesh.name='Name / '+title;
  mesh.userData.ratio=w/60;
  return mesh;
}
export function nameplates(scene){
  const layer=new T.Group();layer.visible=false;layer.name='Visitor names';scene.add(layer);
  const tags=new Set(),staticNames=[];
  const anchor=new T.Vector3();
  function add(title,live=true){
    const entry={title,live,position:new T.Vector3(),visible:true};
    tags.add(entry);return entry;
  }
  function register(style,x,y,z){
    const i=staticNames.length;
    const suffix=i<first.length?'':' '+String.fromCharCode(64+Math.floor(i/first.length))+'.';
    const item=add((titles[style]||'')+first[i%first.length]+suffix,false);
    item.position.set(x,y,z);staticNames.push(item);return item;
  }
  function remove(entry){
    if(!entry)return;
    const m=entry.mesh;tags.delete(entry);
    if(m){m.removeFromParent();m.material.map.dispose();m.material.dispose()}
  }
  function draw(camera,enabled){
    layer.visible=enabled;
    if(!enabled)return;
    camera.updateMatrixWorld();
    const unit=2*Math.tan(camera.fov*Math.PI/360)/Math.max(1,innerHeight);
    const entries=[];
    for(const tag of tags){
      if(tag.mesh)tag.mesh.visible=false;
      if(!tag.visible)continue;
      anchor.copy(tag.position).applyMatrix4(camera.matrixWorldInverse);
      const depth=-anchor.z;
      if(depth<.45 || depth>(tag.live?54:mobile?6:13))continue;
      anchor.applyMatrix4(camera.projectionMatrix);
      if(Math.abs(anchor.x)>1.18 || Math.abs(anchor.y)>1.08)continue;
      tag.depth=depth;tag.x=anchor.x*innerWidth/2;tag.y=anchor.y*innerHeight/2;
      entries.push(tag);
    }
    // Keep players readable in a crowded audience. Nearby visitors take
    // priority when two names would cover each other on the screen.
    entries.sort((a,b)=>Number(b.live)-Number(a.live)||a.depth-b.depth);
    const used=[];
    for(const tag of entries){
      if(mobile&&used.length>=14)break;
      const h=tag.live?Math.max(20,29-tag.depth*.32):mobile?15:Math.max(16,24-tag.depth*.64);
      tag.ratio??=Math.min(466,Math.ceil(measure.measureText(tag.title).width)+68)/60;
      const width=h*tag.ratio;
      let lift=0;
      while(lift<=2*h && used.some(o=>Math.abs(tag.x-o.x)<(width+o.width)*.5+2 &&
        Math.abs(tag.y+lift-o.y)<h+2))lift+=h+3;
      if(lift>2*h || (!tag.live && lift>h+4))continue;
      used.push({x:tag.x,y:tag.y+lift,width});
      if(!tag.mesh){tag.mesh=badge(tag.title,tag.live);layer.add(tag.mesh)}
      const m=tag.mesh,scale=unit*tag.depth;
      m.position.copy(tag.position);m.position.y+=lift*scale;
      m.scale.set(width*scale,h*scale,1);m.visible=true;
    }
  }
  return {register,add,remove,draw,layer,get npcCount(){return staticNames.length}};
}
