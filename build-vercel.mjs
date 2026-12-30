import {cpSync,mkdirSync} from 'node:fs';
mkdirSync('public/media',{recursive:true});
cpSync('site','public',{recursive:true});
cpSync('media/malayalam.mp4','public/media/malayalam.mp4');
import {readFileSync,writeFileSync,existsSync} from 'node:fs';
import {gunzipSync,gzipSync} from 'node:zlib';
import {createHash} from 'node:crypto';
// Remove sub-millimetre mesh noise in the published copy only.
const raw=gunzipSync(readFileSync('site/assets/campus.bin'));
const end=20+raw.readUInt32LE(12);
const model=JSON.parse(raw.subarray(20,end).toString());
const seen=new Set();
for(const mesh of model.meshes)for(const prim of mesh.primitives){
  for(const [attr,precision] of Object.entries({POSITION:2048,NORMAL:512,TEXCOORD_0:8192})){
    const id=prim.attributes[attr],a=model.accessors[id];
    if(!a||seen.has(id)||a.componentType!==5126||a.sparse)continue;
    const view=model.bufferViews[a.bufferView],size=attr==='TEXCOORD_0'?2:3;
    if(a.type!=='VEC'+size)continue;
    const offset=end+8+(view.byteOffset||0)+(a.byteOffset||0);
    for(let i=0;i<a.count;i++)for(let j=0;j<size;j++){
      const k=offset+i*(view.byteStride||size*4)+4*j;
      const v=raw.readFloatLE(k);
      raw.writeFloatLE(Math.max(a.min?.[j]??-Infinity,Math.min(a.max?.[j]??Infinity,Math.round(v*precision)/precision)),k);
    }
    seen.add(id);
  }
}
// Compact mode creates its own tree line. Skip all unshared geometry
// for those two dense meshes before download, parsing and GPU upload.
const dead=new Set(),keep=new Set();
for(const node of model.nodes){
  if(node.mesh===undefined)continue;
  const omit=/Landscape.*(green.boundary|verge)/i.test(node.name||'');
  for(const p of model.meshes[node.mesh].primitives){
    for(const i of [p.indices,...Object.values(p.attributes)]){
      if(i!==undefined)(omit?dead:keep).add(model.accessors[i].bufferView);
    }
  }
  if(omit)delete node.mesh;
}
for(const img of model.images)keep.add(img.bufferView);
const binary=raw.subarray(end+8);
for(const id of dead)if(!keep.has(id)){
  const v=model.bufferViews[id],offset=v.byteOffset||0;
  binary.fill(0,offset,offset+v.byteLength);
}
const json=Buffer.from(JSON.stringify(model));
if(json.length>end-20)throw Error('Model header grew');
raw.fill(32,20,end);json.copy(raw,20);
const packed=gzipSync(raw,{level:7});
const asset='campus-'+createHash('sha256').update(packed).digest('hex').slice(0,12)+'.bin';
writeFileSync('public/assets/'+asset,packed);
console.log('Compact campus',packed.length,'bytes',dead.size,'views skipped');
const world='public/src/world.js',index='public/index.html';
writeFileSync(world,readFileSync(world,'utf8').replace("campus.bin'/*compact*/",asset+"'"));
writeFileSync(index,readFileSync(index,'utf8').replace("campus.bin'/*compact*/",asset+"'"));
if(existsSync('map.b64'))writeFileSync('public/assets/overview.webp',Buffer.from(readFileSync('map.b64','utf8'),'base64'));
import {build} from 'esbuild';
import {resolve} from 'node:path';
const bundle=await build({entryPoints:['public/src/main.js'],bundle:true,write:false,minify:true,
  format:'esm',target:'es2022',alias:{three:resolve('public/vendor/three.module.js')}});
const code=bundle.outputFiles[0].contents;
const entry='src/game-'+createHash('sha256').update(code).digest('hex').slice(0,12)+'.js';
writeFileSync('public/'+entry,code);
writeFileSync(index,readFileSync(index,'utf8').replace('src/main.js',entry));
