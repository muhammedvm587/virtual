import {youtube,youtubeFrame} from './youtube.js';
let monitorYT,previewYT;
function timing(s){
  return {stamp:s.updatedAt,playing:s.playing,seconds:0,restart:s.restart};
}
// The admin key lives only in this module's memory while the page is unlocked.
import { videoBytes as LIMIT, chunkBytes as CHUNK, videoLimitMessage } from './video-limits.js';
const el = id => document.getElementById(id);
const preview = el('preview'), monitor = el('monitor');
let key = '', session = 0, busy = false, requestVersion = 0;
let screen = null, draft = null, validation = 0, previewURL, monitorURL;
let previewTimer, monitorLoad, refreshing = false;
const say = (id, message='') => { el(id).textContent = message; };
const errorMessage = err => err instanceof TypeError ? 'Could not reach the stage server. Check your connection and try again.' : err.message;

async function api(command, query='', signal) {
  const options = { cache:'no-store', credentials:'omit', redirect:'error', signal };
  const sent = session;
  if (command) {
    if (!key) throw new Error('Unlock the controls first.');
    const binary = command instanceof Blob;
    options.method = 'POST';
    options.headers = {
      'Content-Type': binary ? 'application/octet-stream' : 'application/json',
      Authorization: 'Bearer '+key
    };
    options.body = binary ? command : JSON.stringify(command);
  }
  const res = await fetch('/api/stage'+query, options);
  if (sent !== session) throw new Error('Controls locked.');
  if (!command && query && res.ok) return res.blob();
  const response = await res.json().catch(()=>null);
  if (!res.ok || !response) {
    const message = response?.error || 'Stage controls are unavailable. Open the game from the campus server.';
    if (res.status===401 && !el('desk').hidden) lock(message);
    throw new Error(message);
  }
  return response;
}

function buttons() {
  const active = screen && screen.kind!=='idle';
  for (const id of ['playback','restart','clear']) el(id).disabled = busy || !active;
  el('default-film').disabled=busy;
  el('editor').disabled = busy;
  el('publish').disabled = busy || !draft;
  el('publish').firstChild.textContent = active ? 'Replace stage video ' : 'Send to stage ';
  say('playback',screen?.playing ? 'Pause' : 'Play');
}

function clearVideo(video, url) {
  video.pause();
  video.removeAttribute('src');
  video.load();
  if (url) URL.revokeObjectURL(url);
}
function resetDraft() {
  previewYT?.remove();previewYT=null;preview.hidden=false;
  validation++;
  clearTimeout(previewTimer);
  preview.onloadeddata = preview.onerror = null;
  clearVideo(preview, previewURL);
  draft = null;
  previewURL = null;
  el('preview-wrap').hidden = true;
  say('draft','Preview your video before sending it to the stage.');
  buttons();
}
function discard() {
  resetDraft();
  el('file').value = el('url').value = '';
  say('error'); say('message');
}
function lock(message='') {
  key = '';
  session++;
  requestVersion++;
  screen = null;
  busy = false;
  monitorYT?.remove();monitorYT=null;
  monitorLoad?.abort();
  monitor.onerror = monitor.onloadedmetadata = null;
  clearVideo(monitor, monitorURL);
  monitorURL = null;
  monitor.hidden = true;
  el('empty').hidden = false;
  discard();
  el('confirm-clear').close();
  el('progress').hidden = true;
  el('access').reset();
  say('clock'); say('monitor-error'); say('access-error',message);
  say('current','No video selected');
  el('gate').hidden = false;
  el('desk').hidden = el('lock').hidden = true;
  el('key').focus();
}
el('lock').onclick = () => lock();
window.addEventListener('pagehide',()=>lock());
el('access').onsubmit = async event => {
  event.preventDefault();
  key = el('key').value.trim();
  el('key').value = '';
  if (!key) { say('access-error','Enter your admin key.'); return; }
  const sent=++session;
  say('access-error'); el('unlock').disabled = true;
  try {
    const check = await api({action:'check'});
    if (!check.ok || sent!==session) return;
    el('gate').hidden=true;
    el('desk').hidden=el('lock').hidden=false;
    el('title').focus();
    await refresh();
  } catch (err) {
    if (sent===session) lock(errorMessage(err));
  } finally { el('unlock').disabled=false; }
};

function duration(seconds) {
  if (!Number.isFinite(seconds)) return '';
  const n = Math.max(0,Math.floor(seconds));
  return Math.floor(n/60)+':'+String(n%60).padStart(2,'0');
}
function badge(state,text) {
  el('status').dataset.state = state;
  if(el('status').textContent!==text) say('status',text);
}
function sync() {
  if (!screen || screen.kind==='idle' || !monitor.readyState) return;
  const elapsed = screen.now - screen.updatedAt + performance.now() - screen.received;
  const seconds = screen.offset + (screen.playing ? Math.max(0,elapsed/1000) : 0);
  if (Number.isFinite(monitor.duration) && monitor.duration>0) {
    const target = seconds % monitor.duration;
    if (Math.abs(monitor.currentTime-target)>(screen.playing?.65:.05)) monitor.currentTime=target;
  }
  if (screen.playing && monitor.paused) {
    monitor.play().catch(err=>{
      if (err.name!=='AbortError' && screen?.playing) say('monitor-error','The browser could not start this preview. Check the video source.');
    });
  } else if (!screen.playing) monitor.pause();
}
monitor.ontimeupdate = () => {
  if(!screen || monitor.hidden || !Number.isFinite(monitor.duration)) return;
  say('clock',duration(monitor.currentTime)+' / '+duration(monitor.duration));
};
async function loadMonitor(state) {
  monitorYT?.remove();monitorYT=null;
  monitorLoad?.abort();
  const controller = monitorLoad = new AbortController();
  monitor.onerror = monitor.onloadedmetadata = null;
  clearVideo(monitor,monitorURL);
  monitorURL = null;
  monitor.hidden = true; el('empty').hidden=false;
  say('clock'); say('monitor-error');
  if (state.kind==='idle') return;
  const info=youtube(state.url);
  if(info){
    el('empty').hidden=true;
    monitorYT=youtubeFrame(info,timing(state),msg=>say('monitor-error',msg));
    monitor.after(monitorYT.frame);return;
  }
  const fail = () => {
    if (!controller.signal.aborted) say('monitor-error','Unable to preview the current video. Check its link or send another video.');
  };
  try {
    let src = state.url;
    if(state.kind==='upload') {
      const buffers=[];
      for (let part=0;part<state.parts;part++) {
        const query='?id='+encodeURIComponent(state.id)+'&part='+part;
        buffers.push(await api(null,query,controller.signal));
      }
      if(controller.signal.aborted) return;
      src = monitorURL = URL.createObjectURL(new Blob(buffers,{type:state.type}));
    }
    monitor.muted=true;
    monitor.crossOrigin='anonymous';
    monitor.onloadedmetadata = () => {
      if(controller.signal.aborted)return;
      monitor.hidden=false; el('empty').hidden=true;
      sync();
    };
    monitor.onerror=fail;
    monitor.src=src;
  } catch { fail(); }
}
function show(state) {
  if('hasDefault' in state)el('default-film').hidden=!state.hasDefault;
  const changed = !screen || state.id!==screen.id || state.kind!==screen.kind;
  screen = {...state,received:performance.now()};
  const idle=state.kind==='idle';
  badge(idle?'idle':state.playing?'live':'paused',idle?'Standby':state.playing?'Playing':'Paused');
  say('current',idle?'No video selected':state.kind==='default'?'03 Malayalam · Default':state.kind==='link'?new URL(state.url).hostname:
    (state.type==='video/webm'?'WebM':'MP4')+' upload');
  buttons();
  const info=youtube(state.url);
  el('restart').hidden=!!info?.live;
  if(info)say('current',info.live?'YouTube Live':'YouTube');
  if(changed)loadMonitor(state);
  else if(monitorYT)monitorYT.set(timing(state));
  else sync();
}
async function refresh() {
  if(!key || busy || refreshing || el('desk').hidden)return;
  refreshing=true;
  const version=++requestVersion;
  try {
    const state=await api();
    if(version!==requestVersion || !key)return;
    show(state);
  } catch {
    if(version===requestVersion && key) badge('offline','Reconnecting');
  } finally { refreshing=false; }
}
setInterval(()=>{ if(!document.hidden)refresh(); },4500);
document.addEventListener('visibilitychange',()=>{ if(!document.hidden)refresh(); });

function validate(source) {
  resetDraft(); say('error'); say('message');
  const version=validation;
  const fail=()=>{
    if (version!==validation)return;
    resetDraft();
    say('error',source.file?'This file did not play. Choose a playable MP4 or WebM video.':
      'This link did not play. Check that the file is public and its host allows cross-site video playback, or upload the file.');
  };
  say('draft','Checking video playback…');
  preview.crossOrigin='anonymous';
  preview.muted=true;
  preview.onloadeddata=()=>{
    if (version!==validation)return;
    if (!preview.videoWidth || !preview.videoHeight || !Number.isFinite(preview.duration) || !preview.duration) {
      fail();return;
    }
    clearTimeout(previewTimer);
    draft=source;
    el('preview-wrap').hidden=false;
    say('draft',duration(preview.duration)+' • '+preview.videoWidth+' × '+preview.videoHeight+
      (source.file?' • '+(source.file.size/1e6).toFixed(2)+' MB':''));
    buttons();
  };
  preview.onerror=fail;
  previewTimer=setTimeout(fail,25000);
  preview.preload='auto';
  preview.src=source.file ? (previewURL=URL.createObjectURL(source.file)) : source.url;
}
el('file').onchange=()=>{
  const file=el('file').files[0];
  resetDraft(); say('error'); say('message');
  if (!file)return;
  const type=/\.mp4$/i.test(file.name)?'video/mp4':/\.webm$/i.test(file.name)?'video/webm':null;
  if (!file.size || !type) {say('error','Choose a non-empty MP4 or WebM video.');return;}
  if (file.size>LIMIT) {say('error',videoLimitMessage);return;}
  validate({file,type});
};
el('live-link').onchange=()=>resetDraft();
el('url').oninput=()=>{el('live-link').checked=!!youtube(el('url').value.trim())?.live;resetDraft();say('error');say('message');};
el('link-form').onsubmit=event=>{
  event.preventDefault();
  resetDraft(); say('message');say('error');
  const input=el('url').value.trim();
  let link;
  try {link=new URL(input);} catch {}
  if(!link || !/^https:\/\//i.test(input) || /[\s\\]/.test(input) || link.username || link.password) {
    say('error','Enter a direct HTTPS video link without a username or password.');return;
  }
  if(/(^|\.)(youtube\.com|youtu\.be|youtube-nocookie\.com)$/i.test(link.hostname)) {
    const info=youtube(input);
    if(!info){say('error','Paste a specific YouTube video or live-stream URL.');return}
    resetDraft();
    info.live=el('live-link').checked;
    draft={url:'https://www.youtube.com/'+(info.live?'live/':'watch?v=')+info.id};
    preview.hidden=true;
    previewYT=youtubeFrame(info,{playing:true,seconds:0},msg=>{say('error',msg);draft=null;buttons()});
    preview.after(previewYT.frame);el('preview-wrap').hidden=false;
    say('draft',info.live?'YouTube Live preview':'YouTube preview');buttons();return;
  }
  validate({url:link.href});
};
for (const input of [el('local'),el('remote')]) input.onchange=()=>{
  discard();
  el('upload-form').hidden=el('remote').checked;
  el('link-form').hidden=el('local').checked;
};
el('discard').onclick=()=>{discard();el(el('local').checked?'file':'url').focus();};

async function run(action) {
  if(busy || !key || (action==='publish' && !draft))return;
  const sent=session;
  ++requestVersion;
  busy=true;
  buttons();say('message');say('error');
  const progress=el('progress');
  try {
    let command={action};
    if(action==='publish') {
      preview.pause();
      const {file,url,type}=draft;
      if(file) {
        const id=crypto.randomUUID();
        const parts=Math.ceil(file.size/CHUNK);
        progress.max=file.size;progress.value=0;progress.hidden=false;
        for(let part=0;part<parts;part++) {
          say('message','Uploading part '+(part+1)+' of '+parts+'…');
          const chunk=file.slice(part*CHUNK,(part+1)*CHUNK);
          await api(chunk,'?id='+id+'&part='+part);
          if(sent!==session)return;
          progress.value+=chunk.size;
        }
        command={action,id,parts,type};
      } else command={action:'link',url};
      say('message','Sending to the stage…');
    }
    const state=await api(command);
    if(sent!==session)return;
    if(action==='publish')discard();
    show(state);
    say('message',({publish:'Video sent to the stage.',pause:'Playback paused.',play:'Playback resumed.',
      restart:'Playing from the beginning.',clear:'Stage screen cleared.',default:'Playing 03 Malayalam.'})[action]);
  } catch(err) {
    if(sent===session){say('message');say('error',errorMessage(err));}
  } finally {
    if(sent===session){busy=false;progress.hidden=true;buttons();}
  }
}
el('fleet-reset').onclick=async()=>{
  if(!key||busy||!confirm('Return all campus vehicles and drivers to their starting spots in every room?'))return;
  el('fleet-reset').disabled=true;
  try{
    await api({action:'resetVehicles',confirm:'vehicles-only'});
    say('fleet-status','Vehicle reset sent. Active rooms will update within a few seconds.');
  }catch(err){say('fleet-status',errorMessage(err))}
  finally{el('fleet-reset').disabled=false}
};
el('publish').onclick=()=>run('publish');
el('playback').onclick=()=>run(screen?.playing?'pause':'play');
el('restart').onclick=()=>run('restart');
el('default-film').onclick=()=>{
  if(screen?.kind==='upload' && !confirm('Replace the current stage upload with 03 Malayalam?'))return;
  run('default');
};
el('clear').onclick=()=>{el('confirm-clear').returnValue='';el('confirm-clear').showModal();};
el('confirm-clear').onclose=()=>{if(el('confirm-clear').returnValue==='clear')run('clear');};
