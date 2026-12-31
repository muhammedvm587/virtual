import {pondBounds,pondGarden,pondEntry,stairEnd,stepSurface} from './pond-layout.js';
import {inBuilding,onPier,seaWater,coastWalk,coastRoad} from './coast-plan.js';
import {footLink,onRoad,roadHeight,parking,inParking,gardenAt,serviceBays} from './roads.js';

// The GLB is batched by material. Keep the architecture in Blender metres,
// where north is positive Y, and convert to Three's -Z at the API boundary.
// Gallery floors and door centres are from CampusTour/front.py.
const levels = [.90, 4.05, 7.155];
const doors = [[-26, 11.495, 20.54], [-14.425], [11.495]];
const radius = .27;
const stepHeight = .235;

// Remove the five door leaves and their handles, leaving the frames intact.
// Cut a short exit between each upper landing and the adjacent gallery.
// Changes are local to the loaded scene. The original GLB stays untouched.
function openAcademy(campus) {
  campus?.traverse(mesh => {
    if (!mesh.isMesh || mesh.userData.passagesOpen) return;
    const material = mesh.material.name;
    const part = material === 'Warm glass' ? 'glass' : Number(/^Front\s*\/\s*(\d+)$/.exec(material)?.[1]);
    if (![3, 4, 7, 9, 12, 15, 'glass'].includes(part)) return;
    const g = mesh.geometry;
    const pos = g.getAttribute('position');
    if (!pos || !g.index) return;
    mesh.userData.passagesOpen = true;
    if (part === 7 || part === 12) {
      const kept = [];
      const ids = g.index.array;
      for (let i = 0; i < ids.length; i += 3) {
        const j = ids[i], x = pos.getX(j), y = pos.getY(j), n = -pos.getZ(j);
        const isDoor = n > 75.11 && n < 75.23 && levels.some((h, level) =>
          y >= h - .01 && y <= h + 2.35 && doors[level].some(cx => Math.abs(x - cx) < .68));
        if (!isDoor) kept.push(j, ids[i + 1], ids[i + 2]);
      }
      if (kept.length < ids.length) g.setIndex(kept);
      return;
    }
    for (let i = 0; i < pos.count; ++i) {
      const x = pos.getX(i), y = pos.getY(i), n = -pos.getZ(i);
      if (y < 4 || y > 10.2 || n < 74.8 || n > 75.30) continue;
      if (part === 3) {
        if (Math.abs(x + 19.96) < .06 && Math.abs(n - 75.285) < .01) pos.setZ(i, -79.65);
      } else if (part === 4) {
        if (Math.abs(x + 19.915) < .01) pos.setX(i, -18.68);
        if (Math.abs(x - 31.43) < .01) pos.setX(i, 32.63);
      } else {
        if (Math.abs(x + 18.745) < .93) pos.setX(i, x + 1.04);
        if (Math.abs(x - 33.41) < .93) pos.setX(i, x + .25);
      }
    }
    pos.needsUpdate = true;
    g.computeBoundingBox();
    g.computeBoundingSphere();
  });
}

// Broad phase: each player query only tests geometry in a 4 x 4 metre cell.
function key(x, n) {
  return Math.floor(x / 4) + 128 * Math.floor(n / 4);
}
function add(grid, a, b, c, d, low, high) {
  const bounds = {a, b, c, d, low, high};
  for (let i = Math.floor(a / 4); i <= Math.floor(b / 4); i++) {
    for (let j = Math.floor(c / 4); j <= Math.floor(d / 4); j++) {
      const k = i + j * 128;
      if (!grid.has(k)) grid.set(k, []);
      grid.get(k).push(bounds);
    }
  }
}
const empty = [];

export class CampusCollision {
  constructor(campus, extraBoxes = []) {
    openAcademy(campus);
    this.solids = new Map();
    this.surfaces = new Map();
    const slab = (a, b, c, d, height) => add(this.surfaces, a, b, c, d, 0, height);
    const wall = (a, b, c, d, low = -1, high = 15) =>
      add(this.solids, a-radius, b+radius, c-radius, d+radius, low, high);
    const box = (x, n, w, depth, low, high) => wall(x-w/2, x+w/2, n-depth/2, n+depth/2, low, high);
    const posts = (x, ns, width) => ns.forEach(n => box(x, n, width, width));
    this.dynamic = extraBoxes.filter(b => b.dynamic);
    for (const {x, z, w, d, minY, maxY, dynamic} of extraBoxes) {
      if (!dynamic) box(x, -z, w, d, minY, maxY);
    }

    // Main road, entrance compound, jubilee gate and east service court.
    slab(parking.left,parking.right,-parking.back,-parking.front,roadHeight);
    slab(-46, 51, -9.5, -2.5, .03);
    slab(-2.95, 2.95, -2.5, 25, .016);
    wall(-46, -3.02, -.18, .18);
    wall(3.02, 51, -.18, .18);
    for (const side of [-1, 1]) {
      box(side*3.02, 1.67, .15, 3.35);
      box(side*3.70, 25, 1.26, 1.17);
    }
    wall(-7.89, -5, 3.2, 15.2);

    // Retaining walls continue beneath the surface. Only the gated stair
    // connects the two levels. Its rails end just as the swimmer floats.
    const {west,east,front,back}=pondBounds;
    const left=pondEntry.x-pondEntry.halfWidth,right=pondEntry.x+pondEntry.halfWidth;
    slab(pondGarden.west,pondGarden.east,-pondGarden.back,-pondGarden.front,pondGarden.height);
    wall(west-.38,left,-front,.38-front,-4);
    wall(right,east+.38,-front,.38-front,-4);
    wall(west-.38,east+.38,-back-.38,-back,-4);
    wall(west-.38,west,-back,-front,-4);
    wall(east,east+.38,-back,-front,-4);
    for(const x of [left+.055,right-.055])wall(x-.055,x+.055,-stairEnd+.47,-front,-4);

    // Masjid faces the public road. Its original +X axis is now Three +Z.
    // Rails, landscaping and tea court furniture are passed in via extras.
    const mx=53.4;
    this.masjidX=mx;
    slab(mx-10,mx+10,-20,-9.5,.05);
    slab(mx-8,mx+8,-33.6,-20,.40);
    for (let i=0; i<3; i++) slab(mx-1.6,mx+1.6,-20,-18.44-.31*i,.12*(i+1));
    wall(mx-10,mx-2.8,-9.8,-9.6);
    wall(mx+2.8,mx+10,-9.8,-9.6);
    for(const s of [-1,1]) {
      box(mx+s*10,-14.75,.2,10.5);
      box(mx+s*7.91,-26.8,.18,13.6);
      for(const offset of [1.94,4.95,7.9]) box(mx+s*offset,-18.51,.18,.18);
    }
    wall(mx-8,mx+8,-33.6,-33.4);
    wall(mx-8,mx-1.16,-20.20,-20);
    wall(mx+1.16,mx+8,-20.20,-20);
    slab(2.9,34.8,1.6,15.7,.055);

    // South and southwest teaching wings.
    slab(-32, -5, 3.3, 15, .43);
    slab(-39.7, -28, 15, 42, .43);
    for (let i = 0; i < 3; i++) {
      for (const offset of [-9, 0, 9]) {
        slab(-20.8+offset, -16.2+offset, 15, 15.90-i*.3, (i+1)*.143);
        slab(-28, -27.1-i*.3, 26.2+offset, 30.8+offset, (i+1)*.143);
      }
    }
    wall(-32, -5, 3.3, 3.5);
    wall(-32, -31.8, 3.3, 15);
    wall(-32, -16.62, 12.2, 12.42);
    wall(-15.18, -5, 12.2, 12.42);
    wall(-39.7, -39.5, 15, 42);
    wall(-39.7, -28, 15, 15.2);
    wall(-39.7, -30.7, 41.93, 42.07);
    for (const x of [-23,-14,-5]) box(x,7.84,.14,8.94);
    for (const n of [24,33]) box(-35.16,n,8.94,.14);
    wall(-30.8, -30.58, 15, 25.18);
    wall(-30.8, -30.58, 26.62, 42);
    for (let j=0; j<10; j++) {
      box(-32+3*j, 14.76, .3, .3);
      box(-28.24, 15+3*j, .3, .3);
    }

    // Main academy rear extension. The corridor is reached through the
    // college hall. The two stair flights meet at the east half landing.
    for (let i=0; i<3; i++) slab(-19,11,84.56+i*.3,96.56,(i+1)*.18);
    slab(-19,7,85.36,96.56,4.19);
    slab(7,11,85.36,89.56,4.19);
    for (let i = 0; i < 10; i++) {
      slab(7.1,8.96,89.56+i*.31,92.66,.54+(i+1)*.1825);
      slab(9.04,10.9,89.56,92.66-i*.31,2.365+(i+1)*.1825);
    }
    slab(7.1,10.9,92.66,96.36,2.365);
    wall(8.96,9.04,89.56,92.66);
    wall(7,9.04,89.50,89.60,3.9);
    wall(-19,11,85.0,85.36,4.1);
    wall(-19,11,96.38,96.56);
    for(const x of [-18.91,7,10.91]) box(x,92.26,.18,8.6);
    wall(-4.1,-3.9,89.64,96.56);
    wall(-4.1,-3.9,87.96,89.64,2.91);
    for(const x of [-18.78,-14,-9,-2.02,0,5.88,7,10.78]) box(x,85.70,.45,.49);
    for(const x of [-18.84,10.84]) box(x,86.64,.25,2.68,4);
    for(const [a,b] of [[-19,-12.55],[-10.45,.765],[2.485,7.27],[10.73,11]]) wall(a,b,87.87,88.09,-1,4);
    for(const [a,b] of [[-19,-16],[-14.5,-8.5],[-7,.765],[2.485,7.27],[10.73,11]]) wall(a,b,87.87,88.09,4);
    wall(-11.58,-11.42,88.01,96.56,4);
    slab(-16.66,-6.34,94.16,96.36,1.078);
    for(let i=0; i<3; i++) slab(-12.47,-10.53,93.18+i*.32,94.16,.54+(i+1)*.179);
    for (const side of [-1,1]) {
      for(const n of [90.19,91.53,92.86]) box(-11.5+side*3.83,n,4.89,.62,.54,1.5);
    }
    for(const x of [-1.39,3.8]) for(const n of [90.18,93.07]) box(x,n,3.16,.83,.54,1.55);
    box(6.47,91.99,.734,4.1,.54,1.55);
    box(-5.92,93.87,.91,.78,.54,1.8);
    for(const x of [-15.25,-7.75,1.625]) {
      box(x,94.97,1.69,.755,4.19,5.1);
      box(x-3,95.86,1.02,.596,4.19,6.23);
      for(let row=0; row<4; row++) {
        for(const s of [-1,1]) box(x+s*1.74,89.97+1.21*row,2.12,.558,4.19,5.1);
      }
    }

    // Outdoor stage, screen, canopy and access steps.
    slab(-21.96, -17, 43.38, 58.62, 1.12);
    slab(-27.9, -23.13, 39.5, 54.5, .76);
    for (let i=0; i<7; i++) slab(-19.52, -18.36, 42.01+i*.225, 43.39, .16*(i+1));
    for (let i=0; i<5; i++) slab(-26.7, -24.7, 38+i*.3, 39.5, .152*(i+1));
    box(-20.7, 51, .35, 12.1);
    posts(-13.98, [42.96,59.04], .35);

    // The front stairs lead to a continuous pedestrian floor. Two steps
    // descend to the covered corridor at the back of the building.
    slab(-29, 36.8, 62, 72, .014);
    slab(-7.18, -1.465, 71.32, 83.74, .9);
    slab(-7.18, -1.465, 83.74, 84.14, .72);
    slab(-7.18, -1.465, 84.14, 85.39, .54);
    for (const [left,right] of [[-27.6,-1.465],[8.89,35.17]]) {
      for (let i=0; i<5; i++) slab(left, right, 69.62+i*.34, 72, .18*(i+1));
    }
    slab(2.03,5.45,83.7,84.14,.72);
    slab(2.03,5.45,84.14,85.39,.54);
    wall(-1.47,9,68.65,72.55);
    wall(1.98,2.08,75.25,84.14,-1,3.71);
    wall(5.40,5.50,75.25,84.14,-1,3.71);
    wall(-7.25, -7.12, 75.2, 84.6, -1, 3.95);
    wall(-1.56, -1.39, 75.2, 84.6, -1, 3.95);
    wall(-27.33, -27.2, 72, 84.56);
    wall(34.73, 34.88, 72, 84.56);
    wall(-27.3, -7.18, 84.36, 84.56);
    // Keep the upper rear wall intact above the conference hall opening.
    wall(-1.465,2.03,84.36,84.56);
    wall(5.45,23.17,84.36,84.56);
    wall(2.03,5.45,84.36,84.56,3.75);
    wall(27.65,34.86,84.36,84.56);
    wall(23.17,27.65,84.36,84.56,3.908);
    slab(23.15,27.65,81.05,90.65,.90);
    wall(-7.18, -1.465, 84.36, 84.56, 4);
    wall(-27.3, 34.86, 72, 72.07, 3.9);
    for (const [a,b,count] of [[166,648,7],[870,1375,8]]) {
      for (let i=0; i<=count; i++) box((a+(b-a)*i/count-759)*.045+3.8, 72.19, .46, .62);
    }
    for (const x of [-16.405, -7.36, 9.56, 27.69, 28.68]) box(x, 79.86, .108, 9.15);
    box(18.65,79.86,.108,9.15,3.71);
    for (const n of [76.68,82.5]) box(18.65,n,.34,.34,.9,3.71);
    wall(-20.014,-19.906,79.65,84.435);
    for (const [i, h] of levels.entries()) {
      // Leave the stair wells open at every level, including when descending.
      for (const [a,b] of (i ? [[-27.3,34.86]] : [[-27.3,-7.18],[-1.465,34.86]])) {
        slab(a,b,72,72.52,h);
        if(!i && b>5.45){slab(a,2.03,77.65,84.56,h);slab(5.45,b,77.65,84.56,h);slab(2.03,5.45,77.65,83.70,h)}
        else slab(a,b,77.65,84.56,h);
      }
      slab(-27.3,-22.615,72.52,77.65,h);
      slab(31.25,34.86,72.52,77.65,h);
      if (i === 0) {
        // The central hallway has its own rear steps.
        slab(-20.05,-7.18,72.52,77.65,h);
        slab(-1.465,28.91,72.52,77.65,h);
      } else slab(-20.05,28.91,72.52,77.65,h);
      let start = -27.3;
      const openings = [[-22.615,-20.05], ...doors[i].map(x=>[x-.66,x+.66]), [28.91,31.25]];
      if (i === 0) openings.push([-7.18,-1.465],[2.03,5.45]);
      else openings.push([-19.915,-18.68],[31.43,32.63]);
      for (const [a,b] of openings.sort((l,r)=>l[0]-r[0])) {
        wall(start,a,75.11,75.29,h-.04,h+2.95);
        start=b;
      }
      wall(start,34.86,75.11,75.29,h-.04,h+2.95);
    }
    for (const [a,b] of [[-22.615,-20.05],[28.91,31.25]]) {
      wall(a-.1,a,73.28,79.65);
      wall(b,b+.1,73.28,77.65);
      for (let level=0; level<2; level++) {
        // The first tread also serves as the turning area behind the pier.
        const base = levels[level], rise = (levels[level+1] - base)/19;
        slab(a,b,72.52,72.98,base+rise);
        const run = (77.65-72.98)/18;
        for (let i=0; i<18; i++) slab(a,b,72.98+i*run,72.98+(i+1)*run+.001,base+rise*(i+2));
      }
      slab(a,b,72.52,72.96,levels[2]);
    }

    // Major furniture, parked vehicles and outdoor benches.
    box(-23.707,79,.453,5.6,.9,2);
    for (let row=0; row<4; row++) {
      for (const sign of [-1,1]) box(-11.86+sign*2.396,77.436+row*1.483,3.24,.765,4.05,5.4);
    }
    for (const [x,n,w,d] of [[14.105,80.45,.84,3.9],[13.66,76.84,2.13,.82],
      [11.96,80.603,2.34,1.14],[16.27,77.31,2.1,1.1],[14.1,83.69,8.4,.6],
      [18.125,82.317,.46,1.84],[21.035,83.536,3.984,.52],
      [21.786,77.136,1.77,1.087],[21.786,80.217,1.77,1.087],[26.298,77.842,1.632,.978],
      [23.169,82.72,.134,3.5],[23.42,81.04,.61,.20],[26.37,81.04,2.54,.20]]) {
      box(x,n,w,d,.9,3.7);
    }
    // Movable coaches and trucks are in this.dynamic, not fixed to a bay.
    for (const [x,n,w,d] of [
      ...serviceBays.map(([,x,z,w,d])=>[x,-z,w,d]),
      [2.38,6.2,.58,1.95],[-2.38,9.9,.58,1.95]]) box(x,n,w,d,-1,2.5);

  }

  inPond(x,z) {
    const {west,east,front,back}=pondBounds;
    return x>=west && x<=east && z>=front && z<=back;
  }

  swimming(x,z) {
    if(seaWater(x,z))return z>=182.5;
    return this.inPond(x,z) && this.floor(x,z)<=pondEntry.swimFloor+.12;
  }

  floor(x, z, feetY = 0) {
    if(this.inPond(x,z)){
      if(z<stairEnd && Math.abs(x-pondEntry.x)<=pondEntry.halfWidth)return stepSurface(z);
      return pondEntry.swimFloor;
    }
    const n = -z;
    if(inParking(x,z))return roadHeight;
    if(coastWalk(x,z)){
      if(seaWater(x,z))return -Math.min(1.25,(z-179.5)/3);
      if(onPier(x,z))return z<177.35 ? .09 : z<177.63 ? .19 : z<177.92 ? .29 : .36;
      return coastRoad(x,z)||onRoad(x,z) ? roadHeight : 0;
    }
    let ground = onRoad(x,z) ? roadHeight : 0;
    for (const s of this.surfaces.get(key(x,n)) || empty) {
      if (s.high <= ground || s.high > feetY+1.25) continue;
      if (x >= s.a && x <= s.b && n >= s.c && n <= s.d) ground = s.high;
    }
    return ground;
  }

  // A camera can look over steps. Check the sight line against walls and
  // pillars directly instead of performing a full walking simulation.
  cameraRange(x,z,eye,s,c) {
    const distance=2.76;
    for(let i=1;i<=23;i++){
      const d=i*.12, tx=x+s*d, tz=z+c*d, n=-tz, y=eye+d*.25;
      for(const b of this.solids.get(key(tx,n))||empty){
        if(y<b.low-.1||y>b.high+.1)continue;
        if(tx>b.a&&tx<b.b&&n>b.c&&n<b.d)return d-.12;
      }
      for(const b of this.dynamic){
        if(b.w<=0||b.d<=0||y>b.maxY+.1||y<b.minY-.1)continue;
        if(Math.abs(tx-b.x)<b.w/2+.12&&Math.abs(tz-b.z)<b.d/2+.12)return d-.12;
      }
    }
    return distance;
  }

  move(x, z, dx, dz, feetY = 0) {
    let ground = this.floor(x,z,feetY);
    const steps = Math.max(1, Math.ceil(Math.max(Math.abs(dx),Math.abs(dz))/.085));
    const tryStep = (tx, tz) => {
      const n = -tz;
      if(tz>=34&&inBuilding(tx,tz))return false;
      if (!footLink(tx,tz)&&!onRoad(tx,tz)&&!inParking(tx,tz)&&!gardenAt(tx,tz)&&!coastWalk(tx,tz)) {
        if (tx < -45.6 || tx > 50.6 || n > 100.6) return false;
        if (n < -9.4) {
          const garden=tx>=pondGarden.west && tx<=pondGarden.east;
          const masjid=Math.abs(tx-this.masjidX)<=12.65;
          if (n < -36.6 || !(garden || masjid)) return false;
        }
      }
      const y = this.floor(tx,tz,ground);
      const pierStep=tz>177 && (onPier(x,z)!==onPier(tx,tz));
      if (!pierStep && Math.abs(y-ground) > stepHeight) {
        // Low open edges of the two teaching verandas facing the buses.
        // Leave the pond, upper galleries and all physical walls protected.
        const lip=Math.max(ground,y)===.43 && Math.min(ground,y)>=0 &&
          ((tx>=-32&&tx<=-5&&Math.abs(n-15)<.09) ||
           (n>=15&&n<=42&&Math.abs(tx+28)<.09));
        if(!lip)return false;
      }
      // Rideable vehicles update their boxes in place, independent of the
      // static cells. Permit walking away if a vehicle moved onto the player.
      for(const b of this.dynamic){
        if(y+.07>=b.maxY || y+1.73<=b.minY || b.w<=0 || b.d<=0) continue;
        const hw=b.w/2+radius, hd=b.d/2+radius;
        const depth=Math.min(hw-Math.abs(tx-b.x),hd-Math.abs(tz-b.z));
        if(depth>0 && depth>Math.min(hw-Math.abs(x-b.x),hd-Math.abs(z-b.z))) return false;
      }
      for (const s of this.solids.get(key(tx,n)) || empty) {
        if (y+.07 >= s.high || y+1.73 <= s.low) continue;
        if (tx <= s.a || tx >= s.b || n <= s.c || n >= s.d) continue;
        // A teleport can start on a collision margin. Allow moving out.
        const oldDepth = Math.min(x-s.a,s.b-x,-z-s.c,s.d+z);
        if (oldDepth <= 0 || Math.min(tx-s.a,s.b-tx,n-s.c,s.d-n) > oldDepth) return false;
      }
      ground = y;
      return true;
    };
    for (let i=0; i<steps; i++) {
      if (dx && tryStep(x+dx/steps,z)) x += dx/steps;
      if (dz && tryStep(x,z+dz/steps)) z += dz/steps;
    }
    return {x,z};
  }
}

