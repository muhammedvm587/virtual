import * as T from 'three';
import { finishSetup, ceremony } from './ceremony.js';
import { addStageItems } from './stage-items.js';

function canvasMap(w,h,draw){
  const el=document.createElement('canvas');el.width=w;el.height=h;
  draw(el.getContext('2d'),w,h);
  const tex=new T.CanvasTexture(el);tex.colorSpace=T.SRGBColorSpace;
  return tex;
}
function surface(parent,map,x,y,z,w,h,angle=0){
  const plane=new T.Mesh(new T.PlaneGeometry(w,h),new T.MeshBasicMaterial({map,side:T.DoubleSide}));
  plane.position.set(x,y,z);plane.rotation.y=angle;parent.add(plane);
  return plane;
}
function artwork(title,small,w=1024,h=148){
  return canvasMap(w,h,(ctx,w,h)=>{
    ctx.fillStyle='#073733';ctx.fillRect(0,0,w,h);
    ctx.strokeStyle='#edcf81';ctx.lineWidth=3;
    ctx.strokeRect(9,9,w-18,h-18);
    ctx.textAlign='center';ctx.fillStyle='#efd691';ctx.font='600 '+Math.round(h*.19)+'px Arial';
    ctx.fillText(small,w/2,h*.359,w*.92);
    ctx.fillStyle='#fff7e4';ctx.font='bold '+Math.round(h*.35)+'px Georgia';
    ctx.fillText(title,w/2,h*.773,w*.91);
  });
}
export function buildVenue(scene,campus) {
  const extras=[];
  const pieces=[];
  function box(x,y,z,w,h,d,color,solid=false){
    pieces.push([x,y,z,w,h,d,color]);
    if(solid)extras.push({x,z,w,d:w===0?0:d,minY:y-h/2,maxY:y+h/2});
  }
  finishSetup(campus);
  const gold=0xe5b858,post=0x154348;
  // Leave a pedestrian gap on the tea court side of the second entrance.
  for (const [start,end] of [[4.3,7.55],[12.1,50.77]]){
    const mid=(start+end)/2;
    for(const y of [.21,.93,1.1])box(mid,y,-25,end-start,.075,.09,y>1?gold:post);
    for(let x=start;x<end;x+=.38)box(x,.59,-25,.047,1.13,.067,post);
    extras.push({x:mid,z:-25,w:end-start,d:.12,minY:0,maxY:1.18});
  }
  function sign(label,sub,x,z,width){
    const signHeight=width*.227;
    // The lettering faces the approach. Give the back a solid panel so
    // that people leaving the ground never see mirrored directions.
    box(x,2.02,z,width,signHeight,.08,post);
    const face=surface(scene,artwork(label,sub,1024,232),x,2.02,z+.043,width,signHeight);
    face.material.side=T.FrontSide;
    for(const f of [-.44,.44])box(x+f*width,.99,z,.069,1.98,.069,post);
  }
  sign('First Convocation','MAIN ENTRANCE  •  01',-5.92,-.33,3.71);
  sign('Convocation  ↑','SECOND ENTRANCE  •  02',-6.02,-24.33,3.19);
  sign('Darul Falah Islamic Academy','COLLEGE  •  THALIPARAMBA',-9.1,-67.9,5.67);
  for(const [x,y,title] of [[20.54,3.58,'Reading Room'],[-14.42,6.73,'Computer Lab · First Floor']])
    surface(scene,artwork(title,'DARUL FALAH',720,140),x,y,-74.99,1.91,.372);
  const {idle,backing}=ceremony(scene,box,canvasMap,surface,extras);
  addStageItems(scene,box,canvasMap,surface,extras);
  const instances=new T.InstancedMesh(new T.BoxGeometry(),new T.MeshLambertMaterial(),pieces.length);
  const m=new T.Matrix4();
  pieces.forEach(([x,y,z,w,h,d,color],i)=>{
    instances.setMatrixAt(i,m.makeScale(w,h,d).setPosition(x,y,z));instances.setColorAt(i,new T.Color(color));
  });
  instances.castShadow=instances.receiveShadow=true;scene.add(instances);
  return {extras,idle,backing};
}

export function broadcast(scene,venue,refresh,notify){
  const video=document.createElement('video');
  video.playsInline=true;video.muted=true;video.loop=true;video.crossOrigin='anonymous';
  const tex=new T.VideoTexture(video);
  tex.colorSpace=T.SRGBColorSpace;
  const display=surface(scene,tex,-20.52,3.185,-51,1,1,Math.PI/2);
  display.visible=false;
  let activeId='',url='',lastCheck=0,busy=false,near=false,enabled=false,requested=false;
  let state=null,clock=0,failTime=0;
  function clear(){
    video.pause();video.removeAttribute('src');video.load();
    if(url)URL.revokeObjectURL(url);
    url='';activeId='';display.visible=false;venue.backing.visible=false;venue.idle.visible=true;refresh();
  }
  function sound(){
    video.muted=!enabled || !near || !requested;
    if(!video.muted && state?.playing)video.play().catch(()=>{});
    return !video.muted;
  }
  function sync(){
    if(!state || !activeId || !video.videoWidth)return;
    const time=state.offset+(state.playing?(Date.now()+clock-state.updatedAt)/1000:0);
    if(Number.isFinite(video.duration) && video.duration>0){
      const target=Math.max(0,time)%video.duration;
      if(Math.abs(target-video.currentTime)>(state.playing?.9:.05)) video.currentTime=target;
    }
    if(state.playing && near && enabled){
      if(video.paused)video.play().catch(()=>{requested=false;sound();video.play().catch(()=>{});});
    }else video.pause();
    sound();refresh();
  }
  video.onloadeddata=()=>{
    const ar=video.videoWidth/video.videoHeight;
    display.scale.set(Math.min(6.71,3.94*ar),Math.min(3.94,6.71/ar),1);
    display.visible=venue.backing.visible=true;venue.idle.visible=false;sync();
  };
  video.onseeked=refresh;
  video.onerror=()=>{
    if(!activeId)return;
    notify('The screen video could not play. Check the file format or link permissions.');
    failTime=Date.now();clear();
  };
  async function check(){
    busy=true;lastCheck=Date.now();
    try{
      const response=await fetch('/api/stage',{cache:'no-store',signal:AbortSignal.timeout(10000)});
      if(!response.ok)throw Error();
      const next=await response.json();
      clock=next.now-Date.now();state=next;
      if(state.kind==='idle'){if(activeId)clear();return}
      if(activeId===state.id){sync();return}
      clear();
      if(next.kind==='upload'){
        const chunks=[];
        for(let i=0;i<next.parts;i++){
          const part=await fetch('/api/stage?id='+encodeURIComponent(next.id)+'&part='+i,{signal:AbortSignal.timeout(30000)});
          if(!part.ok)throw Error();chunks.push(await part.blob());
        }
        url=URL.createObjectURL(new Blob(chunks,{type:next.type}));
      }
      activeId=next.id;
      video.src=url || next.url;video.load();
    }catch{failTime=Date.now();notify('Stage connection interrupted. Retrying shortly.');}
    finally{busy=false}
  }
  return {
    update(x,z,playing){
      const inRange=x>=-21 && x<14 && Math.abs(z+51)<15;
      if(inRange!==near || playing!==enabled){
        near=inRange;enabled=playing;
        if(!near || !playing){video.pause();requested=false;}
        else {lastCheck=0;sync()}
        sound();
      }
      if(near && enabled && !busy && Date.now()-lastCheck>4800 && Date.now()-failTime>14000)check();
      return {render:near && enabled && display.visible && !video.paused,
        available:near && display.visible, sound:!video.muted,playing:!!state?.playing};
    },
    toggle(){requested=!requested;sound()}
  };
}
