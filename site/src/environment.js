import * as T from 'three';
const defaults={weather:'auto',volume:55,look:100,effects:true};
export const prefs={...defaults};
try{Object.assign(prefs,JSON.parse(localStorage.getItem('campus.world')||'{}'))}catch{}
export function saveSettings(){try{localStorage.setItem('campus.world',JSON.stringify(prefs))}catch{}}
export function conditions(epoch){
 if(prefs.weather!=='auto')return prefs.weather;
 const hour=Math.floor(epoch/3600000);
 const n=Math.abs(Math.sin(hour*19.731));
 return n<.13?'rain':n<.32?'mist':'clear';
}
export function makeRain(scene,low){
 const lines=new Float32Array((low?200:500)*6);
 const geometry=new T.BufferGeometry();
 const pos=new T.BufferAttribute(lines,3).setUsage(T.DynamicDrawUsage);
 geometry.setAttribute('position',pos);
 const rain=new T.LineSegments(geometry,new T.LineBasicMaterial({color:0xbcd4dd,transparent:true,opacity:.38,depthWrite:false}));
 rain.frustumCulled=false;rain.visible=false;scene.add(rain);
 const seeds=Float32Array.from({length:lines.length/2},()=>Math.random());
 let then=0;
 return (time,player,vehicle,mode,show)=>{
   const visible=show&&mode==='rain'&&!indoors(player);
   const switched=rain.visible!==visible;
   rain.visible=visible;
   if(!visible||time-then<45)return switched;
   then=time;
   const range=vehicle?.ship?80:vehicle?16:9;
   const scale=range/9;
   rain.position.set(player.x,player.eye,player.z);
   for(let i=0;i<lines.length;i+=6){
     const j=i/2,y=9-((time*.012+seeds[j]*13)%13);
     lines[i]=(seeds[j+1]*2-1)*range-.14*y;
     lines[i+1]=y*scale;lines[i+2]=(seeds[j+2]*2-1)*range;
     lines[i+3]=lines[i]+.07*scale;lines[i+4]=lines[i+1]-.51*scale;lines[i+5]=lines[i+2];
   }
   pos.needsUpdate=true;return true;
 };
}
function indoors(p){
 if(p.deck)return p.deck.v.cruise?p.deck.z>=-31&&p.deck.z<=23:p.deck.z< -19.5;
 return p.z< -69&&p.x>-28&&p.x<36 || p.x>-29&&p.x< -11&&p.z>127&&p.z<139;
}
let ctx,master,engine,low,road,wind,rainNoise,foam,buffer,last=0,foot=0;
function gain(to){
 const node=ctx.createGain();node.gain.value=0;node.connect(to);return node;
}
function bed(filter,hz){
 const src=ctx.createBufferSource(),f=ctx.createBiquadFilter(),g=gain(master);
 src.buffer=buffer;src.loop=true;f.type=filter;f.frequency.value=hz;
 src.connect(f).connect(g);src.start(0,Math.random());return g;
}
export function unlock(){
 if(!prefs.effects||!window.AudioContext)return;
 if(ctx){if(ctx.state==='suspended')ctx.resume().catch(()=>{});return}
 try{
   ctx=new AudioContext();master=gain(ctx.destination);
   buffer=ctx.createBuffer(1,ctx.sampleRate*2,ctx.sampleRate);
   const samples=buffer.getChannelData(0);
   for(let i=0;i<samples.length;i++)samples[i]=Math.random()*2-1;
   wind=bed('lowpass',360);rainNoise=bed('highpass',1800);road=bed('lowpass',1350);
   engine=gain(master);low=[];
   for(const [multiple,level] of [[1,.48],[2,.26],[3,.11],[4.04,.06],[6,.03]]){
     const osc=ctx.createOscillator(),part=gain(engine);part.gain.value=level;
     osc.connect(part);osc.start();low.push([osc,multiple]);
   }


 }catch{prefs.effects=false}
}
function step(swim,deck){
 const source=ctx.createBufferSource(),f=ctx.createBiquadFilter(),g=gain(master);
 source.buffer=buffer;f.type='bandpass';f.frequency.value=swim?1400:deck?370:220;f.Q.value=swim?.6:1.4;
 source.connect(f).connect(g);
 const t=ctx.currentTime;
 g.gain.setValueAtTime(.001,t);g.gain.exponentialRampToValueAtTime(swim?.2:.35,t+.012);
 g.gain.exponentialRampToValueAtTime(.001,t+(swim?.4:.16));source.start(t,Math.random());source.stop(t+.45);
}
export function crashSound(strength){
 if(!prefs.effects||!ctx||!master||!buffer||ctx.state!=='running')return;
 const t=ctx.currentTime;
 for(const [hz,level,duration] of [[145,.92,.34],[1360,.26,.17]]){
  const src=ctx.createBufferSource(),filter=ctx.createBiquadFilter(),g=gain(master);
  src.buffer=buffer;filter.type='bandpass';filter.frequency.value=hz;
  src.connect(filter).connect(g);
  g.gain.setValueAtTime(.001,t);
  g.gain.exponentialRampToValueAtTime(level*strength,t+.006);
  g.gain.exponentialRampToValueAtTime(.001,t+duration);
  src.start(t,.3);src.stop(t+duration+.02);
 }
}
export function hush(){if(master)master.gain.setTargetAtTime(0,ctx.currentTime,.035)}
document.addEventListener('visibilitychange',()=>{if(document.hidden)hush()});
export function listen(ms,player,ride,weather,playing,fleet){
 if(!ctx||!master||!engine)return;
 if(!playing||!prefs.effects||document.hidden){hush();return}
 if(ms-last<72)return;last=ms;
 const t=ctx.currentTime,set=(node,n)=>node.gain.setTargetAtTime(n,t,.1);
 let v=ride||player.deck?.v,attenuation=1;
 if(!v){
   let best=0;
   for(const other of fleet){
     if(!other.occupied||Math.abs(other.speed)<.1)continue;
     const distance=Math.hypot(player.x-other.x,player.z-other.z);
     const factor=.7*Math.max(0,1-distance/(other.ship?105:38));
     if(factor>best){v=other;best=factor;attenuation=factor}
   }
 }
 const speed=Math.abs(v?.speed||0),power=speed/(v?.boostSpeed||1);
 const inside=indoors(player);
 set(master,prefs.volume/100);
 set(wind,(inside?.012:.045)+power*.12);
 set(rainNoise,weather==='rain'?(inside?.019:.085):0);
 set(road,v?attenuation*power*(v.boat?.29:.13):0);
 set(engine,v?attenuation*(.035+.115*power)*(inside?.55:1):0);
 const hz=v?.ship?32+power*29:v?.type==='Bike'?63+power*128:40+power*78;
 for(const [osc,multiple] of low)osc.frequency.setTargetAtTime(hz*multiple,t,.11);
 if(!ride&&player.speed>.3&&!player.air&&ms>foot){
   step(player.swimming,player.deck);foot=ms+(player.swimming?660:player.speed>5?275:430);
 }
}
