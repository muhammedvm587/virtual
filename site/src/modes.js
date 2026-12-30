const el=id=>document.getElementById(id);
const code=el('code'),quality=el('quality');
let session='';
const random=n=>Array.from(crypto.getRandomValues(new Uint8Array(n)),v=>v.toString(16).padStart(2,'0')).join('');
quality.value=localStorage.getItem('campus.graphics')||'auto';
quality.onchange=()=>{localStorage.setItem('campus.graphics',quality.value);location.reload()};
const panel=el('join-panel');
el('cancel-room').onclick=()=>panel.close();
export function chooseMode(mode,ready){
  session='';
  if(mode==='join'){
    el('join-form').onsubmit=e=>{
      e.preventDefault();session='room-'+code.value.toUpperCase();
      panel.close();ready();
    };
    panel.showModal();code.focus();return;
  }
  if(mode==='create')session='room-'+random(6).toUpperCase();
  if(mode==='solo'){
    const id=sessionStorage.getItem('solo')||random(16);
    sessionStorage.setItem('solo',id);session='solo-'+id;
  }
  ready();
}
export const endpoint=api=>'/api/'+api+(session?'?room='+session:'');
export const modeLabel=()=>session.startsWith('room-')?'Room '+session.slice(5):session?'Solo Explore':'Public campus';
