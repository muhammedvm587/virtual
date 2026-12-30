import {createHash, randomUUID} from 'node:crypto';
import {mkdirSync, readFileSync, renameSync, unlinkSync, writeFileSync} from 'node:fs';
import {resolve} from 'node:path';
import {nearSpot} from '../site/src/quiz-spots.js';

// The question bank stays outside the served site. IDs survive edits to the
// text, choice order or station, so moving a question cannot pay twice.
const bankFile = new URL('./questions.json', import.meta.url);
const reward = 10;
const isChoice = n => Number.isInteger(n) && n >= 0 && n < 4;
const text = s => typeof s === 'string' && s.trim().length > 0;
function loadBank() {
  const rows = JSON.parse(readFileSync(bankFile, 'utf8').replace(/^\uFEFF/, ''));
  const bank = new Map();
  for (const q of rows) {
    if (!text(q.id) || bank.has(q.id) || ![43, 44, 45].includes(q.station) ||
        !text(q.prompt) || !Array.isArray(q.choices) || q.choices.length !== 4 ||
        !q.choices.every(text) || new Set(q.choices).size !== 4 || !isChoice(q.answer)) {
      throw Error('Invalid quiz question');
    }
    bank.set(q.id, q);
  }
  return bank;
}

function loadScores(file) {
  let records;
  try {
    records = JSON.parse(readFileSync(file, 'utf8'));
  } catch (err) {
    if (err.code === 'ENOENT') return new Map();
    throw err;
  }
  const scores = new Map();
  if (!Array.isArray(records)) throw Error('Invalid score file');
  for (const {player, name, awarded, missed=[]} of records) {
    if (!/^[a-f0-9]{64}$/.test(player) || scores.has(player) || !text(name) ||
        !Array.isArray(awarded) || !awarded.every(text)) throw Error('Invalid score record');
    scores.set(player, {name, awarded: new Set(awarded),missed:new Set(missed)});
  }
  return scores;
}

function saveScores(folder, file, scores) {
  mkdirSync(folder, {recursive: true, mode: 0o700});
  const records = Array.from(scores, ([player, {name, awarded,missed}]) =>
    ({player, name, awarded: [...awarded],missed:[...missed]}));
  const temp = resolve(folder, randomUUID() + '.tmp');
  try {
    writeFileSync(temp, JSON.stringify(records), {mode: 0o600, flag: 'wx', flush: true});
    renameSync(temp, file);
  } catch (err) {
    try { unlinkSync(temp); } catch { /* No file was created. */ }
    throw err;
  }
}

// Called synchronously from the single shared campus room. Only the server
// grades answers and derives balances from the set of awarded question IDs.
export function createQuiz(site,room='',records=null) {
  const memory = process.env.CAMPUS_TEST_QUIZ === '1';
  const folder = resolve(site, '..', '.quiz-data',room);
  const file = resolve(folder, 'scores.json');
  let bank, scores;
  try {
    bank = loadBank();
    scores = records ? new Map(records.map(([k,name,ids,missed=[]])=>[k,{name,awarded:new Set(ids),missed:new Set(missed)}])) : memory ? new Map() : loadScores(file);
  } catch {
    // Never replace an unreadable score file with an empty one.
    return () => ({coins: 0, leaders: [], error: 'Quiz unavailable. Check the questions and scores on the host PC.'});
  }
  return function quiz({key, action, state, victory}) {
    if (typeof key !== 'string' || !/^[a-f0-9]{32}$/.test(key)) {
      return {coins: 0, leaders: [], error: 'Rejoin the campus to use the quiz.'};
    }
    const player = createHash('sha256').update(key).digest('hex');
    const catalog={ruby:30,jade:40,comet:60,aurora:90};
    const owned=r=>Object.keys(catalog).filter(k=>r?.awarded.has('buy:'+k));
    const challenges=[
      ['explorer','Campus circuit','Complete all six starter missions',6,100],
      ['scholar','Scholar','Get 20 quiz answers right',20,150],
      ['finals','Final exams','Get at least 8 right at each quiz station',3,250],
      ['podium','On the podium','Win five multiplayer races',5,200],
      ['triple','Triple crown','Win a car, bike and swimming race',3,350],
      ['elite','Elite league','Win five races in each of the three sports',15,750],
      ['legend','Campus legend','Complete the six goals above',6,1200]
    ];
    function progress(record){
      const ids=record?.awarded||new Set();
      const wins=[...ids].filter(k=>k.startsWith('win:'));
      const sports=['car','bike','swim'].map(kind=>wins.filter(k=>k.startsWith('win:'+kind+':')).length);
      const solved=[...bank.values()].filter(q=>ids.has(q.id));
      const stations=[43,44,45].map(n=>solved.filter(q=>q.station===n).length);
      const counts=[['ride','swim','tea','gallery','passage','veranda'].filter(k=>ids.has('mission-'+k)).length,
        solved.length,stations.filter(n=>n>=8).length,wins.length,sports.filter(n=>n>0).length,
        sports.reduce((total,n)=>total+Math.min(5,n),0)];
      counts.push(counts.filter((n,i)=>n>=challenges[i][3]).length);
      return challenges.map(([id,title,goal,target,prize],i)=>({
        id,title,goal,target,prize,value:Math.min(target,counts[i]),paid:ids.has('bonus:'+id),
        detail:i===2?'Veranda / Passage / Gallery - '+stations.join(' / '):
          i===4||i===5?'Car / Bike / Swim - '+sports.join(' / '):''
      }));
    }
    const prizes=new Map(challenges.map(([id,,, ,amount])=>['bonus:'+id,amount]));
    const earned=r=>Array.from(r?.awarded||[]).reduce((n,k)=>n+(prizes.get(k)??(k.startsWith('win:')?30:k.startsWith('buy:')?0:reward)),0);
    const balance=r=>earned(r)-owned(r).reduce((n,k)=>n+catalog[k],0);
    function reply(fields = {}) {
      const leaders = Array.from(scores.values(), record =>
        ({name: record.name, coins: earned(record)}));
      leaders.sort((a,b) => b.coins - a.coins || a.name.localeCompare(b.name));
      return {challenges:progress(scores.get(player)),catalog,owned:owned(scores.get(player)),coins: balance(scores.get(player)), missions:[...(scores.get(player)?.awarded||[])].filter(id=>id.startsWith('mission-')).map(id=>id.slice(8)), leaders, ...fields};
    }
    const claiming=action?.type==='claim';
    if(victory || claiming || action?.type==='buy'){
      const prior=scores.get(player);
      const item=action?.id;
      const task=claiming && progress(prior).find(t=>t.id===item);
      if(claiming && (!task||task.value<task.target))return reply({error:'Complete the mission first.'});
      if(!victory && !claiming && !Object.hasOwn(catalog,item))return reply({error:'Unknown item.'});
      const entry=victory?'win:'+victory:claiming?'bonus:'+item:'buy:'+item;
      if(prior?.awarded.has(entry))return reply({awarded:0});
      if(!victory && !claiming && balance(prior)<catalog[item])return reply({error:'Collect more coins to unlock this item.'});
      const next=new Map(scores);
      next.set(player,{name:state.name,awarded:new Set(prior?.awarded).add(entry),missed:new Set(prior?.missed)});
      try{
        if(records)records.splice(0,records.length,...Array.from(next,([k,r])=>[k,r.name,[...r.awarded],[...r.missed]]));
        else if(!memory)saveScores(folder,file,next);
      }catch{return reply({error:'Wallet could not be saved.'})}
      scores=next;
      return reply({awarded:victory?30:claiming?task.prize:0,recorded:true});
    }
    if(action?.type==='mission'){
      const valid={
        ride:state?.pose==='ride' && state.vehicle && Math.abs(state.speed)>1,
        swim:state?.pose==='swim',
        tea:state?.pose==='sit' && state.chaya && state.sipping && state.x>14 && state.x<28 && state.z>-14 && state.z< -8,
        gallery:nearSpot({x:state.x,z:state.z,floor:state.y})?.id===45,
        veranda:nearSpot({x:state.x,z:state.z,floor:state.y})?.id===43,
        passage:nearSpot({x:state.x,z:state.z,floor:state.y})?.id===44
      };
      const id='mission-'+action.id;
      if(!Object.hasOwn(valid,action.id)||!valid[action.id])return reply({error:'Mission condition not met.'});
      const prior=scores.get(player);
      if(prior?.awarded.has(id))return reply({awarded:0});
      const next=new Map(scores);
      next.set(player,{name:state.name,awarded:new Set(prior?.awarded).add(id),missed:new Set(prior?.missed)});
      try{
        if(records)records.splice(0,records.length,...Array.from(next,([k,r])=>[k,r.name,[...r.awarded],[...r.missed]]));
        else if(!memory)saveScores(folder,file,next);
      }catch{return reply({error:'Mission could not be saved.'})}
      scores=next;
      return reply({awarded:reward,recorded:true});
    }
    if (action?.type === 'scores') return reply();
    if (action?.type !== 'open' && action?.type !== 'answer') {
      return reply({error: 'Unknown quiz action.'});
    }
    const {station, id, choice} = action;
    if (![43, 44, 45].includes(station) || !state || !text(state.name) ||
        state.vehicle || state.pose === 'ride' ||
        ![state.x, state.y, state.z].every(Number.isFinite) ||
        nearSpot({x: state.x, z: state.z, floor: state.y})?.id !== station) {
      return reply({error: 'Walk up to this quiz point to play.'});
    }
    function questions() {
      const won = scores.get(player)?.awarded;
      return [...bank.values()].filter(q => q.station === station)
        .map(q => ({id: q.id, prompt: q.prompt, choices: [...q.choices], done: !!(won?.has(q.id)||scores.get(player)?.missed.has(q.id)),won:!!won?.has(q.id)}));
    }
    if (action.type === 'open') return reply({questions: questions()});
    const q = bank.get(id);
    if (!q || q.station !== station || !isChoice(choice)) {
      return reply({questions: questions(), error: 'Choose a question and one of its four answers.'});
    }
    const correct = choice === q.answer;
    const previous = scores.get(player);
    let awarded = 0;
    if(previous?.awarded.has(id)||previous?.missed.has(id))return reply({questions:questions(),locked:true,solution:q.answer,awarded:0});
    {
      const next = new Map(scores);
      const record={name:state.name,awarded:new Set(previous?.awarded),missed:new Set(previous?.missed)};
      (correct?record.awarded:record.missed).add(id);
      next.set(player,record);
      try {
        if(records)records.splice(0,records.length,...Array.from(next,([k,r])=>[k,r.name,[...r.awarded],[...r.missed]]));
        else if (!memory) saveScores(folder, file, next);
      } catch {
        return reply({questions: questions(), error: 'Coins could not be saved. Please try again.'});
      }
      scores = next;
      awarded = correct?reward:0;
    }
    return reply({questions: questions(), correct, awarded, recorded:true,solution:q.answer,explanation:q.explanation});
  };
}
