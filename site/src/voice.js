import {modeLabel} from './modes.js';

// Voice is opt-in. Only room participants exchange connection descriptions.
// The campus server never receives audio.
export function voiceRoom(notify){
  const button=document.getElementById('voice'),links=new Map(),queue=[];
  let mic=null,self='',lastSeen=0;
  function close(id){
    const link=links.get(id);if(!link)return;
    links.delete(id);link.pc.close();link.audio.srcObject=null;link.audio.remove();
  }
  function stop(){
    mic?.getTracks().forEach(t=>t.stop());mic=null;
    for(const id of links.keys())close(id);
    queue.length=0;button.classList.remove('live');button.textContent='Join voice';
  }
  button.onclick=async()=>{
    if(mic)return stop();
    if(!navigator.mediaDevices?.getUserMedia || !window.RTCPeerConnection){
      notify('Voice needs HTTPS or localhost. Text chat still works.');return;
    }
    button.disabled=true;
    try{
      mic=await navigator.mediaDevices.getUserMedia({audio:{echoCancellation:true,noiseSuppression:true}});
      lastSeen=Date.now();
      mic.getAudioTracks()[0].onended=stop;
      button.classList.add('live');button.textContent='Leave voice';
      notify('Microphone on. Tap Leave voice to disconnect.');
    }catch{notify('Microphone unavailable. Check browser permissions.')}
    finally{button.disabled=false}
  };
  window.addEventListener('pagehide',stop);
  setInterval(()=>{if(mic && Date.now()-lastSeen>10000)stop()},2000);
  async function connect(id,msg){
    try{
      if(msg?.type==='offer')close(id);
      if(msg?.type==='answer'){
        const pc=links.get(id)?.pc;
        if(pc?.signalingState==='have-local-offer')await pc.setRemoteDescription(msg);
        return;
      }
      const pc=new RTCPeerConnection({iceServers:[]}),audio=new Audio();
      links.set(id,{pc,audio});audio.autoplay=true;
      pc.ontrack=e=>{
        audio.srcObject=e.streams[0];
        audio.play().catch(()=>notify('Allow audio playback to hear the room.'));
      };
      pc.onconnectionstatechange=()=>{
        if(pc.connectionState==='failed' && links.get(id)?.pc===pc){
          close(id);notify('Voice connection failed. Use the same local network.');
        }
      };
      for(const track of mic.getTracks())pc.addTrack(track,mic);
      if(msg)await pc.setRemoteDescription(msg);
      await pc.setLocalDescription(await (msg?pc.createAnswer():pc.createOffer()));
      if(pc.iceGatheringState!=='complete')await new Promise(resolve=>{
        pc.onicegatheringstatechange=()=>{if(pc.iceGatheringState==='complete')resolve()};
        setTimeout(resolve,2300);
      });
      if(links.get(id)?.pc===pc)queue.push({to:id,...pc.localDescription.toJSON()});
    }catch{close(id)}
  }
  return {
    start(){button.hidden=!modeLabel().startsWith('Room ')},
    state(){return mic?{on:true,send:queue[0]}:undefined},
    receive(data,sent){
      if(!mic||!sent)return;
      if(sent.send && queue[0]===sent.send)queue.shift();
      if(!data.voice)return;
      lastSeen=Date.now();self=data.id;
      const {ids,messages}=data.voice;
      for(const id of links.keys())if(!ids.includes(id))close(id);
      for(const id of ids)if(self<id&&!links.has(id))connect(id);
      for(const msg of messages)if(ids.includes(msg.from))connect(msg.from,msg);
      const count=[...links.values()].filter(l=>l.pc.connectionState==='connected').length;
      button.textContent='Leave voice · '+(count+1);
    }
  };
}
