import * as T from './vendor/three.module.min.js';

const opening=1.27, shoulder=1.72, rise=1.62, tau=Math.PI*2;
let artwork;

function archPoint(t,radius,riseHeight,z){
  if(t<0)return new T.Vector3(radius,(1+t)*shoulder,z);
  if(t>1)return new T.Vector3(-radius,(2-t)*shoulder,z);
  return new T.Vector3(radius*Math.cos(Math.PI*t),shoulder+riseHeight*Math.sin(Math.PI*t),z);
}

function arch(radius,riseHeight,z){
  const path=new T.CurvePath();
  const points=[archPoint(-1,radius,riseHeight,z)];
  for(let i=0;i<=40;i++)points.push(archPoint(i/40,radius,riseHeight,z));
  points.push(archPoint(2,radius,riseHeight,z));
  for(let i=1;i<points.length;i++)path.add(new T.LineCurve3(points[i-1],points[i]));
  return path;
}

function createArtwork(){
  // Bake a light direction into the patinated metal. The outdoor game uses unlit materials.
  const positions=[],colors=[],light=new T.Vector3(-.35,.8,.48).normalize();
  const p=new T.Vector3(),normal=new T.Vector3(),normalMatrix=new T.Matrix3(),hue=new T.Color();
  function stamp(shape,color,x=0,y=0,z=0,sx=1,sy=1,sz=1){
    const matrix=new T.Matrix4().makeScale(sx,sy,sz).setPosition(x,y,z);
    const {position,normal:sourceNormal}=shape.attributes;
    normalMatrix.getNormalMatrix(matrix);hue.set(color);
    for(let i=0,n=shape.index?.count??position.count;i<n;i++){
      const j=shape.index?shape.index.getX(i):i;
      p.fromBufferAttribute(position,j).applyMatrix4(matrix);
      normal.fromBufferAttribute(sourceNormal,j).applyNormalMatrix(normalMatrix);
      const value=.75+.27*Math.max(0,normal.dot(light));
      positions.push(p.x,p.y,p.z);
      colors.push(hue.r*value,hue.g*value,hue.b*value);
    }
    shape.dispose();
  }
  stamp(new T.TubeGeometry(arch(opening+.12,rise+.13,0),68,.119,9,false),'#395b68');
  for(const side of [-1,1]){
    stamp(new T.TubeGeometry(arch(opening+.13,rise+.15,side*.125),62,.047,7,false),'#c59862');
    const x=side*(opening+.12);
    stamp(new T.CylinderGeometry(.23,.30,.18,8),'#566c78',x,.10,0,1,1,1.16);
    stamp(new T.CylinderGeometry(.155,.22,.34,8),'#b38b5d',x,.34,0,1,1,1.06);
    for(const y of [.56,1.42,1.65]){
      stamp(new T.CylinderGeometry(.162,.171,.076,8),'#efcc82',x,y,0);
    }
  }
  // Rocker-set cut gems repeat on both faces of the gate.
  for(const i of [0,.20,.50,.80,1]){
    const at=archPoint(i,opening+.12,rise+.13,0),crown=i===.5;
    for(const side of [-1,1]){
      const gem=crown?.142:.083;
      stamp(new T.OctahedronGeometry(1),'#edd19b',at.x,at.y,side*.147,gem*1.35,gem*(crown?2.18:1.6),.077);
      stamp(new T.OctahedronGeometry(1),crown?'#a2fff1':'#63d3d9',at.x,at.y,side*.197,gem*.80,gem*(crown?1.52:1.12),.063);
    }
  }
  const geometry=new T.BufferGeometry();
  geometry.setAttribute('position',new T.Float32BufferAttribute(positions,3));
  geometry.setAttribute('color',new T.Float32BufferAttribute(colors,3));
  geometry.computeBoundingSphere();
  const lips=[-1,1].map(side=>new T.TubeGeometry(arch(opening+.012,rise+.016,.095*side),64,.037,7,false));
  const ground=document.createElement('canvas');ground.width=ground.height=192;
  const brush=ground.getContext('2d'),glow=brush.createRadialGradient(96,96,0,96,96,94);
  glow.addColorStop(0,'rgba(196,255,239,.90)');glow.addColorStop(.32,'rgba(104,241,238,.61)');
  glow.addColorStop(.64,'rgba(74,196,255,.24)');glow.addColorStop(1,'rgba(41,177,244,0)');
  brush.fillStyle=glow;brush.fillRect(0,0,192,192);
  const texture=new T.CanvasTexture(ground);texture.colorSpace=T.SRGBColorSpace;
  return {geometry,lips,frame:new T.MeshBasicMaterial({vertexColors:true}),neon:new T.MeshBasicMaterial({color:0xc9fff3}),
    spill:new T.MeshBasicMaterial({map:texture,transparent:true,opacity:.92,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-2}),
    floor:new T.PlaneGeometry(4.0,2.6),veil:new T.PlaneGeometry(opening*2,shoulder+rise,24,32)};
}

const veilVertex=`
  varying vec2 vUv;
  void main(){
    vUv=uv;vec3 p=position;
    vec2 bow=(uv-vec2(.5,.5))*2.;
    p.z-=.24*max(0.,1.-dot(bow,bow));
    gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
  }`;

const veilFragment=`
  varying vec2 vUv;
  uniform float clock;
  uniform float shoulderFraction;
  void main(){
    vec2 p=vec2(vUv.x*2.-1.,(vUv.y-.51)*1.85);
    float cap=max(0.,(vUv.y-shoulderFraction)/(1.-shoulderFraction));
    float edge=1.-length(vec2(p.x,cap));
    if(edge<0.)discard;
    float r=length(p),a=atan(p.y,p.x+.00001),t=clock*.42;
    // Three folded azimuthal bands curl inward at different depths.
    float bend=sin(a*3.-r*7.+t)*.62+sin(a*2.+r*9.-t*.7)*.42;
    float wave=cos(r*19.+a*3.+bend*1.55-t*1.24);
    float water=.5+.5*sin(a*2.+r*11.-t+bend);
    float filament=smoothstep(.82,.998,wave)*smoothstep(.06,.32,r);
    float lip=exp(-max(edge,0.)*17.);
    vec3 pigment=mix(vec3(.04,.20,.43),vec3(.04,.68,.70),water*.72+lip*.22);
    pigment+=vec3(.13,.32,.31)*filament+vec3(.23,.44,.35)*lip;
    pigment+=vec3(.13,.17,.35)*(1.-smoothstep(.08,.83,r));
    float alpha=.77+.08*water+.11*lip+.04*filament;
    float floorFade=smoothstep(0.,.065,vUv.y);
    gl_FragColor=vec4(pigment,alpha*floorFade*smoothstep(0.,.015,edge));
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }`;

export function createWarpPortal(){
  artwork??=createArtwork();
  const group=new T.Group();group.name='Wayfarer arch';
  group.add(new T.Mesh(artwork.geometry,artwork.frame));
  for(const lip of artwork.lips)group.add(new T.Mesh(lip,artwork.neon));
  const spill=new T.Mesh(artwork.floor,artwork.spill);
  spill.rotation.x=-Math.PI/2;spill.position.y=.095;
  group.add(spill);
  const clock={value:0},membrane=new T.ShaderMaterial({
    uniforms:{clock,shoulderFraction:{value:shoulder/(shoulder+rise)}},
    vertexShader:veilVertex,fragmentShader:veilFragment,side:T.DoubleSide,transparent:true,depthWrite:false
  });
  membrane.forceSinglePass=true;
  const doorway=new T.Mesh(artwork.veil,membrane);
  doorway.position.y=(shoulder+rise)/2;group.add(doorway);

  const count=19,points=new Float32Array(count*3),seeds=Array.from({length:count},(_,i)=>(i*.61803399)%1);
  const sparks=new T.BufferGeometry(),pointsAttribute=new T.BufferAttribute(points,3).setUsage(T.DynamicDrawUsage);
  sparks.setAttribute('position',pointsAttribute);
  sparks.boundingSphere=new T.Sphere(new T.Vector3(0,1.8,0),2.75);
  const dust=new T.Points(sparks,new T.ShaderMaterial({
    transparent:true,depthWrite:false,
    vertexShader:`void main(){vec4 eye=modelViewMatrix*vec4(position,1.);
      gl_Position=projectionMatrix*eye;gl_PointSize=clamp(57./max(1.,-eye.z),1.2,5.3);}`,
    fragmentShader:`void main(){vec2 p=abs(gl_PointCoord*2.-1.);float a=max(0.,1.-p.x-p.y);
      gl_FragColor=vec4(.69,1.,.94,a*.94);
      #include <colorspace_fragment>
    }`
  }));
  group.add(dust);
  const reduced=globalThis.matchMedia?.('(prefers-reduced-motion: reduce)');
  function tick(time){
    const t=reduced?.matches?0:time;
    if(t===clock.value&&pointsAttribute.version>0)return;
    clock.value=t;
    for(let i=0;i<count;i++){
      const cycle=(seeds[i]+t*(.12+.028*(i%3)))%1,angle=(cycle*1.13+seeds[i])*tau;
      points[i*3]=Math.cos(angle)*(1.09+.27*seeds[i]);
      points[i*3+1]=.09+cycle*(shoulder+rise-.12);
      points[i*3+2]=Math.sin(angle)*(.26+.11*seeds[i]);
    }
    pointsAttribute.needsUpdate=true;
  }
  tick(0);
  return {group,tick};
}
