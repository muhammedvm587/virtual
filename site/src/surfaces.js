import * as T from 'three';

// World-space detail stays aligned across batched walls and curved lane strips.
export function roadMaterial(grain,clouds){
  const material=new T.MeshStandardMaterial({vertexColors:true,roughness:.86});
  material.onBeforeCompile=s=>{
    s.uniforms.aggregate={value:grain};
    s.uniforms.patches={value:clouds};
    s.vertexShader='attribute float across; varying vec3 road;\n'+s.vertexShader.replace('#include <begin_vertex>',
      '#include <begin_vertex>\n road=vec3(position.xz,across);');
    s.fragmentShader='uniform sampler2D aggregate,patches; varying vec3 road;\n'+s.fragmentShader.replace('#include <color_fragment>',`#include <color_fragment>
      vec2 uv=road.xy;
      float grit=texture2D(aggregate,uv*.63).r-.65;
      float variation=texture2D(patches,uv*.094).r-.5;
      float distanceFromLine=abs(road.z)+variation*.08;
      float tires=1.-smoothstep(.06,.38,abs(mod(distanceFromLine,1.7)-.85));
      vec3 bitumen=vec3(.071,.077,.082)*(1.+grit*2.8+variation*.35-tires*.135);
      bitumen+=vec3(.065,.033,.014)*smoothstep(2.75,3.65,distanceFromLine+grit);
      float nearRoad=1.-smoothstep(10.,45.,length(vViewPosition));
      float fine=texture2D(aggregate,uv*3.14).r-.65;
      float repair=texture2D(patches,uv*.31).r;
      float seam=1.-smoothstep(.009,.033,abs(road.z-1.84+variation*.25+fine*.04));
      float split=1.-smoothstep(.002,.013,abs(repair-.52+fine*.025));
      float asphaltMask=1.-step(.15,diffuseColor.r);
      bitumen*=1.+nearRoad*(fine*.8-.24*seam-.37*split*smoothstep(.47,.63,variation+.5));
      bitumen*=1.-.12*smoothstep(.58,.615,repair);
      if(diffuseColor.r<.15)diffuseColor.rgb=max(bitumen,vec3(.009));
      else if(diffuseColor.r>.64){
        float wear=smoothstep(-.21,-.07,grit+variation*.17);
        diffuseColor.rgb=mix(bitumen,diffuseColor.rgb*(.80+grit),wear);
      }else diffuseColor.rgb*=1.+grit*2.+variation*.24;
    `).replace('#include <roughnessmap_fragment>',`#include <roughnessmap_fragment>
      float waterFilm=smoothstep(.48,.68,texture2D(patches,road.xy*vec2(.09,.13)).r+.055*grit);
      roughnessFactor=clamp(mix(.8,.26,waterFilm)+nearRoad*fine*.4-tires*.055,.18,.94);
    `).replace('#include <normal_fragment_maps>',`#include <normal_fragment_maps>
      vec2 slope=vec2(dFdx(fine),dFdy(fine));
      normal=normalize(normal+vec3(slope.x,slope.y,0.)*nearRoad*asphaltMask*.29);
    `).replace('#include <opaque_fragment>',`
      vec3 viewRay=normalize(vViewPosition);
      float reflectance=pow(1.-clamp(dot(normal,viewRay),0.,1.),3.);
      vec3 ray=inverseTransformDirection(reflect(-viewRay,normal),viewMatrix);
      vec3 reflectionColor=mix(fogColor,vec3(.22,.38,.62)*length(fogColor),smoothstep(.01,.61,ray.y));
      float sheen=reflectance*waterFilm*(.36+.21*variation);
      outgoingLight=mix(outgoingLight,reflectionColor,sheen);
      #include <opaque_fragment>`);
  };
  return material;
}

// A small cutout twig repeated around the existing crowns, in one draw call.
export function foliage(scene,campus,compact){
  let seed=928;
  const rand=()=>((seed=seed*16807%2147483647)/2147483647);
  const canvas=document.createElement('canvas');
  canvas.width=canvas.height=256;
  const c=canvas.getContext('2d');
  c.translate(128,242);
  for(let j=-2;j<=2;j++){
    c.save();c.rotate(j*.4);
    const length=217-42*Math.abs(j);
    c.strokeStyle='#766443';c.lineWidth=3;c.beginPath();c.moveTo(0,0);c.lineTo(0,-length);c.stroke();
    for(let i=0;i<13;i++){
      const side=i%2?1:-1;
      c.save();c.translate(0,-length*(.18+.061*i));c.rotate(side*(.6+rand()*.64));
      const l=28+rand()*25;
      c.fillStyle='hsl('+(76+rand()*30)+',41%,'+(39+rand()*34)+'%)';
      c.beginPath();c.moveTo(0,0);c.bezierCurveTo(-15,-12,-10,-l,0,-l);
      c.bezierCurveTo(14,-l+12,10,-9,0,0);c.fill();c.restore();
    }
    c.restore();
  }
  const map=new T.CanvasTexture(canvas);map.colorSpace=T.SRGBColorSpace;
  const leaves=new T.InstancedMesh(new T.PlaneGeometry(),new T.MeshLambertMaterial({
    map,alphaTest:.4,side:T.DoubleSide}),compact?4500:22000);
  const dummy=new T.Object3D(),v=new T.Vector3(),color=new T.Color();
  let n=0;
  function tuft(x,y,z,r){
    if(n>=leaves.instanceMatrix.count)return;
    dummy.position.set(x,y,z);
    dummy.rotation.set(rand()-.5,rand()*6.28,rand()*3-1.5);
    dummy.scale.setScalar(r);dummy.updateMatrix();
    leaves.setMatrixAt(n,dummy.matrix);
    leaves.setColorAt(n++,color.setScalar(.53+rand()*.58));
  }
  const grove=scene.getObjectByName('Trees and flowering verges');
  if(grove){
    grove.castShadow=grove.receiveShadow=true;
    const m=new T.Matrix4();
    for(let i=0;i<grove.count;i++){
      grove.getMatrixAt(i,m);
      if(m.elements[0]>6)continue;
      for(let j=0;j<(compact?6:24);j++){
        const a=rand()*6.28,b=rand()*1.35;
        v.set(Math.sin(a)*Math.sin(b),Math.cos(b),Math.cos(a)*Math.sin(b)).applyMatrix4(m);
        tuft(v.x,v.y,v.z,m.elements[0]*(.6+rand()*.48));
      }
    }
  }
  campus.updateMatrixWorld(true);
  campus.traverse(o=>{
    if(!o.isMesh||!/^Green /.test(o.material.name)||!/Landscape/.test(o.parent.name))return;
    const p=o.geometry.attributes.position;
    for(let i=0;i<p.count;i+=compact?80:27){
      v.fromBufferAttribute(p,i).applyMatrix4(o.matrixWorld);
      if(v.y>.65)tuft(v.x,v.y,v.z,.45+rand()*.94);
    }
  });
  leaves.count=n;leaves.receiveShadow=true;scene.add(leaves);
  return leaves;
}
