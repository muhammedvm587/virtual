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
const packed=gzipSync(raw,{level:9});
const asset='campus-'+createHash('sha256').update(packed).digest('hex').slice(0,12)+'.bin';
writeFileSync('public/assets/'+asset,packed);
console.log('Published campus bytes',packed.length);
for(const path of ['public/index.html','public/src/world.js']){
  writeFileSync(path,readFileSync(path,'utf8').replaceAll('campus.bin',asset));
}
if(existsSync('map.b64'))writeFileSync('public/assets/overview.webp',Buffer.from(readFileSync('map.b64','utf8'),'base64'));
