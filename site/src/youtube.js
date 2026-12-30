const host='https://www.youtube.com';
export function youtube(value){
  let u;
  try{u=new URL(value)}catch{return null}
  if(u.protocol!=='https:'||u.username||u.password||u.port)return null;
  const h=u.hostname.replace(/^(www|m|music)\./,'');
  const [,path,part]=u.pathname.split('/');
  const id=h==='youtu.be'?path:['youtube.com','youtube-nocookie.com'].includes(h)?
    path==='watch'?u.searchParams.get('v'):['embed','live','shorts'].includes(path)?part:null:null;
  return /^[\w-]{11}$/.test(id||'')?{id,live:path==='live'}:null;
}

// Keep the third-party player in a cross-origin frame. No third-party script
// runs in the admin page, which holds the stage credential.
export function youtubeFrame(info,initial,problem){
  const frame=document.createElement('iframe');
  frame.title=info.live?'Campus live stream':'Campus video';
  frame.allow='autoplay; encrypted-media; fullscreen; picture-in-picture';
  frame.referrerPolicy='strict-origin-when-cross-origin';
  frame.style.cssText='border:0;width:100%;aspect-ratio:16/9;display:block;background:black';
  const query=new URLSearchParams({enablejsapi:'1',origin:location.origin,playsinline:'1',mute:'1',
    autoplay:initial.playing?'1':'0',rel:'0'});
  if(!info.live){
    query.set('loop','1');query.set('playlist',info.id);
    query.set('start',Math.max(0,Math.floor(initial.seconds||0)));
  }
  frame.src=host+'/embed/'+info.id+'?'+query;
  let desired=initial,ready=false,lastRestart=initial.restart,muted=true,timer;
  const send=data=>frame.contentWindow?.postMessage(JSON.stringify(data),host);
  const call=(func,...args)=>send({event:'command',func,args});
  function apply(){
    if(!ready)return;
    if(!info.live && desired.restart!==lastRestart){
      call('seekTo',Math.max(0,desired.seconds||0),true);
      lastRestart=desired.restart;
    }
    call(muted?'mute':'unMute');
    call(desired.playing?'playVideo':'pauseVideo');
  }
  function message(e){
    if(e.origin!==host||e.source!==frame.contentWindow)return;
    let data;try{data=JSON.parse(e.data)}catch{return}
    if(data?.event==='onReady'||data?.event==='initialDelivery'){
      if(ready)return;
      ready=true;clearInterval(timer);call('addEventListener','onError');apply();
    }
    if(data?.event==='onError')problem?.('YouTube could not play this video. Check embedding permissions and stream availability.');
  }
  window.addEventListener('message',message);
  frame.onload=()=>{
    clearInterval(timer);
    let tries=0;
    const hello=()=>{send({event:'listening',id:1});if(++tries>=25)clearInterval(timer)};
    if(!ready){timer=setInterval(hello,400);hello()}
  };
  return {frame,set(next){
    const changed=desired.playing!==next.playing||desired.stamp!==next.stamp;
    desired=next;if(changed)apply();
  },resume(){if(desired.playing)call('playVideo')},mute(value){if(muted!==value){muted=value;call(value?'mute':'unMute')}},
  remove(){frame.onload=null;clearInterval(timer);window.removeEventListener('message',message);frame.remove()}};
}
