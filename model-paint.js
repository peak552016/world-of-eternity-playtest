// Multi-view projective paint on a closed mesh. Adjacent paintings share registered
// image features, so eyes, hat ornaments and sleeves travel between source views.
export const vertexShader = `
varying vec3 surface;
varying vec3 facing;
flat varying float orbit;
void main(){
  surface=position;
  facing=normal;
  // The third matrix row is the orthographic view direction in model space.
  vec2 observer=vec2(-modelViewMatrix[0].z,modelViewMatrix[2].z);
  orbit=abs(observer.x)<.0000001 ? (observer.y>=0.?0.:4.) : mod(atan(observer.x,observer.y)/.78539816339745+8.,8.);
  gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
}`;

export const fragmentShader = `
uniform sampler2D art;
uniform sampler2D registration;
varying vec3 surface;
varying vec3 facing;
flat varying float orbit;
const vec2 cell=vec2(384.,504.);
const float stepAngle=.78539816339745;
vec2 projectView(float view){
  float angle=view*stepAngle;
  return vec2(192.+dot(vec2(cos(angle),sin(angle)),surface.xz),493.-surface.y);
}
vec4 inkAt(float view,vec2 p){
  float page=view<=4.?view:8.-view;
  if(view>4.)p.x=384.-p.x;
  vec2 uv=clamp(p/cell,vec2(.0025),vec2(.9975));
  return textureLod(art,vec2((page+uv.x)/5.,1.-uv.y),0.);
}
vec3 flowAt(float view,float back,vec2 p){
  vec2 uv=clamp(p/cell,vec2(.004),vec2(.996));
  vec3 raw=texture2D(registration,vec2((view+uv.x)/8.,1.-(back+uv.y)/2.)).rgb;
  return vec3(raw.rg*255.-128.,raw.b);
}
vec2 warped(float view,float back,vec2 home,vec2 away,float fraction,out float confidence){
  vec2 q=home;
  // Invert p + t*flow(p) against the interpolated model reprojection. Constrain
  // disocclusions, where no one-to-one mapping between the two paintings exists.
  for(int i=0;i<3;i++){
    vec3 f=flowAt(view,back,q);
    vec2 residual=clamp(away-home-f.xy,vec2(-34.,-14.),vec2(34.,14.));
    vec2 target=home+fraction*residual*mix(.25,1.,f.z);
    q=mix(q,target,.72);
  }
  confidence=flowAt(view,back,q).z;
  return q;
}
vec4 edgeInk(float view,vec2 p){
  vec4 best=inkAt(view,p);
  if(best.a>.85)return best;
  // Rare silhouette disagreement on accessories: pull color from the closest
  // painted edge, keeping the geometry opaque without black transparent texels.
  for(int i=1;i<=3;i++){
    float d=float(i*i)*1.7;
    vec4 v=inkAt(view,p+vec2(d,0.)); if(v.a>best.a)best=v;
    v=inkAt(view,p-vec2(d,0.)); if(v.a>best.a)best=v;
    v=inkAt(view,p+vec2(0.,d)); if(v.a>best.a)best=v;
    v=inkAt(view,p-vec2(0.,d)); if(v.a>best.a)best=v;
    if(best.a>.85)break;
  }
  return best;
}
void main(){
  float sector=orbit;
  float a=floor(sector),b=mod(a+1.,8.),t=fract(sector);
  vec2 pa=projectView(a),pb=projectView(b);
  if(t<.00001||t>.99999){
    float k=t<.5?a:b;
    vec4 ink=edgeInk(k,projectView(k));
    vec3 color=ink.a>.05?ink.rgb:vec3(.10,.070,.055);
    gl_FragColor=vec4(color,1.);
    #include <colorspace_fragment>
    return;
  }
  float ca,cb;
  vec2 qa=warped(a,0.,pa,pb,t,ca), qb=warped(b,1.,pb,pa,1.-t,cb);
  vec4 A=inkAt(a,qa),B=inkAt(b,qb);
  if(A.a<.15 && B.a<.15){ A=edgeInk(a,pa); B=edgeInk(b,pb); }
  // Both blends are continuous. Local deghosting shortens crossfades when ink
  // disagrees; registered areas can transition across the entire angular sector.
  float mismatch=smoothstep(.08,.52,length(A.rgb-B.rgb));
  float reliability=sqrt(max(0.,ca*cb));
  float sharp=mismatch*(1.-.55*reliability);
  float blend=mix(smoothstep(.03,.97,t),smoothstep(.30,.70,t),sharp);
  float wa=(1.-blend)*A.a*A.a*(.55+.45*ca);
  float wb=blend*B.a*B.a*(.55+.45*cb);
  if(wa+wb<.001){wa=A.a;wb=B.a;}
  vec3 pigment=(wa+wb>.001)?(wa*A.rgb+wb*B.rgb)/(wa+wb):vec3(.10,.070,.055);
  float form=.97+.045*max(0.,dot(normalize(facing),normalize(vec3(-.35,.65,.65))));
  gl_FragColor=vec4(pigment*form,1.);
  #include <colorspace_fragment>
}`;
