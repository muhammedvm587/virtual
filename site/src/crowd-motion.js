// Each instanced person has independent timing. Rotate around actual
// joint positions in model space. Furniture and planted feet stay fixed.
import * as T from 'three';
const clock={value:0};
export function advanceCrowds(ms){clock.value=(ms%3600000)*.001}
export function joint(mesh){
  return mesh.name==='Portrait'?1:mesh.name==='Forearm'?2:0;
}
export function crowdFabric(seated){
  const material=new T.MeshLambertMaterial({vertexColors:true});
  material.customProgramCacheKey=()=>seated?'audience-v1':'tea-v1';
  material.onBeforeCompile=s=>{
    s.uniforms.crowdClock=clock;
    s.vertexShader='uniform float crowdClock; attribute float jointId;\n'+s.vertexShader.replace('#include <begin_vertex>',`
    #include <begin_vertex>
    float seed=dot(instanceMatrix[3].xz,vec2(4.773,8.621));
    float t=crowdClock*(1.0+.14*sin(seed))+seed;
    float hip=${seated?'0.506':'0.915'};
    float glance=sin(t*.91+.8*sin(t*.32));
    float gesture=pow(max(0.,sin(t*1.17)),3.);
    if(jointId==1.){
      vec3 neck=vec3(0.,hip+.51,.025);
      vec3 p=transformed-neck;
      float a=.45*glance;
      p.xz=mat2(cos(a),sin(a),-sin(a),cos(a))*p.xz;
      a=.14*gesture*sin(t*5.)+.05*sin(t*2.);
      p.yz=mat2(cos(a),sin(a),-sin(a),cos(a))*p.yz;
      transformed=p+neck;
    }
    if(jointId==2.){
      vec2 elbow=vec2(hip+${seated?'.135':'.115'},${seated?'.09':'.02'});
      float a=-gesture*(position.x>0.?.82:.36);
      transformed.yz=elbow+mat2(cos(a),sin(a),-sin(a),cos(a))*(transformed.yz-elbow);
    }
    float upper=smoothstep(hip-.03,hip+.28,position.y);
    float yaw=upper*.15*sin(t*.84);
    transformed.xz=mat2(cos(yaw),sin(yaw),-sin(yaw),cos(yaw))*transformed.xz;
    transformed.x+=upper*.035*sin(t*1.39);
    transformed.y+=upper*.008*sin(t*2.27);
    transformed.z+=max(0.,position.y-hip)*(.09*gesture+.036*sin(t*.73));
    `);
  };
  return material;
}
