import {makeRain,conditions,listen} from './environment.js';
import {aboard} from './deck.js';
import {buildNeighbourhood} from './coast.js';
import {coastStops} from './coast-plan.js';

import {gardens} from './roads.js';
import * as THREE from 'three';
import { GLTFLoader } from '../vendor/GLTFLoader.js';

// Coordinates are in metres in the exported GLB. +Y is up, -Z points into campus.
import { CampusCollision } from './collision.js';
import { prepareLibrary } from './library.js';
import { addConferenceHall } from './conference.js';
import { addCounter } from './chaya.js';
import { addTeaGuests } from './tea-guests.js';
import { addSeats } from './seats.js';
import { addPeople, createPerson, posePerson, poseTea } from './people.js';
import { buildVenue, broadcast } from './venue.js';
import { Visitor, airborne, pickups } from './tour.js';
import { pondBounds } from './pond-layout.js';
import { nameplates } from './labels.js';
import { multiplayer } from './multiplayer.js';
import { swimmingCourse } from './swim.js';
import { buildRaceMarkers } from './race-markers.js';
import { campusClimate } from './climate.js';
import { buildDistricts, destinations, groundWithPond } from './districts.js';
import { addAudience } from './audience.js';
import { festival } from './night.js';
import {foliage} from './surfaces.js';
import { addRides } from './rides.js';
import { moveRooms,roomDestinations } from './relocation.js';
import { frontRooms } from './front-rooms.js';
import { rearHall } from './rear-hall.js';
import { spots } from './quiz-spots.js';
import { quizSigns } from './quiz-signs.js';
import { college } from './college.js';
import { mapArea } from './minimap.js';

const cinematic=localStorage.getItem('campus.graphics')==='cinematic';
const compact = !cinematic;
const mobileDetail=compact && ((navigator.deviceMemory||8)<=4 || matchMedia('(pointer: coarse)').matches || navigator.maxTouchPoints>0);

// Share the original vertex buffers and animation joints. Only the distant index list changes.
function crowdLevels(scene){
  const levels=[];
  if(mobileDetail)scene.traverse(mesh=>{
    const full=mesh.geometry;
    if(!mesh.isInstancedMesh || !full?.attributes.jointId || !full.index)return;
    const {position:p,jointId:j}=full.attributes;
    const cells=new Map(),ids=[];
    for(let i=0;i<p.count;i++){
      const key=[j.getX(i),Math.round(p.getX(i)*9),Math.round(p.getY(i)*9),Math.round(p.getZ(i)*9)].join('/');
      if(!cells.has(key))cells.set(key,i);
      ids.push(cells.get(key));
    }
    const src=full.index.array,tri=[],seen=new Set();
    for(let i=0;i<src.length;i+=3){
      const a=ids[src[i]],b=ids[src[i+1]],c=ids[src[i+2]];
      if(a===b||b===c||a===c)continue;
      const key=(a*p.count+b)*p.count+c;
      if(!seen.has(key)){seen.add(key);tri.push(a,b,c)}
    }
    if(!tri.length||tri.length>=src.length)return;
    const low=new THREE.BufferGeometry();
    for(const [k,v] of Object.entries(full.attributes))low.setAttribute(k,v);
    low.setIndex(tri);
    mesh.computeBoundingSphere();
    const center=mesh.localToWorld(mesh.boundingSphere.center.clone());
    levels.push({mesh,center,low,full});
  });
  return camera=>{
    for(const {mesh,center,low,full} of levels){
      const distance=camera.position.distanceToSquared(center);
      if(distance>18*18)mesh.geometry=low;
      else if(distance<15*15)mesh.geometry=full;
    }
  };
}

function addDaylight(scene, renderer) {
  const skyLight = new THREE.HemisphereLight(0xe4f3ff, 0xffe5d5, 1.78);
  const sunlight = new THREE.DirectionalLight(0xfff1d9, 2.10);
  sunlight.position.set(40, 68, 9);
  sunlight.target.position.set(0, 0, -35);
  scene.add(skyLight, sunlight, sunlight.target);
  // Rebuild shadows only when the minute or the selected lighting changes.
  sunlight.castShadow = true;
  const span = 74;
  Object.assign(sunlight.shadow.camera, {
    left: -span, right: span, bottom: -span, top: span, near: 1, far: 190
  });
  sunlight.shadow.camera.updateProjectionMatrix();
  sunlight.shadow.mapSize.setScalar(cinematic?2048:1024);
  sunlight.shadow.normalBias = 0.065;
  sunlight.shadow.bias = -0.00038;
  renderer.shadowMap.enabled = !compact;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.shadowMap.autoUpdate = false;
  renderer.shadowMap.needsUpdate = true;

  const sky = new THREE.Mesh(new THREE.SphereGeometry(255, 36, 24), new THREE.ShaderMaterial({
    uniforms: {afterDark:{value:0},warmth:{value:0},mist:{value:0},sunDir:{value:new THREE.Vector3()}},
    side: THREE.BackSide, depthWrite: false,
    vertexShader: `
      varying vec3 direction;
      void main() {
        direction = position;
        gl_Position = projectionMatrix * vec4(mat3(viewMatrix) * position, 1.0);
      }`,
    fragmentShader: `
      uniform float afterDark;
      uniform float warmth;
      uniform float mist;
      uniform vec3 sunDir;
      varying vec3 direction;
      float hash21(vec2 p){
        vec3 q=fract(vec3(p.xyx)*.1031);
        q+=dot(q,q.yzx+33.33);
        return fract((q.x+q.y)*q.z);
      }
      float vapor(vec2 p){
        vec2 i=floor(p),u=fract(p);u=u*u*(3.-2.*u);
        return mix(mix(hash21(i),hash21(i+vec2(1.,0.)),u.x),
                   mix(hash21(i+vec2(0.,1.)),hash21(i+1.),u.x),u.y);
      }
      void main() {
        vec3 d = normalize(direction);
        vec3 horizon = vec3(0.86, 0.92, 0.96);
        vec3 zenith = vec3(0.12, 0.43, 0.81);
        vec3 color = mix(horizon, zenith, smoothstep(-0.11, 0.65, d.y));
        float alignment = max(0.,dot(d,sunDir));
        float glow = pow(alignment, 9.0);
        vec3 dusk = mix(vec3(.023,.037,.077), vec3(.002,.004,.013), smoothstep(-.2,.51,d.y));
        vec3 backdrop = mix(color,dusk,afterDark);
        vec3 peach = mix(vec3(.98,.38,.135),vec3(.105,.15,.36),smoothstep(.01,.5,d.y));
        backdrop = mix(backdrop,peach,warmth*(.44+.49*pow(alignment,2.)));
        backdrop += glow*mix(vec3(.34,.225,.105),vec3(.04,.06,.11),afterDark);
        backdrop += warmth*pow(alignment,49.)*vec3(.8,.28,.05);
        backdrop = mix(backdrop, vec3(.7,.78,.84),mist*.56*(1.-smoothstep(0.,.29,d.y)));
        if(d.y>.016){
          vec2 p=d.xz/(d.y+.19)*vec2(2.2,3.7);
          float f=vapor(p)*.57+vapor(p*2.13)*.27+vapor(p*5.1)*.16;
          float clouds=smoothstep(.48,.77,f)*smoothstep(.02,.23,d.y);
          vec3 lit=mix(vec3(.88,.94,1.),vec3(1.,.61,.35),warmth);
          backdrop=mix(backdrop,lit*(.72+.36*f+.43*glow),clouds*.76*(1.-afterDark));
          float star=step(.997,hash21(floor(d.xz/(d.y+.48)*340.)));
          backdrop+=vec3(star*.52*afterDark*smoothstep(.12,.4,d.y));
        }
        vec3 disc = mix(vec3(2.6,1.55,.71),vec3(.91,.97,1.),afterDark);
        gl_FragColor = vec4(mix(backdrop,disc,smoothstep(.99942,.99967,alignment)),1.);
        #include <colorspace_fragment>
      }`
  }));
  sky.frustumCulled = false;
  sky.renderOrder = -10;
  scene.add(sky);
  if(cinematic){
    // A small reflection panorama for vehicle paint, steel and glass.
    const env=document.createElement('canvas');env.width=512;env.height=256;
    const ctx=env.getContext('2d'),gradient=ctx.createLinearGradient(0,0,0,256);
    for(const [k,color] of [[0,'#5086ba'],[.43,'#e4f4ff'],[.49,'#fff1cf'],[.52,'#546753'],[1,'#604940']]){
      gradient.addColorStop(k,color);
    }
    ctx.fillStyle=gradient;ctx.fillRect(0,0,512,256);
    ctx.fillStyle='#fff9dc';ctx.fillRect(120,36,52,80);
    const map=new THREE.CanvasTexture(env);
    map.mapping=THREE.EquirectangularReflectionMapping;map.colorSpace=THREE.SRGBColorSpace;
    scene.environment=map;
  }
  scene.fog = new THREE.FogExp2(0xddebf2, 0.0049);

  // A landscape beyond the model's cut edges is visual scenery only.
  const outside = new THREE.Mesh(groundWithPond(),
    new THREE.MeshLambertMaterial({color:0x71945d}));
  outside.rotation.x = -Math.PI/2;
  outside.position.y = -0.14;
  scene.add(outside);
  const palette=new THREE.Color();
  return ({darkness:d,warmth:w,sun,mist})=>{
    const u=sky.material.uniforms;
    u.afterDark.value=d;u.warmth.value=w;u.mist.value=mist;u.sunDir.value.fromArray(sun);
    skyLight.color.set(0xe4f3ff).lerp(palette.set(0xb1c6ff),d).lerp(palette.set(0xffdbcc),.38*w);
    skyLight.groundColor.set(0xffe5d5).lerp(palette.set(0xc69da1),d);
    if(cinematic)scene.environmentIntensity=.48-.37*d;
    skyLight.intensity=1.57-.95*d;
    sunlight.color.set(0xfff1d9).lerp(palette.set(0x96b5ee),d).lerp(palette.set(0xff9956),w);
    sunlight.intensity=(2.44-2.03*d)*(1-.17*w);
    sunlight.position.copy(u.sunDir.value);
    sunlight.position.y=Math.max(.16,sunlight.position.y);
    sunlight.position.normalize().multiplyScalar(90).add(sunlight.target.position);
    renderer.shadowMap.needsUpdate=true;
    scene.fog.color.set(0xddebf2).lerp(palette.set(0x152136),d).lerp(palette.set(0xffb598),.43*w);
    scene.fog.density=.0049+.0011*d+.006*mist;
  };
}


// Use one small mirror pass near the pond. The reflected view changes only
// when the player moves or the light changes. Idle ripples reuse its texture.
function reflectPond(renderer,scene,water){
  const mirror=new THREE.PerspectiveCamera();
  const target=new THREE.WebGLRenderTarget(compact?320:576,compact?200:360);
  const size=new THREE.Vector2();
  const u={pondImage:{value:target.texture},pondSize:{value:size},
    basinSize:{value:new THREE.Vector2(pondBounds.east-pondBounds.west,pondBounds.back-pondBounds.front)},
    pondTime:{value:0},pondActive:{value:0},pondDark:{value:0}};
  const heading=new THREE.Vector3(),toWater=new THREE.Vector3();
  const prevPosition=new THREE.Vector3(Infinity,0,0),prevRotation=new THREE.Quaternion();
  let last=-Infinity,prevFov=0,prevAspect=0,prevDark=null;
  // The base material and map still export as a conventional glTF surface.
  water.material.onBeforeCompile=shader=>{
    Object.assign(shader.uniforms,u);
    shader.fragmentShader=`
      uniform sampler2D pondImage;
      uniform vec2 pondSize;
      uniform vec2 basinSize;
      uniform float pondTime;
      uniform float pondActive;
      uniform float pondDark;
    `+shader.fragmentShader.replace('#include <map_fragment>',`
      #include <map_fragment>
      vec2 p=vMapUv*basinSize;
      float t=pondTime;
      float waves=sin(9.*p.x+12.*p.y+t*1.4+sin(p.x*4.7+t))+
                  sin(5.4*p.x-15.7*p.y+t*1.8)+.36*sin(27.*p.x+37.*p.y-2.6*t);
      float w2=sin(6.*p.x+7.*p.y+.85*t)+sin(5.*p.x-8.*p.y-.75*t);
      vec2 uv=gl_FragCoord.xy/pondSize;
      uv.y=1.-uv.y;
      uv+=vec2(.0037*w2,.007*waves);
      float edge=min(min(p.x,basinSize.x-p.x),min(p.y,basinSize.y-p.y));
      vec3 image=texture2D(pondImage,clamp(uv,.002,.998)).rgb;
      vec3 base=diffuseColor.rgb*mix(1.,.315,pondDark);
      vec3 reflection=image*vec3(.70,.92,.90);
      float k=pondActive*(.41+.25*pondDark);
      vec3 surface=mix(base,reflection,k);
      float fleck=smoothstep(1.95,2.31,waves)*(.42+.58*sin(t+3.4*p.x)*sin(t+3.4*p.x));
      diffuseColor.rgb=(surface+vec3(.065,.091,.102)*fleck)*(.48+.52*smoothstep(.0,1.3,edge));
    `);
  };
  return {
    prepare(camera,time,climate,disabled){
      const pos=camera.position;
      toWater.subVectors(water.position,pos);
      const distance=toWater.length();
      const visible=!disabled && camera.isPerspectiveCamera && distance<27 &&
        (distance<18 || camera.getWorldDirection(heading).dot(toWater)>-1.3);
      u.pondActive.value=visible?1:0;
      u.pondDark.value=climate.darkness;
      u.pondTime.value=time*.001;
      renderer.getDrawingBufferSize(size);
      last=time;
      if(!visible || (prevPosition.distanceToSquared(pos)<.00001 &&
         prevRotation.angleTo(camera.quaternion)<.001 && prevFov===camera.fov &&
         prevAspect===camera.aspect && prevDark===climate))return;
      prevPosition.copy(pos);prevRotation.copy(camera.quaternion);
      prevFov=camera.fov;prevAspect=camera.aspect;prevDark=climate;
      mirror.position.copy(pos);mirror.position.y=2*water.position.y-pos.y;
      mirror.rotation.set(-camera.rotation.x,camera.rotation.y,0,'YXZ');
      // The sky dome has a radius of 255 metres. Include it at night too.
      mirror.fov=camera.fov;mirror.aspect=camera.aspect;mirror.far=camera.far;
      mirror.updateProjectionMatrix();
      const previous=renderer.getRenderTarget();
      water.visible=false;
      try{renderer.setRenderTarget(target);renderer.render(scene,mirror)}
      finally{renderer.setRenderTarget(previous);water.visible=true}
    },
    ripple(time){return u.pondActive.value && time-last>(compact?100:62)}
  };
}

async function loadCampus(progress){
  const response=await fetch(new URL(cinematic?'../assets/campus.bin':'../assets/campus.bin'/*compact*/, import.meta.url));
  if(!response.ok)throw Error('Campus data unavailable.');
  const total=Number(response.headers.get('content-length')) || 16889502;
  let count=0;
  const meter=new TransformStream({transform(data,stream){
    count+=data.length;
    progress(Math.min(72,Math.round(72*count/total)),'Loading the campus');
    stream.enqueue(data);
  }});
  const bytes=await new Response(response.body.pipeThrough(meter)
    .pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();
  progress(77,'Opening the college');
  return new GLTFLoader().parseAsync(bytes,'');
}

// Batch plain, opaque GLB primitives within each building. Keep the mapped
// material on signs, crests and banners, and keep room-level frustum culling.
function batchBuildings(campus){
  const identity=new THREE.Matrix4();
  const groups=[];
  campus.traverse(node=>{
    if(!node.isGroup || node===campus)return;
    const parts=node.children.filter(o=>o.isMesh && o.matrix.equals(identity) &&
      !o.material.map && !o.material.alphaMap && !o.material.transparent &&
      !o.material.emissive?.getHex() && o.geometry.index && o.geometry.attributes.normal &&
      !o.geometry.attributes.color);
    if(parts.length>1)groups.push([node,parts]);
  });
  const material=new THREE.MeshLambertMaterial({vertexColors:true,side:THREE.DoubleSide});
  for(const [node,parts] of groups){
    const count=parts.reduce((n,o)=>n+o.geometry.attributes.position.count,0);
    const indices=new (count>65535?Uint32Array:Uint16Array)(parts.reduce((n,o)=>n+o.geometry.index.count,0));
    const points=new Float32Array(count*3), normals=new Float32Array(count*3),colors=new Float32Array(count*3);
    let start=0,offset=0;
    for(const part of parts){
      const {position:p,normal:n}=part.geometry.attributes;
      const {r,g,b}=part.material.color;
      for(let i=0;i<p.count;i++){
        const j=3*(start+i);
        points[j]=p.getX(i);points[j+1]=p.getY(i);points[j+2]=p.getZ(i);
        normals[j]=n.getX(i);normals[j+1]=n.getY(i);normals[j+2]=n.getZ(i);
        colors[j]=r;colors[j+1]=g;colors[j+2]=b;
      }
      for(const i of part.geometry.index.array)indices[offset++]=i+start;
      start+=p.count;
      node.remove(part);
    }
    const g=new THREE.BufferGeometry();
    g.setAttribute('position',new THREE.BufferAttribute(points,3));
    g.setAttribute('normal',new THREE.BufferAttribute(normals,3));
    g.setAttribute('color',new THREE.BufferAttribute(colors,3));
    g.setIndex(new THREE.BufferAttribute(indices,1));
    node.add(new THREE.Mesh(g,material));
  }
}

function lightLandscape(campus){
  const remove=[];
  campus.traverse(o=>{if(/Landscape.*(green.boundary|verge)/i.test(o.name))remove.push(o)});
  for(const o of remove)o.removeFromParent();
  const shrubs=[];
  for(let i=0;i<17;i++)shrubs.push([-45+i*5.81,-104.1,6.5]);
  for(const x of [-45.4,48.9,41.5])for(let i=x===41.5?4:0;i<14;i++)shrubs.push([x,-1-i*6.15,6.1]);
  for(let i=0;i<12;i++)shrubs.push([19+i*2.24,i<8?-21.51:-1.67,3.1]);
  const trees=new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1,1),new THREE.MeshLambertMaterial(),shrubs.length*3);
  shrubs.forEach(([x,z,h],i)=>{
    for(let j=0;j<3;j++){
      const size=h*(.49+.05*Math.sin(i+j));
      trees.setMatrixAt(i*3+j,new THREE.Matrix4().makeScale(size,size*1.17,size)
        .setPosition(x+(j-1)*size*.62,size*(j===1?1.48:.95),z+Math.sin(i+j)));
      trees.setColorAt(i*3+j,new THREE.Color([0x467145,0x608a48,0x456f36][(i+j)%3]));
    }
  });
  campus.add(trees);
}

export async function createWorld(canvas,progress,notify){
  const campusData=loadCampus(progress);
  const renderer=new THREE.WebGLRenderer({canvas, antialias:cinematic,alpha:false,powerPreference:'high-performance'});
  renderer.setClearColor(0xddebf2);
  const scene=new THREE.Scene();
  const gltf=await campusData;
  const cameras=new Map(gltf.cameras.map(c=>[parseInt(c.name,10),c]));
  const campus=gltf.scene;
  scene.add(campus);
  campus.updateMatrixWorld(true);
  const venue=buildVenue(scene,campus);
  const yieldFrame=()=>new Promise(resolve=>setTimeout(resolve,0));
  await yieldFrame();
  const districts=buildDistricts(scene,campus);
  venue.extras.push(...districts.extras);
  const event=festival(scene,venue.extras,districts.bulbs);
  const labels=nameplates(scene);
  progress(79,'Preparing vehicles');await yieldFrame();
  const rides=addRides(scene,campus,venue.extras);
  const seats=addSeats(scene);
  const diningSeats=[];
  addCounter(districts.tea,districts.bounds,districts.lamps);
  addTeaGuests(districts.tea,diningSeats,districts.bounds,labels.register);
  const {x:teaX,z:teaZ}=districts.tea.position;
  for(const obj of [...districts.bounds,...diningSeats]){obj.x+=teaX;obj.z+=teaZ}
  venue.extras.push(...districts.bounds);
  seats.push(...diningSeats);
  progress(81,'Opening classrooms');await yieldFrame();
  moveRooms(campus,scene,venue.extras,seats);
  rearHall(campus,scene,venue.extras,seats);
  progress(83,'Preparing hallways');await yieldFrame();
  const doors=frontRooms(campus,scene,venue.extras,seats);
  addConferenceHall(scene,venue.extras,seats);
  await yieldFrame();
  progress(85,'Building seats');await yieldFrame();
  buildNeighbourhood(scene);
  const showGuests=addAudience(scene,seats,venue.extras,labels.register,compact);
  const updateCrowd=crowdLevels(scene);
  // Skip small distant interior details without changing collisions or the map.
  const details=[];
  function indexDetails(){
    if(!mobileDetail)return;
    scene.updateMatrixWorld(true);
    scene.traverse(o=>{
      if(!o.isMesh||o.layers.mask!==1)return;
      const label=o.name+' '+o.parent?.name;
      const range=/Research_stacks|Reference_island|_Lab$|_Office$|upholstered seating|Library . conference hall|bookshelf|library . book|classroom . desk/i.test(label)?28:
        /Landscape.*planters|textiles and service ware|chaya makkani . tables|tea stall|tea court . contact/i.test(label)?23:
        /Convocation chairs|Masjid pond . box|Pond . palms/i.test(label)?42:0;
      if(!range)return;
      const box=new THREE.Box3().setFromObject(o);
      if(!box.isEmpty())details.push({o,range,box});
    });
  }
  function detailRange(camera){
    for(const {o,range,box} of details){
      const p=camera.position;
      const dx=Math.max(0,box.min.x-p.x,p.x-box.max.x);
      const dz=Math.max(0,box.min.z-p.z,p.z-box.max.z);
      const behind=camera===eye&&box.min.z>camera.position.z+2&&Math.cos(player.yaw)>.99&&Math.abs(player.pitch)<.25;
      o.layers.mask=!overview&&(dx*dx+dz*dz>range*range || behind)?0:1;
    }
  }
  quizSigns(scene,venue.extras);
  const terrain=new CampusCollision(campus,venue.extras);
  prepareLibrary(campus);
  college(campus,scene,seats);
  const player=new Visitor(terrain,seats);
  progress(88,'Preparing paths and seating');
  if(compact)lightLandscape(campus);
  progress(89,'Preparing gardens');await yieldFrame();
  foliage(scene,campus,compact);
  if(cinematic){
    renderer.toneMapping=THREE.AgXToneMapping;
    renderer.toneMappingExposure=1.23;
  }
  await yieldFrame();
  batchBuildings(campus);
  indexDetails();
  campus.traverse(o=>{
    if(!o.isMesh)return;
    o.castShadow=!o.material.transparent;o.receiveShadow=true;
    o.matrixAutoUpdate=false;
  });
  const daylight=addDaylight(scene,renderer);
  const pondView=reflectPond(renderer,scene,districts.water);
  progress(92,'Preparing visitors');await yieldFrame();
  const animateVisitors=addPeople(scene,labels.register);
  const eye=new THREE.PerspectiveCamera(65,1,.045,360);
  eye.rotation.order='YXZ';
  const plan=cameras.get(16).clone();
  plan.position.z=-32;
  const aerial=new THREE.PerspectiveCamera(72,1,.15,1600);
  let drone=null,quad;
  function makeQuad(){
    const root=new THREE.Group(),rotors=[];
    root.name='Flight camera';
    const silver=new THREE.MeshStandardMaterial({color:0xb9c4c8,roughness:.49,metalness:.24});
    const carbon=new THREE.MeshStandardMaterial({color:0x242e35,roughness:.6});
    const led=new THREE.MeshBasicMaterial({color:0x41ffb0});
    const red=new THREE.MeshBasicMaterial({color:0xff5c34});
    const blur=new THREE.MeshBasicMaterial({color:0x344047,transparent:true,opacity:.16,side:THREE.DoubleSide,depthWrite:false});
    function part(geometry,material,x,y,z,parent=root){
      const mesh=new THREE.Mesh(geometry,material);
      mesh.position.set(x,y,z);parent.add(mesh);return mesh;
    }
    const unit=new THREE.BoxGeometry(),ball=new THREE.SphereGeometry(1,18,12);
    function box(mat,x,y,z,w,h,d,parent){
      const m=part(unit,mat,x,y,z,parent);m.scale.set(w,h,d);return m;
    }
    part(ball,silver,0,0,0).scale.set(.155,.09,.265);
    box(carbon,0,-.036,0,.232,.072,.39);
    box(silver,0,.057,.035,.188,.05,.286);
    box(led,0,.003,.252,.093,.014,.012);
    part(ball,carbon,0,-.071,-.19).scale.setScalar(.078);
    part(ball,new THREE.MeshStandardMaterial({color:0x214863,metalness:.6}),0,-.069,-.244).scale.set(.045,.045,.028);
    const hub=new THREE.CylinderGeometry(.047,.042,.063,14);
    const disk=new THREE.CircleGeometry(.203,32);
    for(const side of [-1,1])for(const end of [-1,1]){
      const x=side*.319,z=end*.255;
      box(silver,x*.61,0,z*.66,.31,.037,.05).rotation.y=-side*end*.59;
      part(hub,carbon,x,.018,z);
      box(end>0?led:red,x,-.013,z,.05,.013,.061);
      const rotor=new THREE.Group();rotor.position.set(x,.059,z);root.add(rotor);
      box(carbon,0,0,0,.408,.007,.022,rotor);
      part(disk,blur,x,.058,z).rotation.x=-Math.PI/2;
      rotors.push({rotor,sign:side*end});
    }
    scene.add(root);
    return {root,rotors};
  }
  let camera=eye,overview=0,cover=true,third=true,dirty=true,lastVideo=0;
  const network=multiplayer(scene,rides,player,labels,notify,()=>{dirty=true});
  const serve=tableService(districts.tea,diningSeats,labels,player,notify);
  const swim=swimmingCourse(scene,player,notify);
  const track=buildRaceMarkers(scene);
  const actors=new Map();
  let actor;
  function outfit(name){
    if(actor)actor.visible=false;
    if(!actors.has(name)){
      const body=createPerson(name);
      body.visible=false;
      scene.add(body);actors.set(name,body);
    }
    actor=actors.get(name);
    dirty=true;
  }
  const rainfall=makeRain(scene,mobileDetail);
  let weather='clear';
  const screen=broadcast(scene,venue,()=>{dirty=true},notify);
  let scale=mobileDetail?.68:compact?.8:1, baseRatio=1, sampleStart=0, samples=0, previous=0, fastWindows=0;
  function adapt(time,playing){
    if(drone?.recordWidth)return;
    // Measure animation callbacks, not optional draws while standing still.
    if(playing && previous && time-previous>750 && scale>.48){scale=.48;renderer.setPixelRatio(baseRatio*scale);dirty=true}
    if(!playing || overview || !previous || time-previous>750){
      previous=playing&&!overview?time:0;
      sampleStart=time;samples=fastWindows=0;return;
    }
    previous=time;
    const span=time-sampleStart;
    samples++;
    if(span<1100)return;
    const fps=samples*1000/span;
    sampleStart=time;samples=0;
    fastWindows=fps>48?fastWindows+1:0;
    const next=fps<34?Math.max(.48,scale-.2):fastWindows>=3?Math.min(1,scale+.21):scale;
    if(Math.abs(next-scale)<.001)return;
    scale=next;fastWindows=0;
    renderer.setPixelRatio(baseRatio*scale);
    dirty=true;
  }
  function resize(){
    const w=Math.max(1,canvas.clientWidth),h=Math.max(1,canvas.clientHeight);
    const aspect=w/h;
    baseRatio=Math.min(devicePixelRatio,cinematic?2:compact?.95:1.2,Math.sqrt((cinematic?4100000:mobileDetail?320000:compact?405000:1150000)/(w*h)));
    const ratio=drone?.recordWidth?drone.recordWidth/Math.max(w,h):baseRatio*scale;
    if(renderer.getPixelRatio()!==ratio)renderer.setPixelRatio(ratio);
    const dimensions=renderer.getSize(new THREE.Vector2());
    if(dimensions.x!==w||dimensions.y!==h)renderer.setSize(w,h,false);
    aerial.aspect=aspect;aerial.updateProjectionMatrix();
    eye.aspect=aspect;
    eye.fov=cover?Math.min(95,Math.max(53,THREE.MathUtils.radToDeg(2*Math.atan(.85/aspect)))):overview===1?Math.min(91,Math.max(45,55/aspect)):66;
    eye.updateProjectionMatrix();
    const height=Math.max(90,96/aspect);
    // Reserve room below the map for the return button on shallow displays.
    plan.position.z=-22+Math.max(0,Math.min(6,140*height/h-15));
    Object.assign(plan,{left:-height*aspect,right:height*aspect,top:height,bottom:-height});
    plan.updateProjectionMatrix();
    dirty=true;
  }
  const entrance=cameras.get(6);
  entrance.getWorldPosition(eye.position);entrance.getWorldQuaternion(eye.quaternion);
  const custom={48:{x:115,z:89,floor:.04,yaw:Math.PI,pitch:-.11},...destinations,...roomDestinations,3:{x:4.37,z:-36.7,yaw:.015,pitch:.174},
    7:{x:-3.55,z:-51,yaw:Math.PI/2,pitch:.096},
    19:{x:-18.84,z:-51,yaw:-Math.PI/2,pitch:-.084,floor:1.12},
    22:{x:24.42,z:-81.77,yaw:-.156,pitch:-.123,floor:.90}};
  for(const stop of coastStops)custom[stop.id]={...stop,pitch:stop.id===49?.32:.035,floor:.04};
  for(const spot of spots)custom[spot.id]=spot;
  for(const [id,v] of pickups){
    custom[id]=rides.pickup(v.id);
  }
  function visit(id){
    const source=cameras.get(id);
    network.setOverview(airborne.has(id));
    cover=false;overview=airborne.has(id)?id:0;camera=id===16?plan:eye;
    if(pickups.get(id)?.ship){
      aboard(player,rides.vehicles.find(v=>v.place===id));resize();return;
    }
    if(custom[id]){
      const parked=pickups.has(id)?rides.pickup(pickups.get(id).id):null;
      const {x,z,yaw,pitch,floor}=parked || custom[id];
      player.spawn(x,z,floor??terrain.floor(x,z,0),yaw,pitch||0);
      resize();return;
    }
    const p=source.getWorldPosition(new THREE.Vector3());
    source.getWorldQuaternion(eye.quaternion);
    if(id===6)p.z=8.30;
    const floor=overview?p.y-1.67:terrain.floor(p.x,p.z,p.y-1.4);
    player.spawn(p.x,p.z,floor,eye.rotation.y,eye.rotation.x);
    resize();
  }
  let dark,climate,minute;
  function applyClimate(mode,epoch=network.now()){
    minute=Math.floor(epoch/60000);
    const next=campusClimate(epoch,mode);
    if(mode==='auto' || climate?.mode!==mode){
      daylight(next);
      if(dark!==next.lamps){dark=next.lamps;showGuests(dark);event.toggle(dark);districts.night(dark)}
      dirty=true;
    }
    climate=next;
  }
  function setNight(on){applyClimate(on?'night':'day')}
  applyClimate('auto');
  let chase=2.76,chaseTime=-Infinity;
  // Avoid filling the GPU command queue on integrated and mobile graphics.
  const gl=renderer.getContext(),pending=[];
  function gpuReady(){
    while(pending.length){
      if(gl.clientWaitSync(pending[0],0,0)===gl.TIMEOUT_EXPIRED)break;
      gl.deleteSync(pending.shift());
    }
    return pending.length<(mobileDetail?1:2);
  }
  function draw(time){
    if(drone){
      aerial.position.set(drone.x,drone.y,drone.z);
      if(aerial.fov!==drone.fov){aerial.fov=drone.fov;aerial.updateProjectionMatrix()}
      aerial.rotation.set(drone.pitch,drone.yaw,drone.stable?0:drone.roll,'YXZ');
      if(!quad)quad=makeQuad();
      quad.root.visible=drone.third&&!drone.recordWidth;
      if(quad.root.visible){
        const s=Math.sin(drone.yaw),c=Math.cos(drone.yaw);
        const back=drone.fov<45?4.6:2.75;
        aerial.translateZ(back);aerial.translateY(back*.115);
        aerial.position.y=Math.max(.25,aerial.position.y);
        quad.root.position.set(drone.x,drone.y+.012*Math.sin(time*.005),drone.z);
        quad.root.rotation.set((s*drone.vx+c*drone.vz)*.006,drone.yaw,drone.roll*3.2,'YXZ');
        for(const {rotor,sign} of quad.rotors)rotor.rotation.y=sign*time*.081;
      }
      if(actor)actor.visible=false;
    }else if(!cover && camera===eye){
      const {x,z,yaw,pitch,air,speed,seated,floor}=player;
      const swimming=player.swimming && !overview;
      eye.position.set(x,player.eye+(swimming?.026*Math.sin(time*.0033):0),z);
      eye.rotation.set(pitch,yaw,0,'YXZ');
      if(actor)actor.visible=false;
      if(rides.active){
        const cam=rides.camera(yaw);
        eye.position.set(cam.x,cam.y,cam.z);
        const hit=rides.active.impact;
        const age=hit?(time-hit.at)/440:1;
        const kick=!reduced&&age>=0&&age<1?hit.strength*(1-age)**2:0;
        eye.rotation.set(pitch+cam.pitch+kick*.08*Math.sin(age*24),cam.yaw,kick*.034*Math.sin(age*19),'YXZ');
      }else if(actor && third && !overview && !player.deck){
        const s=Math.sin(yaw),c=Math.cos(yaw);
        const limit=terrain.cameraRange(x,z,player.eye,s,c);
        // Pull in immediately at a wall, ease back out past a column.
        const dt=Math.max(0,time-chaseTime);chaseTime=time;
        chase=dt>500?limit:Math.min(limit,chase+(limit-chase)*(1-Math.exp(-dt/130)));
        const range=chase,blend=Math.min(1,range/1.6);
        eye.position.set(x+s*range,player.eye+blend*(swimming?.8:.32)+range*.17,z+c*range);
        eye.rotation.x=pitch-.32*blend;
        if(range>.65){
          actor.visible=true;
          actor.position.set(x,seated?seated.y-1.19:floor+air,z);
          actor.rotation.y=(seated?.yaw??yaw)+Math.PI;
          posePerson(actor,{sitting:!!seated,swimming,jumping:air>0,speed,time:time/1000});
          poseTea(actor,player.chaya,player.sipping,time);
        }
      }
    } else if(actor)actor.visible=false;
    event.update(cover?0:(drone??player).x,cover?10:(drone??player).z);
    labels.layer.visible=false;
    pondView.prepare(camera,time,climate,drone || cover || overview || rides.active || compact||scale<.85);
    network.own(actor);
    labels.draw(camera,!drone && !cover && !overview);
    const density=scene.fog.density;
    if(!overview&&weather!=='clear')scene.fog.density=weather==='mist'?.022:.014;
    if(camera===plan)scene.fog.density=.00125;
    if(drone)scene.fog.density=weather==='mist'?.005:weather==='clear'?.0018:.003;
    screen.project(camera);
    // Skip distant vehicles before traversing their wheels and trim.
    for(const v of rides.vehicles){
      const range=v.ship?255:v.boat?90:mobileDetail?(v.heavy?59:42):v.heavy?94:68;
      v.body.visible=!compact||overview||cover||v===rides.active||
        (v.x-camera.position.x)**2+(v.z-camera.position.z)**2<range*range;
    }
    detailRange(camera);updateCrowd(camera);
    renderer.render(scene,camera);
    if(drone){drone.frameAt=time;drone.capture?.(time)}
    if(pending.length<2){
      const fence=gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE,0);
      if(fence){pending.push(fence);gl.flush()}
    }
    scene.fog.density=density;
    dirty=false;
  }
  // One daylight render from straight above, copied for the corner map.
  function topView(width=564,height=525){
    const {west,east,north,south}=mapArea;
    const top=new THREE.OrthographicCamera((west-east)/2,(east-west)/2,(south-north)/2,(north-south)/2,1,300);
    top.position.set((west+east)/2,150,(north+south)/2);
    top.rotation.set(-Math.PI/2,0,0);
    const mode=climate.mode,density=scene.fog.density,ratio=renderer.getPixelRatio();
    applyClimate('day');
    scene.fog.density=0;labels.layer.visible=false;
    renderer.setPixelRatio(1);renderer.setSize(width,height,false);
    for(const v of rides.vehicles)v.body.visible=false;
    for(const {o} of details)o.layers.mask=1;
    renderer.render(scene,top);
    for(const v of rides.vehicles)v.body.visible=true;
    const image=document.createElement('canvas');
    image.width=width;image.height=height;
    image.getContext('2d').drawImage(renderer.domElement,0,0);
    scene.fog.density=density;renderer.setPixelRatio(ratio);
    applyClimate(mode);resize();
    return image;
  }
  let doorFrame=0;
  let idleFrame=0,motionFrame=0;
  const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;
  function tick(time,playing,changed=false){
    adapt(time,playing);
    if(player.sipping && third)changed=true;
    if(doors(player,Math.min(.15,(time-doorFrame)/1000),network.positions()))changed=true;
    doorFrame=time;
    if(network.update(time))changed=true;
    if(playing&&!overview){
      if(serve(time,network.diners()))changed=true;
      if(animateVisitors(time,player,compact||scale<.9,network.now()))changed=true;
      if(rides.animate(time,network.now()))changed=true;
      if(third && !rides.active && time-idleFrame>50){changed=true;idleFrame=time}
      const dt=Math.min(.12,(time-motionFrame)/1000);motionFrame=time;
      const ride=rides.active;
      const wide=ride?Math.min(11,Math.abs(ride.speed)*.34)+(ride.boosting?3:0):0;
      const target=66+(reduced?0:wide);
      if(Math.abs(eye.fov-target)>.03){
        eye.fov+=(target-eye.fov)*(1-Math.exp(-dt*5));
        eye.updateProjectionMatrix();changed=true;
      }
    }
    const current=conditions(network.now());
    if(current!==weather){weather=current;changed=true}
    if(rainfall(time,player,rides.active,weather,playing&&!overview))changed=true;
    listen(time,player,rides.active,weather,playing&&!overview,rides.vehicles);

    const status=screen.update(player.x,player.z,playing && !overview);
    if(changed || dirty || (status.render && time-lastVideo>33) || (playing && pondView.ripple(time))){
      if(!gpuReady()){dirty=true;return status}
      draw(time);lastVideo=time;
    }
    return status;
  }
  window.addEventListener('resize',()=>{resize();if(!cover)draw(performance.now())});
  progress(94,'Lighting the grounds');
  visit(6);
  eye.position.set(player.x,player.eye,player.z);
  eye.rotation.set(player.pitch,player.yaw,0,'YXZ');
  eye.updateMatrixWorld();
  scene.updateMatrixWorld(true);
  detailRange(eye);updateCrowd(eye);
  // Compile the entrance in small groups. Reuse the actual lights and fog,
  // and leave mesh parents and their world-space transforms untouched.
  const bounds=new THREE.Frustum().setFromProjectionMatrix(
    new THREE.Matrix4().multiplyMatrices(eye.projectionMatrix,eye.matrixWorldInverse));
  const meshes=[],lights=[];
  scene.traverseVisible(o=>{
    if(o.isLight)lights.push(o);
    if(o.layers.test(eye.layers)&&(o.isMesh||o.isSprite||o.isLine)&&(!o.frustumCulled||bounds.intersectsObject(o)))meshes.push(o);
  });
  const batch=new THREE.Scene();
  batch.matrixWorldAutoUpdate=false;
  batch.fog=scene.fog;batch.environment=scene.environment;
  const shadow=renderer.shadowMap.needsUpdate;
  renderer.shadowMap.needsUpdate=false;
  renderer.setScissorTest(true);renderer.setScissor(0,0,4,4);
  try{
    for(let i=0;i<meshes.length;i+=48){
      batch.children=lights.concat(meshes.slice(i,i+48));
      await yieldFrame();
      if(gl.isContextLost())throw Error('WebGL context lost');
      await renderer.compileAsync(batch,eye);
      if(!mobileDetail)renderer.render(batch,eye);
      progress(95+Math.floor(i*4/meshes.length),'Preparing entrance');
    }
  }finally{
    renderer.setScissorTest(false);renderer.shadowMap.needsUpdate=shadow;
    batch.children=[];
  }
  progress(99,'Drawing entrance');
  await yieldFrame();
  draw(performance.now());
  while(pending.length){
    if(gl.isContextLost())throw Error('WebGL context lost');
    gpuReady();
    if(pending.length)await new Promise(resolve=>setTimeout(resolve,16));
  }
  await yieldFrame();
  // The outfit dialog covers the game, so reuse its WebGL context.
  function portrait(model,cam,dest){
    const viewport=renderer.getViewport(new THREE.Vector4());
    const ratio=renderer.getPixelRatio();
    const h=Math.min(viewport.w,viewport.z/cam.aspect),w=h*cam.aspect;
    try{
      renderer.setViewport(0,0,w,h);
      renderer.render(model,cam);
      dest.getContext('2d').drawImage(canvas,0,canvas.height-Math.floor(h*ratio),
        Math.floor(w*ratio),Math.floor(h*ratio),0,0,dest.width,dest.height);
    }finally{renderer.setViewport(viewport);dirty=true}
  }
  return {player,visit,outfit,portrait,tick,topView,screen,rides,network,swim,labels,track,
    get night(){return dark},get climate(){return climate},
    syncTime(auto=false){
      const now=network.now();
      if(!auto && Math.floor(now/60000)===minute)return false;
      applyClimate(auto?'auto':climate.mode,now);draw(performance.now());return true;
    },
    setLighting(mode){applyClimate(mode);dirty=true},
    toggleTime(){setNight(!dark);draw(performance.now());return dark},
    resizeFlight:resize,
    fly(state){
      drone=state;if(quad)quad.root.visible=false;
      camera=drone?aerial:overview===16?plan:eye;resize();
      dirty=true;
    },
    get overview(){return overview},get third(){return third},
    toggleCamera(){third=!third;dirty=true;return third}
  };
}

function tableService(room,seats,labels,player,notify){
  const waiter=createPerson('visitor'),tag=labels.add('Chaya service',false);
  room.add(waiter);
  const home=[27.75,-14.24];
  let x=home[0],z=home[1],order=null,route=[],back=[],served=false,last=0,wait=0;
  const seen=new Map();
  function returns(){
    route=back.reverse();back=[];order=null;wait=0;
  }
  return (time,others)=>{
    const dt=Math.min(.15,(time-last)/1000);last=time;
    // Skip the service queue and character rig when the cafe is empty.
    if(!order&&!route.length&&!player.seated?.table&&!seen.size&&!others.some(o=>o.pose==='sit')){
      waiter.position.set(home[0],.055,home[1]);waiter.rotation.y=Math.PI;
      tag.position.set(room.position.x+home[0],1.98,room.position.z+home[1]);
      if(Math.abs(player.x-room.position.x-home[0])>14||Math.abs(player.z-room.position.z-home[1])>14)return false;
    }
    const seated=new Map();
    if(player.seated?.table)seated.set('me',{seat:player.seated,holding:player.chaya});
    for(const other of others){
      if(other.pose!=='sit')continue;
      const seat=seats.find(s=>Math.hypot(s.x-other.x,s.z-other.z)<.12);
      if(seat)seated.set(other.id,{seat,holding:other.chaya});
    }
    for(const [key,seat] of seen)if(seated.get(key)?.seat!==seat)seen.delete(key);
    if(order && seated.get(order.key)?.seat!==order.seat)returns();
    for(const [key,{seat,holding}] of seated)if(holding)seen.set(key,seat);
    if(!order&&!route.length){
      for(const [key,{seat}] of seated){
        if(seen.has(key))continue;
        seen.set(key,seat);order={key,seat};served=false;
        const {x:tx,z:tz}=seat.table;
        const aisle=tx<24?24.05:tx>32?31.45:27.75;
        route=[[home[0],-16.55],[aisle,-16.55],[aisle,tz],[tx+Math.sign(aisle-tx)*1.21,tz]];
        back=[home];wait=0;
        if(key==='me')notify('Your chaya is on its way. Stay seated for delivery.',2700);
        break;
      }
    }
    const moving=route.length>0;
    if(moving){
      const [a,b]=route[0],dx=a-x,dz=b-z,d=Math.hypot(dx,dz);
      if(d>.001)waiter.rotation.y=Math.atan2(dx,dz);
      if(d<=dt*1.85){x=a;z=b;route.shift();if(order)back.push([x,z])}
      else{x+=dx/d*dt*1.85;z+=dz/d*dt*1.85}
    }else if(order){
      wait+=dt;
      const seat=order.seat;
      waiter.rotation.y=Math.atan2(seat.x-room.position.x-x,seat.z-room.position.z-z);
      if(!served&&wait>.55){
        served=true;
        if(order.key==='me' && player.seated===seat){
          player.chaya=true;
          notify('Chaya served! Tap Drink or press Q. Stand when ready.',4500);
        }
      }
      if(wait>1.35)returns();
    }else waiter.rotation.y=Math.PI;
    waiter.position.set(x,.055,z);
    tag.position.set(room.position.x+x,1.98,room.position.z+z);
    posePerson(waiter,{time:time/1000,speed:moving?2.8:0});
    poseTea(waiter,!!order&&!served,false,time);
    return moving||!!order;
  };
}
