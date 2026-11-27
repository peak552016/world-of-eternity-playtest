import * as T from './vendor/three.module.min.js';
import {makeAtlas} from './appearance.js';
import {bootBounds} from './creator-boots.js';
import swordTracks from './creator-blade-tracks.js';

const fragmentShader=`
uniform sampler2D portrait, bladePatches, seamTable;
uniform vec4 region,bladeTrack;
uniform vec2 travel,bodyShift;
uniform float column,mirrorView,phase,weight,hasBlade,seamIndex;
varying vec2 screenUV;
const vec2 size=vec2(160.,210.);
vec2 atlasDx,atlasDy;

vec4 ink(vec2 p){
  vec2 uv=clamp(p/size,vec2(.001),vec2(.999));
  vec4 c=textureGrad(portrait,vec2((column+uv.x)/5.,1.-uv.y),atlasDx,atlasDy);
  return vec4(c.rgb*c.a,c.a);
}

// The idle sword crosses a boot in profile. Keep the blade on the torso and
// use its existing painted repair underneath when the boot swings away.
bool swordUV(vec2 p,out vec2 uv){
  vec2 axis=bladeTrack.zw-bladeTrack.xy,delta=p-bladeTrack.xy;
  vec2 normal=normalize(vec2(-axis.y,axis.x));
  uv=vec2((dot(delta,normal)+16.)/32.,(dot(delta,axis)/dot(axis,axis)+.12)/1.24);
  return all(greaterThan(uv,vec2(.004)))&&all(lessThan(uv,vec2(.996)));
}
vec4 patchInk(vec2 uv,float layer){
  vec4 c=texture2D(bladePatches,vec2((5.*layer+column+uv.x)/10.,1.-uv.y/3.));
  return vec4(c.rgb*c.a,c.a);
}
bool bootRegion(vec2 p){return p.x>=region.x&&p.x<=region.z&&p.y>=region.w;}

vec2 stepOffset(float y,float beat){
  float span=max(14.,203.-region.w);
  float along=clamp((y-region.w)/span,0.,1.);
  float lower=smoothstep(0.,.71,along);
  float swing=sin(beat),lift=pow(max(0.,cos(beat)),2.);
  // Heel lifts on the forward swing. On the planted half the shoe keeps its
  // height while the pelvis travels above it. The attachment stays continuous.
  return lower*(vec2(travel.x*swing,-travel.y*lift)*weight+bodyShift);
}
vec4 legPaint(vec2 p){
  vec2 uv;
  if(hasBlade>.5&&swordUV(p,uv)){
    float mask=patchInk(uv,1.).a;
    if(mask>.001)return mix(ink(p),patchInk(uv,0.),smoothstep(.0,.25,mask));
  }
  return ink(p);
}
float leftMask(vec2 p){
  vec2 uv=vec2((seamIndex+column+.5)/float(textureSize(seamTable,0).x),1.-clamp(p.y/210.,.002,.998));
  vec2 code=texture2D(seamTable,uv).rg*255.;
  float boundary=code.r+code.g/256.;
  return 1.-smoothstep(boundary-.22,boundary+.22,p.x);
}
vec4 boot(vec2 p,float beat,bool isLeft,bool rear,bool profile){
  vec2 src=p;
  for(int i=0;i<6;i++)src=p-stepOffset(src.y,beat);
  if(!bootRegion(src))return vec4(0.);
  vec4 original=legPaint(src);
  if(profile)return original;
  float visible=leftMask(src);
  if(!isLeft)visible=1.-visible;
  if(!rear||visible>.999)return original*visible;
  // Fill the hidden side of a rear shoe from the adjacent shoe's paint.
  // Restrict this extension to pixels that the nearer boot covered at rest.
  vec2 copyAt=src;
  copyAt.x+=(isLeft?1.:-1.)*(region.z-region.x-9.)*.46;
  vec4 fill=vec4(0.);
  if(bootRegion(copyAt)){
    float peer=leftMask(copyAt);
    fill=legPaint(copyAt)*(isLeft?1.-peer:peer)*original.a;
  }
  return mix(fill,original,visible);
}
vec4 over(vec4 front,vec4 back){return front+(1.-front.a)*back;}
void main(){
  vec2 p=vec2(mirrorView>.5?1.-screenUV.x:screenUV.x,1.-screenUV.y)*size;
  vec2 atlasUV=p/vec2(800.,-210.);
  atlasDx=dFdx(atlasUV);atlasDy=dFdy(atlasUV);
  vec4 rest=ink(p),result=rest;
  if(weight>.0001&&p.y>=region.w){
    bool profile=column==2.;
    vec4 fixedInk=bootRegion(p)?vec4(0.):rest;
    vec2 uv;
    if(hasBlade>.5&&bootRegion(p)&&swordUV(p,uv))fixedInk=patchInk(uv,1.);
    bool nearLeft=column<3.&&!profile;
    vec4 nearBoot=boot(p,nearLeft?phase:phase+3.14159265,nearLeft,false,profile);
    vec4 farBoot=boot(p,nearLeft?phase+3.14159265:phase,!nearLeft,true,profile);
    if(profile){
      // The hidden shoe emerges from the single authored side silhouette.
      farBoot*=smoothstep(0.,2.5,length(stepOffset(203.,phase)-stepOffset(203.,phase+3.14159265)));
      farBoot.rgb*=.89;
    }
    vec4 legs=over(nearBoot,farBoot);
    vec4 animated=over(fixedInk,legs);
    result=mix(rest,animated,smoothstep(0.,.14,weight));
  }
  if(result.a<.008)discard;
  gl_FragColor=vec4(result.rgb/max(result.a,.0001),result.a);
  #include <colorspace_fragment>
}`;

export async function createIllustratedTurn(profile){
  const canvas=await makeAtlas(profile,false,'creator');
  const tracks=profile.job==='Swordman'?swordTracks[profile.gender][0]:null;
  const patches=tracks?await new T.TextureLoader().loadAsync(new URL('./art/creator-turn/blade-'+profile.gender+'.png',import.meta.url).href):null;
  if(patches){
    patches.colorSpace=T.SRGBColorSpace;patches.generateMipmaps=false;patches.minFilter=T.LinearFilter;
  }
  let seams;
  try{seams=await new T.TextureLoader().loadAsync(new URL('./art/creator-boot-seams.png',import.meta.url).href);}
  catch(error){patches?.dispose();throw error;}
  seams.generateMipmaps=false;seams.minFilter=T.LinearFilter;
  const seamIndex=(Object.keys(bootBounds).indexOf(profile.job)*2+(profile.gender==='male'?1:0))*5;
  const portrait=new T.CanvasTexture(canvas);
  portrait.colorSpace=T.SRGBColorSpace;
  const uniforms={
    portrait:{value:portrait},bladePatches:{value:patches},hasBlade:{value:tracks?1:0},
    seamTable:{value:seams},seamIndex:{value:seamIndex},region:{value:new T.Vector4()},bladeTrack:{value:new T.Vector4()},
    column:{value:0},mirrorView:{value:0},weight:{value:0},phase:{value:0},
    travel:{value:new T.Vector2()},bodyShift:{value:new T.Vector2()}
  };
  const material=new T.ShaderMaterial({uniforms,transparent:true,depthWrite:false,fragmentShader,
    vertexShader:'varying vec2 screenUV;void main(){screenUV=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}'});
  const geometry=new T.PlaneGeometry(.74,.97),figure=new T.Group(),panel=new T.Mesh(geometry,material);
  figure.add(panel);
  const bounds=bootBounds[profile.job][profile.gender];
  figure.userData.pose=(angle,phase,weight)=>{
    const position=T.MathUtils.euclideanModulo(angle/(Math.PI/4),8);
    const facing=Math.round(position),view=facing%8,column=Math.min(view,8-view);
    const beat=(phase-Math.floor(phase))*Math.PI*2,side=Math.sin(column*Math.PI/4);
    const sway=.7*Math.sin(beat)*weight,rise=1.5*Math.sin(beat)**2*weight;
    uniforms.column.value=column;uniforms.mirrorView.value=view>4?1:0;
    uniforms.region.value.fromArray(bounds[column]);
    if(tracks)uniforms.bladeTrack.value.fromArray(tracks[column]);
    uniforms.phase.value=beat;uniforms.weight.value=weight;
    uniforms.travel.value.set(1.5+12.5*side,6.5+2.2*(1.-side));
    uniforms.bodyShift.value.set(-sway,rise);
    panel.rotation.y=(position-facing)*Math.PI/4;
    panel.position.set(.74*sway*(view>4?-1:1)/160,.97*(.5-11/504+rise/210),0);
  };
  figure.userData.release=()=>{geometry.dispose();material.dispose();portrait.dispose();seams.dispose();patches?.dispose();};
  return figure;
}
