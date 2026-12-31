import {youtube,youtubeFrame} from './youtube.js';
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
  // Project the real YouTube frame on top of the canvas. Opaque WebGL
  // compositors and mobile browsers cannot reliably expose a frame behind it.
  const windowMesh=display;
  let yt=null;
  const local=new T.Matrix4().makeScale(6.71/960,-3.94/564,1).setPosition(-3.355,1.97,0);
  const projected=new T.Matrix4(),viewport=new T.Matrix4();
  function project(camera){
    if(!yt)return;
    const frame=yt.frame;
    if(!enabled||!near||camera.position.x<=-20.52){
      frame.style.visibility='hidden';return;
    }
    
    frame.style.visibility='visible';
    camera.updateMatrixWorld();windowMesh.updateMatrixWorld();
    const w=innerWidth/2,h=innerHeight/2;
    viewport.set(w,0,0,w, 0,-h,0,h, 0,0,1,0, 0,0,0,1);
    projected.copy(viewport).multiply(camera.projectionMatrix).multiply(camera.matrixWorldInverse)
      .multiply(windowMesh.matrixWorld).multiply(local);
    const e=projected.elements;
    if(e[15]+Math.max(0,e[3]*960)+Math.max(0,e[7]*564)<.05){frame.style.visibility='hidden';return}
    frame.style.transform='matrix3d('+projected.elements.join(',')+')';
  }
  function syncYT(){
    yt.set({playing:state.playing&&enabled&&near,stamp:state.updatedAt,
      seconds:0,restart:state.restart});
    yt.mute(!requested||!enabled||!near);
  }
  let activeId='',url='',lastCheck=0,busy=false,near=false,enabled=false,requested=false;
  let state=null,failTime=0,transfer=null,stallAt=0,playhead=-1;
  function clear(){
    stallAt=0;playhead=-1;
    yt?.remove();yt=null;
    video.pause();video.removeAttribute('src');video.load();
    if(url)URL.revokeObjectURL(url);
    url='';activeId='';display.visible=false;venue.backing.visible=false;venue.idle.visible=true;refresh();
  }
  function sound(){
    if(yt){syncYT();return requested}
    video.muted=!enabled || !near || !requested;
    if(!video.muted && state?.playing)video.play().catch(()=>{});
    return !video.muted;
  }
  function sync(){
    if(yt){syncYT();return}
    if(!state || !activeId || !video.videoWidth)return;
    if(state.playing && near && enabled){
      if(video.paused)video.play().catch(()=>{requested=false;sound();video.play().catch(()=>{});});
    }else video.pause();
    sound();refresh();
  }
  video.onloadeddata=()=>{
    if(yt||!activeId)return;
    const ar=video.videoWidth/video.videoHeight;
    display.scale.set(Math.min(6.71,3.94*ar),Math.min(3.94,6.71/ar),1);
    display.visible=venue.backing.visible=true;venue.idle.visible=false;sync();
  };
  video.onseeked=refresh;
  video.onerror=()=>{
    if(!activeId||yt)return;
    notify('The screen video could not play. Check the file format or link permissions.');
    failTime=Date.now();clear();
  };
  async function check(){
    busy=true;lastCheck=Date.now();
    try{
      const response=await fetch('/api/stage',{cache:'no-store',signal:AbortSignal.timeout(30000)});
      if(!near)return;
      if(!response.ok)throw Error();
      const next=await response.json();
      const restarted=next.restart && next.restart!==state?.restart;
      state=next;
      if(restarted&&activeId===next.id&&!yt&&video.readyState)video.currentTime=0;
      if(state.kind==='idle'){if(activeId)clear();return}
      if(activeId===state.id){sync();return}
      clear();
      const info=youtube(next.url);
      if(info){
        activeId=next.id;
        yt=youtubeFrame(info,{playing:next.playing&&enabled&&near,stamp:next.updatedAt,
          seconds:0,restart:next.restart},notify);
        yt.frame.style.cssText='position:fixed;left:0;top:0;width:960px;height:564px;border:0;transform-origin:0 0;pointer-events:none;visibility:hidden';
        document.getElementById('world').after(yt.frame);
        venue.backing.visible=true;venue.idle.visible=false;syncYT();refresh();return;
      }
      if(next.kind==='upload'){
        const chunks=new Array(next.parts);
        const controller=transfer=new AbortController();
        let cursor=0;
        async function worker(){
          while(cursor<next.parts){
            const i=cursor++;
            const signal=AbortSignal.any([controller.signal,AbortSignal.timeout(30000)]);
            const part=await fetch('/api/stage?id='+encodeURIComponent(next.id)+'&part='+i,{signal});
            if(!part.ok)throw Error('Stage part unavailable');
            chunks[i]=await part.blob();
          }
        }
        await Promise.all(Array.from({length:Math.min(3,next.parts)},worker));
        if(controller.signal.aborted||!near)return;
        url=URL.createObjectURL(new Blob(chunks,{type:next.type}));
      }
      activeId=next.id;
      video.src=url || next.url;video.load();
    }catch(error){
      if(transfer?.signal.aborted)return;
      transfer?.abort();
      console.warn('Stage playback',error.name,error.message);
      failTime=Date.now();if(!activeId)notify('Connecting to the stage…');
    }
    finally{busy=false;transfer=null}
  }
  return {
    project,
    update(x,z,playing){
      const inRange=x>=-21 && x<14 && Math.abs(z+51)<15;
      if(inRange!==near || playing!==enabled){
        near=inRange;enabled=playing;
        if(!near || !playing){video.pause();requested=false;}
        if(near&&playing){lastCheck=0;sync()}
        sound();
      }
      if(!near){transfer?.abort();if(activeId)clear()}
      if(near&&enabled&&activeId&&!yt&&state?.playing){
        const now=Date.now();
        if(playhead!==video.currentTime||!stallAt){playhead=video.currentTime;stallAt=now}
        else if(now-stallAt>4000){
          stallAt=now;
          if(video.readyState>=2&&video.paused)sync();
          else if(video.readyState>=1&&Number.isFinite(video.duration)){
            video.currentTime=Math.min(video.duration,video.currentTime+.05);
            sync();
          }
        }
      }else stallAt=0;
      if(near && enabled && !busy && Date.now()-lastCheck>4800 && Date.now()-failTime>3500)check();
      return {render:near && enabled && display.visible && !video.paused,
        available:near && (display.visible||!!yt), sound:yt?requested:!video.muted,playing:!!state?.playing};
    },
    toggle(){requested=!requested;sound();yt?.resume()}
  };
}
