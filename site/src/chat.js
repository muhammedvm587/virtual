const get=id=>document.getElementById(id);
const timeFormat=new Intl.DateTimeFormat(undefined,{hour:'2-digit',minute:'2-digit'});

import {endpoint} from './modes.js';
export function createChat({onOpen,onClose,active}){
  const panel=get('chat'),list=get('chat-list'),field=get('chat-message'),info=get('chat-info');
  const send=get('chat-send'),badge=get('chat-count'),peek=get('chat-preview');
  // Use a fresh per-tab identifier. Only a nickname and submitted text are shared.
  const sender=Array.from(crypto.getRandomValues(new Uint8Array(16)),
    byte=>byte.toString(16).padStart(2,'0')).join('');
  let name='',lastIds=null,previewTimer,pollTimer,reading=false,sending=false,version=0;
  let unseen=new Set();
  function status(message='',error=false){
    info.classList.toggle('error',error);
    info.textContent=message || 'Messages are visible for 15 minutes.';
  }
  function clearAlerts(){
    unseen.clear();badge.hidden=true;peek.hidden=true;
    clearTimeout(previewTimer);
  }
  function row(item){
    const line=document.createElement('div'),meta=document.createElement('div');
    const author=document.createElement('bdi'),stamp=document.createElement('time');
    const message=document.createElement('div');
    const mine=item.sender===sender;
    line.className=mine?'chat-line mine':'chat-line';
    line.dataset.id=item.id;
    meta.className='chat-meta';
    author.textContent=mine?'You':item.name;
    stamp.dateTime=new Date(item.at).toISOString();
    stamp.textContent=timeFormat.format(item.at);
    message.dir='auto';message.textContent=item.text;
    meta.append(author,stamp);line.append(meta,message);
    return line;
  }
  function render(messages){
    const ids=new Set(messages.map(m=>m.id));
    const scroll=list.scrollHeight-list.scrollTop-list.clientHeight<65;
    for(const line of Array.from(list.children))if(!ids.has(line.dataset.id))line.remove();
    for(const id of unseen)if(!ids.has(id))unseen.delete(id);
    let latest;
    for(const item of messages){
      if(lastIds?.has(item.id))continue;
      list.append(row(item));
      if(lastIds && !panel.open && item.sender!==sender){unseen.add(item.id);latest=item}
    }
    lastIds=ids;
    if(scroll || sending)list.scrollTop=list.scrollHeight;
    badge.hidden=!unseen.size;badge.textContent=String(unseen.size);
    if(latest){
      peek.textContent=latest.name+' · '+latest.text;
      peek.hidden=false;clearTimeout(previewTimer);
      previewTimer=setTimeout(()=>peek.hidden=true,4600);
    }
  }
  async function api(text){
    const response=await fetch(endpoint('chat'),{cache:'no-store',signal:AbortSignal.timeout(10000),
      ...(text?{method:'POST',headers:{'Content-Type':'application/json'},
        body:JSON.stringify({sender,name,text})}:{})});
    const body=await response.json();
    if(!response.ok)throw new Error(body.error || 'Please try again.');
    return body.messages;
  }
  async function poll(){
    clearTimeout(pollTimer);
    if(!name || document.hidden)return;
    if(!reading && !sending && (active() || panel.open)){
      const pending=version;reading=true;
      try{
        const messages=await api();
        if(version===pending){
          render(messages);
          if(info.dataset.offline){delete info.dataset.offline;status()}
        }
      }catch{
        if(version===pending){
          info.dataset.offline='true';
          status('Chat is offline. Reconnecting…',true);
        }
      }finally{reading=false}
    }
    clearTimeout(pollTimer);
    pollTimer=setTimeout(poll,panel.open?1800:4800);
  }
  function open(){
    if(!name || !active() || panel.open)return;
    panel.showModal();onOpen();
    clearAlerts();list.scrollTop=list.scrollHeight;
    field.focus();poll();
  }
  get('chat-open').onclick=open;
  panel.addEventListener('close',onClose);
  document.addEventListener('visibilitychange',poll);
  get('chat-compose').onsubmit=async e=>{
    e.preventDefault();
    const text=field.value.trim();
    if(!text || sending)return;
    version++;sending=true;send.disabled=true;field.readOnly=true;
    status('Sending…');
    try{
      render(await api(text));field.value='';delete info.dataset.offline;status();
    }catch(error){
      status(error instanceof TypeError?'Message could not be sent. Check your connection.':error.message,true);
    }finally{
      sending=false;send.disabled=false;field.readOnly=false;
      if(panel.open)field.focus();
    }
  };
  return {open,start(nickname){name=nickname;poll()},get visible(){return panel.open}};
}
