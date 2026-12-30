// The server sends choices and completion flags. It keeps the answer key
// and returns the player's updated balance after each submission.
export function createQuiz({request,pause,resume,active,notify,wear}){
  const get=id=>document.getElementById(id);
  const element=(tag,text)=>{
    const el=document.createElement(tag);
    if(text!=null)el.textContent=text;
    return el;
  };
  const app=get('app'),mission=get('mission'),location=mission.parentElement;
  const wallet=element('button'),badge=element('span'),count=element('span','0');
  badge.className='quiz-coin';badge.setAttribute('aria-hidden','true');
  count.id='coin-count';wallet.id='coins';wallet.title='Shop and leaderboard';
  wallet.append(badge,count,element('span','Missions & Shop'));
  const strip=element('div');strip.id='quiz-strip';
  mission.before(strip);strip.append(mission,wallet);
  const launch=element('button');
  launch.id='quiz-open';launch.className='glass';launch.hidden=true;
  launch.append(element('kbd','K'),'Quiz');get('actions').append(launch);
  for(const b of [wallet,launch])b.setAttribute('aria-haspopup','dialog');
  // On phones, leave the chat button below the location card even when a
  // long place name wraps or the coin balance gains a digit.
  new ResizeObserver(()=>{
    if(location.offsetHeight)app.style.setProperty('--place-h',location.offsetHeight+'px');
  }).observe(location);

  const panel=element('dialog');panel.id='quiz';
  panel.setAttribute('aria-labelledby','quiz-title');
  // All variable content, including names and choices, is assigned as text.
  panel.innerHTML=`
    <div class="dialog-head">
      <div><div class="quiz-kicker">Campus quiz</div><h2 id="quiz-title"></h2></div>
      <button type="button" id="quiz-close" class="close" aria-label="Close quiz">×</button>
    </div>
    <div class="quiz-summary">
      <strong><span class="quiz-coin" aria-hidden="true"></span><span id="quiz-balance"></span></strong>
      <span>One attempt per question. Earn 10 coins for each correct answer.</span>
    </div>
    <div id="quiz-body">
      <section id="quiz-play" aria-labelledby="quiz-question">
        <div id="quiz-progress"></div>
        <h3 id="quiz-question" tabindex="-1" dir="auto"></h3>
        <div id="quiz-choices"></div>
        <div id="quiz-feedback">
          <p id="quiz-result" role="status"></p>
          <button id="quiz-next" hidden>Next question →</button>
        </div>
      </section>
      <section id="quiz-board">
        <div id="elite-tabs"><button id="elite-tab">Missions</button><button id="store-tab">Shop</button></div>
        <div id="elite-list"></div><div id="campus-shop" hidden></div><strong>Leaderboard · lifetime coins</strong>
        <ol id="quiz-leaders"></ol>
        <p id="quiz-empty">No scores yet.</p>
        <button id="quiz-refresh">Refresh scores</button>
      </section>
    </div>
    <p id="quiz-status" role="status"></p>
    <button id="quiz-retry" hidden>Reload quiz</button>`;
  app.append(panel);
  const title=get('quiz-title'),status=get('quiz-status'),retry=get('quiz-retry');
  const body=get('quiz-body'),question=get('quiz-question'),choices=get('quiz-choices');
  const result=get('quiz-result'),next=get('quiz-next'),leaders=get('quiz-leaders');
  const refreshButton=get('quiz-refresh');
  let nearby=null,station=null,questions=[],current=null,busy=false,version=0;

  function update(spot){
    const available=spot && !app.classList.contains('competing')?spot:null;
    if(available===nearby)return;
    nearby=available;launch.hidden=!nearby;
    if(nearby)launch.title='Quiz · '+nearby.label;
  }
  const tasks={ride:'Drive a vehicle',swim:'Swim in the pond',tea:'Drink chaya at a table',veranda:'Find the veranda quiz',passage:'Find the centre passage quiz',gallery:'Find the lab gallery quiz'};
  let completed=new Set(),checking=false,after=0;
  function checkMission(id,time){
    if(!id||completed.has(id)||busy||checking||time<after||panel.open)return;
    checking=true;after=time+1800;
    request({type:'mission',id}).then(data=>{
      if(!data||data.error)return;
      scores(data);
      if(data.awarded)notify(tasks[id]+'  ✓  +10 coins',3500);
    }).catch(()=>{}).finally(()=>{checking=false});
  }
  const products={ruby:'Ruby shirt',jade:'Jade robe',comet:'Comet bike',aurora:'Aurora GT'};
  let owned=new Set();
  window.addEventListener('campus-prize',({detail})=>{
    scores(detail);
    notify('Race won! +30 coins',5000);
  });
  const listTasks=get('elite-list');
  function tab(store){
    get('campus-shop').hidden=!store;listTasks.hidden=store;
    get('elite-tab').setAttribute('aria-pressed',String(!store));
    get('store-tab').setAttribute('aria-pressed',String(store));
    status.textContent='';
  }
  get('elite-tab').onclick=()=>tab(false);
  get('store-tab').onclick=()=>tab(true);
  function renderTasks(tasks){
    const available=tasks.filter(t=>!t.paid&&t.value===t.target).length;
    wallet.title=available?available+' mission rewards ready':'Missions, shop and leaderboard';
    wallet.lastElementChild.textContent=available?'Claim ('+available+')':'Missions & Shop';
    listTasks.replaceChildren(element('p',tasks.filter(t=>t.paid).length+' / '+tasks.length+' claimed · '+tasks.reduce((n,t)=>n+(t.paid?0:t.prize),0)+' coins remaining'));
    for(const t of tasks){
      const row=element('article'),top=element('div'),btn=element('button');
      const ready=t.value>=t.target;
      btn.textContent=t.paid?'Claimed':(ready?'Claim +':'+')+t.prize;
      btn.disabled=t.paid||!ready;
      btn.onclick=()=>{
        if(busy)return;
        load({type:'claim',id:t.id},result=>{
          const note=result.awarded?t.title+' · +'+result.awarded+' coins':'Already claimed';
          listTasks.firstElementChild.textContent=note;panel.scrollTop=0;
        });
      };
      top.append(element('strong',t.title),btn);
      const bar=element('progress');bar.max=t.target;bar.value=t.value;bar.setAttribute('aria-label',t.title);
      row.append(top,element('p',t.goal+' · '+t.value+'/'+t.target),bar);
      if(t.detail)row.append(element('small',t.detail));
      listTasks.append(row);
    }
    listTasks.append(element('p','Race goals require other players. Earlier wins count toward On the podium. Sport totals start with this update.'));
  }
  function shop(data){
    owned=new Set(data.owned);
    const list=get('campus-shop');
    list.replaceChildren(element('p','Win a car, bike or swimming race for 30 coins. Unlock items for this room.'));
    for(const [id,label] of Object.entries(products)){
      const row=element('div'),button=element('button'),dress=id==='jade'||id==='ruby';
      const price=data.catalog[id],has=owned.has(id);
      row.append(element('strong',label),button);
      button.textContent=has?(dress?'Wear':'Owned'):'Buy · '+price;
      button.disabled=has?!dress:data.pending||data.coins<price;
      button.onclick=()=>{
        if(busy)return;
        if(has){wear(id);panel.close();return}
        if(!confirm('Spend '+price+' coins on '+label+'?'))return;
        load({type:'buy',id},updated=>{
          if(updated.owned?.includes(id))status.textContent=dress?'Unlocked. Tap Wear to change.':'Unlocked. Look on the road east of the main gate.';
        });
      };
      list.append(row);
    }
  }
  function scores(data){
    if(data.challenges)renderTasks(data.challenges);
    if(data.owned && data.catalog)shop(data);
    if(data.missions)completed=new Set(data.missions);
    if(Number.isFinite(data.coins)){
      count.textContent=data.pending?'+'+data.coins:String(data.coins);
      get('quiz-balance').textContent=data.coins+(data.pending?' pending coins':' coins');
      const note=get('wallet-note')||element('p');
      note.id='wallet-note';note.hidden=!data.pending;
      note.textContent='Earlier coins and purchases are awaiting verification. New progress is saved separately. Spending is paused.';
      if(!note.isConnected)body.before(note);
      wallet.setAttribute('aria-label',data.coins+' quiz coins. Open missions, shop and leaderboard');
    }
    if(!Array.isArray(data.leaders))return;
    leaders.replaceChildren();
    for(const [i,row] of data.leaders.entries()){
      const item=element('li');
      item.append(element('span',i+1),element('bdi',row.name),element('strong',row.coins));
      leaders.append(item);
    }
    get('quiz-empty').hidden=!!data.leaders.length;
  }
  function progress(){
    const remaining=questions.filter(q=>!q.done).length;
    get('quiz-progress').textContent=questions.length?
      (questions.length-remaining)+' of '+questions.length+' answered  ·  '+questions.filter(q=>q.won).length+' correct  ·  '+remaining+' left':'';
    return remaining;
  }
  function show(q){
    current=q;
    choices.replaceChildren();result.textContent='';result.className='';next.hidden=true;
    progress();
    if(!q){
      question.textContent=questions.length?'Station complete!':'No questions here yet';
      result.textContent=questions.length?'Find another quiz point in Places.':'Check back when questions are available.';
      return;
    }
    question.textContent=q.prompt;
    q.choices.forEach((label,i)=>{
      const option=element('button');
      option.dataset.choice=i;
      option.append(element('span',String.fromCharCode(65+i)),element('bdi',label));
      option.onclick=()=>answer(q,option,i);
      choices.append(option);
    });
  }
  function lock(value){
    busy=value;
    for(const b of choices.children)b.disabled=value || current?.done || b.classList.contains('miss');
    refreshButton.disabled=next.disabled=value;
    panel.setAttribute('aria-busy',String(value));
  }
  async function load(command,apply,silent=false){
    const token=++version;
    if(!silent){lock(true);status.textContent='';retry.hidden=true}
    try{
      const data=await request(command);
      if(token!==version)return;
      if(!data || data.error)throw Error(data?.error || 'The quiz server is unavailable.');
      scores(data);apply?.(data);
    }catch(error){
      if(token!==version || silent)return;
      status.textContent=error.message || 'Could not connect to the quiz. Please try again.';
      retry.hidden=false;
    }finally{if(token===version && !silent)lock(false)}
  }
  function refresh(){
    if(busy)return;
    return load({type:'scores'},null,!panel.open);
  }
  function loadStation(){
    body.hidden=true;retry.hidden=true;
    const command=station?{type:'open',station:station.id}:{type:'scores'};
    const pending=load(command,data=>{
      status.textContent='';body.hidden=false;
      if(station){
        questions=data.questions||[];
        show(questions.find(q=>!q.done));
      }
    });
    status.textContent='Loading…';
    return pending;
  }
  function answer(q,button,choice){
    if(busy || q!==current || q.done)return;
    return load({type:'answer',station:station.id,id:q.id,choice},data=>{
      questions=data.questions||questions;
      const updated=questions.find(v=>v.id===q.id);
      q.done=true;
      choices.children[data.solution]?.classList.add('hit');
      if(!data.correct&&!data.locked)button.classList.add('miss');
      result.className=data.correct?'hit':'miss';
      result.textContent=(data.locked?'Already answered. ':data.correct?'Correct! +10 coins. ':'Incorrect. Answer locked. ')+q.choices[data.solution]+'. '+(data.explanation||'');
      if(progress())next.hidden=false;
      else result.textContent+=' Station complete!';
      result.scrollIntoView({block:'nearest'});
    });
  }
  next.onclick=()=>{
    if(busy)return;
    show(questions.find(q=>!q.done));
    question.focus({preventScroll:true});panel.scrollTop=0;
  };
  function open(spot){
    if(!active() || app.classList.contains('competing') || document.querySelector('dialog[open]'))return;
    station=spot||null;tab(false);
    panel.classList.toggle('scores-only',!station);
    title.textContent=station?.label||'Missions & shop';
    pause();
    panel.showModal();panel.scrollTop=0;
    return loadStation();
  }
  wallet.onclick=()=>open(null);
  launch.onclick=()=>open(nearby);
  refreshButton.onclick=refresh;retry.onclick=loadStation;
  get('quiz-close').onclick=()=>panel.close();
  panel.onclose=()=>{
    version++;const pending=busy;lock(false);
    if(!document.hidden)resume();
    if(pending)refresh();
  };
  scores({coins:0,leaders:[]});
  return {canRide:id=>!['aurora','comet'].includes(id)||owned.has(id),open,refresh,update,mission:checkMission,summary:()=> 'Bonus missions ('+completed.size+'/6) · 10 coins each — '+Object.entries(tasks).map(([id,label])=>(completed.has(id)?'✓ ':'○ ')+label).join(' · ')};
}

