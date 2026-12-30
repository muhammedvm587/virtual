// A repeatable lighting schedule for Thaliparamba. India uses UTC+05:30
// year-round. The visitor's device time zone never changes the campus hour.
const minuteMs=60_000,dayMs=1440*minuteMs,indiaOffset=330*minuteMs;
const sunrise=390,sunset=1110,twilight=45;
function smooth(start,end,minutes){
  const t=Math.max(0,Math.min(1,(minutes-start)/(end-start)));
  return t*t*(3-2*t);
}

export function campusClimate(epochMs=Date.now(),mode='auto'){
  const local=((epochMs+indiaOffset)%dayMs+dayMs)%dayMs/minuteMs;
  const hour=Math.floor(local/60),minute=Math.floor(local%60);
  const clock=(hour%12||12)+':'+String(minute).padStart(2,'0')+(hour<12?' AM':' PM');
  if(mode!=='day' && mode!=='night')mode='auto';
  // Manual lighting freezes the scene at 12:30 PM or 10:30 PM. The clock
  // continues to show the current time in India in either mode.
  const t=mode==='day'?750:mode==='night'?1350:local;
  const phase=t<sunrise-twilight?'Night':t<sunrise+twilight?'Dawn':
    t<sunset-twilight?'Day':t<sunset+twilight?'Sunset':'Night';
  const darkness=1-smooth(sunrise-twilight,sunrise+twilight,t)
    +smooth(sunset-twilight,sunset+twilight,t);
  const warmth=4*darkness*(1-darkness);
  const mist=.55*smooth(270,sunrise,t)*(1-smooth(sunrise,570,t));
  const lamps=t<sunrise || t>=sunset;

  // East is +X. Tilt the arc south (+Z) to avoid an overhead light at
  // noon. At night the same directional light follows a moonlit arc.
  const angle=(t-sunrise)*Math.PI/(sunset-sunrise);
  const height=Math.abs(Math.sin(angle)),tilt=12*Math.PI/180;
  const sun=[Math.cos(angle),height*Math.cos(tilt),height*Math.sin(tilt)];
  return {mode,clock,phase,darkness,warmth,lamps,sun,mist};
}
