import * as T from './vendor/three.module.min.js';

// Store the displacement between hand-painted poses separately from their color.
// One read-only flow field works with every appearance palette for a particular outfit.
export async function loadGait(profile){
  const url=new URL('./art/gait/'+profile.job+'-'+profile.gender+'.png',import.meta.url);
  const texture=await new T.TextureLoader().loadAsync(url.href);
  texture.colorSpace=T.NoColorSpace;
  texture.minFilter=texture.magFilter=T.LinearFilter;texture.generateMipmaps=false;
  return texture;
}
const shader=/* glsl */`
uniform sampler2D strideFlow;
uniform vec4 stridePose; // source column, currently bound row, stride row, extension
uniform vec4 plantedBoot; // boot center (top-down UV), offset in pose UV
vec2 atCell(vec2 p,float row){
  p=clamp(p,vec2(.003,.002),vec2(.997,.998));
  return vec2((stridePose.x+p.x)/5.,1.-(row+p.y)/5.);
}
vec3 flowAt(vec2 p,float flowRow){
  vec2 uv=vec2((stridePose.x+clamp(p.x,.006,.994))/5.,1.-(flowRow+clamp(p.y,.005,.995))/4.);
  vec3 field=texture2D(strideFlow,uv).rgb;
  return vec3((field.rg*255.-128.)/vec2(384.,504.),field.b);
}
vec4 walkPaint(vec2 uv){
  if(stridePose.z<.5)return texture2D(map,uv);
  vec2 p=vec2(uv.x*5.-stridePose.x,5.-stridePose.y-uv.y*5.);
  // Follow the planted boot most strongly at its sole, fading out by the knee.
  vec2 boot=(p-plantedBoot.xy)/vec2(.15,.20);
  p-=plantedBoot.zw*exp(-dot(boot,boot)*1.6);
  float w=stridePose.w,stepRow=stridePose.z,flowRow=(stepRow-1.)*2.;
  if(w<.002)return texture2D(map,atCell(p,0.));
  if(w>.998)return texture2D(map,atCell(p,stepRow));
  vec2 a=p-w*flowAt(p,flowRow).rg;
  vec2 b=p-(1.-w)*flowAt(p,flowRow+1.).rg;
  vec3 da=flowAt(a,flowRow),db=flowAt(b,flowRow+1.);
  a=p-w*da.rg; b=p-(1.-w)*db.rg;
  vec4 c=texture2D(map,atCell(a,0.)),d=texture2D(map,atCell(b,stepRow));
  // Hold the nearer outline through a disocclusion; premultiply before mixing colors.
  float f=smoothstep(.10,.90,w);
  float left=(1.-f)*mix(.35,1.,da.b),right=f*mix(.35,1.,db.b);
  f=right/(left+right);
  float alpha=mix(c.a,d.a,f);
  return vec4(mix(c.rgb*c.a,d.rgb*d.a,f)/max(.0001,alpha),alpha);
}
`;
export function bindGait(materials,flow){
  const uniforms={strideFlow:{value:flow},stridePose:{value:new T.Vector4()},plantedBoot:{value:new T.Vector4()}};
  for(const material of materials){
    material.onBeforeCompile=program=>{
      Object.assign(program.uniforms,uniforms);
      program.fragmentShader=program.fragmentShader.replace('void main() {',shader+'\nvoid main() {')
        .replace('#include <map_fragment>','diffuseColor *= walkPaint(vMapUv);');
    };
    material.customProgramCacheKey=()=> 'painted-walk-1';
  }
  return uniforms;
}

// Projected support points are continuous too. Two boots may overlap in a side view.
export function sampleFeet(stance,step,mix){
  if(!step||mix<=0)return stance;
  if(mix>=1)return step;
  const ordered=feet=>feet.slice().sort((a,b)=>a.u-b.u);
  const a=ordered(stance.soles),b=ordered(step.soles),count=Math.max(a.length,b.length);
  const soles=[];
  for(let i=0;i<count;i++){
    const start=a[Math.min(i,a.length-1)],end=b[Math.min(i,b.length-1)];
    soles.push({u:start.u+(end.u-start.u)*mix,v:start.v+(end.v-start.v)*mix});
  }
  soles.sort((a,b)=>a.v-b.v);
  return {anchor:soles[0].v,soles};
}
