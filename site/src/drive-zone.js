import {ships,coastLamps,beachGroves,beachSignPosts,sandLimit} from './coast-plan.js';
import {parking,serviceBays} from './roads.js';
// The client and multiplayer server use the same ground plan. Coordinates
// are metres in the game, with the main entrance at (0,0) facing -Z.
import {onRoad} from './roads.js';

// [left, right, far Z, near Z]. Use full rectangles, so a long vehicle
// cannot straddle a thin fence with all four corners in clear ground.
const obstacles=[
  // The generator lorries remain stationary. Buses and trucks now have
  // moving footprints shared with the server through drive-rules.js.
  [-24.40,-18.22,-34.11,-30.98],[27.42,34.56,-35.02,-32.10],
  // Blue gate leaves, boundary wall, welcome board and entrance benches.
  [-46,-2.94,-.2,.47],[2.94,51,-.2,.47],
  [-3.9,-2.94,-3.35,0],[2.94,3.9,-3.35,0],[-7.78,-4.06,-.39,-.27],
  [2.09,2.67,-7.18,-5.22],[-2.67,-2.09,-10.88,-8.92],
  // Teaching wings including the stepped aprons.
  [-32,-5,-15,-3.2],[-39.7,-28,-42,-15],
  // Keep the paved lane west of the tea tables and the lane east of the
  // drape open. These coordinates include the tea court's (-6.9,9.1) shift.
  [14.17,26.65,-7.04,-1.82],[8.24,40.05,-19.83,-15.52],
  [11.29,13.65,-14.45,-13.62],[32.95,33.11,-14.33,-2.11],
  [29.95,30.73,-13.16,-9.61],
  [16.03,16.86,-13.86,-12.02],[23.5,24.35,-13.15,-12.41],
  [4,4.1,-12.32,-12.20],
  [4.12,7.12,-20.02,-17.46],
  // The anniversary arch has separate footings. Keep the gaps in the
  // fence on either side, including the side entrance by the tea court.
  [-4.38,-3.02,-25.62,-24.38],[3.02,4.38,-25.62,-24.38],
  [4.3,7.55,-25.06,-24.94],[12.1,51,-25.06,-24.94],
  [-7.62,-4.42,-24.41,-24.25],
  // Event tents, parked hatchback and motorcycles.
  [-8.35,-4.95,-38.7,-35.3],
  [-20.97,-17.57,-64.7,-61.3],
  // School canopy, outdoor stage, audience, mixing desk and PA towers.
  [-28.12,-23.12,-54.5,-39.45],[-26.8,-24.65,-39.5,-38],
  [-22,-13.78,-59.28,-42],[-10.75,2.13,-58.28,-43.72],
  [4.38,5.48,-60.66,-58.16],[-12.4,-11.4,-41.42,-40.18],
  [-12.4,-11.4,-61.82,-60.58],
  // College sign, light display, steps, rear classrooms and conference room.
  [-11.94,-6.26,-67.99,-67.81],[-1.5,9.05,-68.65,-67.33],
  [-27.6,35.17,-84.56,-69.6],[-1.5,9.05,-69.6,-68.65],
  [-19,11,-96.56,-84.56],[23.15,27.65,-90.65,-84.56],
  // Landscaping. The alleys around the west wing and college stay open.
  [-29.7,-28.3,-68.39,-54.61],
  // Walking visitors use dynamic collision checks in rides and server updates.
];
function post(x,z,r){obstacles.push([x-r,x+r,z-r,z+r])}
for(const shift of [-9,0,9]){
  obstacles.push([-20.8+shift,-16.2+shift,-15.9,-15],[-28,-27.1,-30.8+shift,-26.2+shift]);
}
for(let j=0;j<=10;j++)post(8.35+3.153*j,-14.51,.16);
for(let j=0;j<=3;j++)post(9.66+7.62*j,-2.14,.18);
for(const z of [-13.88,-7.17,-1.53])post(32.42,z,.36);
for(const x of [15.3,19,22.7,26.4])for(const z of [-12.74,-9.28])
  obstacles.push([x-.87,x+.87,z-1.11,z+1.11]);
// Landscape / verge at x=23..27 is low ground cover without trunks. Use
// the individual trunks in Landscape / green boundary instead of long
// invisible walls through the service lanes.
for(let j=0;j<5;j++)post(35,-43-j*4.4,.26);
for(let j=0;j<14;j++)post(41,-27-j*4.1,.3);
const eastTrees=[41.12,41.75,41.55,41.86,42.4,41.65,40.7,42.04,42.29,40.79];
eastTrees.forEach((x,i)=>post(x,-27-i*5.4,.38));
for(let j=0;j<12;j++)post(19+j*2.24,j<8?-21.51:-1.67,.21);
for(let j=0;j<8;j++)post(-42+j*4,-1.92,.25);
post(-11.7,-2,.28);
for(const [x,z] of [[-23.9,-24],[-21.4,-29],[-12.5,-17.55],[-5.22,-20],
    [-24.24,-35.8],[15.1,-68]]){
  obstacles.push([x-1.5,x+1.5,z-1.28,z+1.28]);
}
for(const [x,z] of [[-5,-18],[7.54,-31],[19.6,-36],[12.5,-61],[24,-64],
    [-25.74,-18],[37.5,-4],[29,-21],[-3.92,-14.44],[38,-33.6],[38,-44.8],
    [38,-56],[38,-67.2],[38,-78.4]]){
  obstacles.push([x-.28,x+.28,z-.28,z+.28]);
}
for(let j=0;j<14;j++){
  const z=-1-j*6.15;
  for(const x of [-45.4,48.9]){
    obstacles.push([x-.42,x+.42,z-.42,z+.42]);
    if(j%3===0)obstacles.push([x+.83,x+1.39,z-.28,z+.28]);
  }
}
// The tree line bends around the relocated rear classroom wing.
for(let i=0;i<17;i++){
  const x=-45+5.81*i,shift=22*Math.min(1,(46-Math.abs(x))/23);
  obstacles.push([x-.42,x+.42,-87.61-shift,-86.77-shift]);
  if(i%2===0)obstacles.push([x-.28,x+.28,-89.08-shift,-88.52-shift]);
}

// Solid features on the coast. Leave the grass and market approaches open.
const coastalBlocks=[[-28.6,-11.4,127.4,138.6],
 ...[-24.1,-15.9].map(x=>[x-2,x+2,137.78,139.32]),
 ...[...coastLamps,[-45,77.1],[33,77.1],[75,77.1]].map(([x,z])=>[x-.1,x+.1,z-.1,z+.1])];
const beachBlocks=[...ships.map(v=>[v.dock-2.1,v.dock+2.1,176.95,237]),[-1.86,1.86,176.95,195],...beachSignPosts.map(x=>[x-.08,x+.08,174.92,175.08])];
for(const {i,x,z,px,pz} of beachGroves){
  beachBlocks.push([x-.18,x+.18,z-.18,z+.18]);
  if(i%2===0)beachBlocks.push([px-1.7,px+1.7,pz-1.7,pz+1.7]);
}
export function canDrive(x,z,w=0,d=0){
  if(!Number.isFinite(x)||!Number.isFinite(z)||!Number.isFinite(w)||!Number.isFinite(d)||w<0||d<0)return false;
  const a=w/2+.05,b=d/2+.05;
  const left=x-a,right=x+a,far=z-b,near=z+b;
  // Use one continuous footprint across the lot, both road edges and the coast.
  if(far>=2.6 && near>=9.25){
    if(near>sandLimit || left < -154 || right>154)return false;
    if(far<49){
      if(serviceBays.some(([,u,v,width,depth])=>Math.abs(x-u)<a+width/2&&Math.abs(z-v)<b+depth/2))return false;
      if(Math.abs(Math.abs(x+33)-2.35)<a+.07&&Math.abs(z-46.7)<b+.07)return false;
      for(const px of [left,x,right])for(const pz of [far,z,Math.min(near,48.99)]){
        if(pz>=49 || (px>=parking.left&&px<=parking.right) || onRoad(px,pz))continue;
        return false;
      }
    }
    if(near>164)for(const [l,r,f,n] of beachBlocks)
      if(left<r&&right>l&&near>f&&far<n)return false;
    if(near>=75)for(const [l,r,f,n] of coastalBlocks)
      if(left<r&&right>l&&near>f&&far<n)return false;
    return true;
  }
  // Allow long vehicles to span the road and gate apron together.
  if(left>=-7 && right<=7 && near<=9.4 && far>=.48)return true;
  if(far>=2.6 || left < -45.6 || right > 50.6 || far>0 && (left < -2.94 || right > 2.94)){
    // On a bend the middle of the inside edge can leave the road even
    // while all four corners are on asphalt. Check the closest point to
    // the loop's centre (1,30) as well as all four outer extremes.
    return onRoad(left,far) && onRoad(right,far) && onRoad(left,near) && onRoad(right,near)
      && onRoad(Math.max(left,Math.min(1,right)),Math.max(far,Math.min(30,near)));
  }
  // The apron joins the gate to the road. Beyond the near kerb are the
  // pond, prayer grounds and gardens, all reserved for people on foot.
  if(far < -100.6 || near>9.4 || (near>0 && (left < -2.94 || right > 2.94)))return false;
  for(const [x0,x1,z0,z1] of obstacles){
    if(right>x0 && left<x1 && near>z0 && far<z1)return false;
  }
  return true;
}
