// Shared routes use the room clock. Each pair sets off together and
// follows parallel lanes, with a conversation break at home.
export const groups=[
  [['student',-2.32,.018,-5.4,.44],['visitor',-2.08,.018,-4.3,3.45]],
  [['usthad',2.42,.014,-19.1,-.51],['student',2.08,.014,-18.08,2.76]],
  [['student',-5.42,.01,-29.35,-.63],['student',-6.38,.01,-28.22,2.5]],
  [['visitor',16.47,0,-43.76,-1.73],['student',15.62,0,-44.41,-1.22]],
  [['usthad',-13.7,.014,-64.11,.32],['shaikh',-13.06,.014,-62.94,-2.64],['student',-12.41,.014,-63.95,-1.36]],
  [['student',9.42,.014,-66.36,1.08],['student',10.17,.014,-65.34,-2.1]],
  [['shaikh',16.74,0,-55.89,1.44],['visitor',16.38,0,-56.72,-.3]]
];
const paths=[[-1.86,0],[0,-3.65],[3.8,0],[0,5.8],[4.3,0],[5.3,0],[0,5.9]];
const ease=u=>u*u*(3-2*u);
const turn=(a,b,t)=>a+Math.atan2(Math.sin(b-a),Math.cos(b-a))*ease(t);
export function visitors(ms){
  const list=[];
  groups.forEach((entries,i)=>{
    const [dx,dz]=paths[i],distance=Math.hypot(dx,dz),pace=1.12+.08*(i%4);
    const duration=distance/pace,heading=Math.atan2(dx,dz);
    const t=(ms/1000+3.72*i)%(duration*2+7.5);
    const end=t-duration-1.9;
    for(const [,x,y,z,home] of entries){
      let u=0,yaw=home,speed=0;
      if(t<.7)yaw=turn(home,heading,t/.7);
      else if(t<duration+.7){u=(t-.7)/duration;yaw=heading;speed=pace}
      else if(end<0){u=1;yaw=heading+Math.PI*ease((end+1.2)/1.2)}
      else if(end<duration){u=1-end/duration;yaw=heading+Math.PI;speed=pace}
      else if(end<duration+.8)yaw=turn(heading+Math.PI,home,(end-duration)/.8);
      list.push({x:x+u*dx,y,z:z+u*dz,yaw,speed});
    }
  });
  return list;
}

