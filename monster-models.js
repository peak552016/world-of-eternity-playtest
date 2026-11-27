import * as T from './vendor/three.module.min.js';

const PI=Math.PI,TAU=2*PI,white=0xffffff;
const textures=new Map(),templates=new Map();
const light=new T.Vector3(-.42,.89,.38).normalize();
const vector=p=>new T.Vector3(...p);

// A rigid part, such as a foot or a beetle wing, uses one atlas draw for all its surfaces.
// Each species shares the authored geometry and texture across its live instances.
class PaintedPart {
  constructor(group){
    this.group=group;this.positions=[];this.normals=[];this.colors=[];this.uv=[];this.index=[];this.spineWeights=[];
  }
  vertex(p,n,u,v,tile,tint,weight=0){
    const color=new T.Color(tint);
    const lambert=.68+.32*Math.max(0,light.dot(n));
    color.multiplyScalar(lambert);
    this.positions.push(p.x,p.y,p.z);this.normals.push(n.x,n.y,n.z);this.colors.push(color.r,color.g,color.b);
    this.uv.push((tile%4+.006+.988*u)/4,1-(Math.floor(tile/4)+.006+.988*v)/2);
    this.spineWeights.push(weight);
    return this.positions.length/3-1;
  }
  grid(cols,rows,sample,tile,tint=white){
    const base=this.positions.length/3;
    for(let j=0;j<=rows;j++)for(let i=0;i<=cols;i++){
      const u=i/cols,v=j/rows,{p,n,w}=sample(u,v);
      this.vertex(p,n,u,v,tile,tint,w);
      if(!j||!i)continue;
      const d=base+j*(cols+1)+i,b=d-cols-1;
      this.index.push(b-1,d-1,b,b,d-1,d);
    }
  }
  ell(center,radii,tile,tint=white,shape=null){
    const [cx,cy,cz]=center,[rx,ry,rz]=radii;
    const small=Math.max(...radii)<.188;
    this.grid(small?12:20,small?7:13,(u,v)=>{
      const a=(u-.5)*TAU,b=v*PI,s=Math.sin(b);
      const n=new T.Vector3(s*Math.sin(a),Math.cos(b),s*Math.cos(a));
      const p=new T.Vector3(cx+rx*n.x,cy+ry*n.y,cz+rz*n.z);
      if(shape)shape(p,n);
      return {p,n:new T.Vector3(n.x/rx,n.y/ry,n.z/rz).normalize()};
    },tile,tint);
  }
  tube(path,radii,tile,tint=white,steps=14,faces=8,spine=false){
    const curve=new T.CatmullRomCurve3(path.map(vector)),frames=curve.computeFrenetFrames(steps,false);
    const rings=[];
    let previous=null;
    for(let j=0;j<=steps;j++){
      const t=j/steps,rad=t*(radii.length-1),k=Math.min(Math.floor(rad),radii.length-2);
      const tangent=curve.getTangentAt(t).normalize();
      // Keep the first arc of a serpent's belly ventral as it curls up the upright neck.
      let belly=spine?new T.Vector3(0,-1,t*t*1.6):frames.normals[j].clone();
      belly.addScaledVector(tangent,-belly.dot(tangent));
      if(belly.lengthSq()<.002)belly=previous?previous.clone():frames.normals[j].clone();
      belly.normalize();if(previous&&belly.dot(previous)<0)belly.negate();
      previous=belly;
      rings.push({c:curve.getPointAt(t),x:belly,y:new T.Vector3().crossVectors(tangent,belly).normalize(),
        r:T.MathUtils.lerp(radii[k],radii[k+1],rad-k),t});
    }
    const addBand=(first,len)=>{
      this.grid(faces,len,(u,v)=>{
        const ring=rings[first+Math.round(v*len)],a=u*TAU;
        const n=ring.x.clone().multiplyScalar(Math.cos(a)).addScaledVector(ring.y,Math.sin(a));
        return {p:ring.c.clone().addScaledVector(n,ring.r),n,w:spine?ring.t:0};
      },tile,tint);
    };
    if(spine){for(let j=0;j<steps;j+=12)addBand(j,Math.min(12,steps-j));}
    else addBand(0,steps);
  }
  leaf(length,width,path,tile=2,tint=white,yaw=0){
    const ca=Math.cos(yaw),sa=Math.sin(yaw);
    // A convex, double-sided blade bends gradually towards its tapered tip.
    this.grid(8,15,(u,v)=>{
      const s=2*u-1,span=Math.pow(Math.max(.00025,Math.sin(v*PI)),.68)*width;
      const mid=path(v),bow=span*(1-s*s)*.25;
      const p=new T.Vector3(mid[0]+s*span*ca+v*length*sa,mid[1]+bow,mid[2]+v*length*ca-s*span*sa);
      const along=.17*Math.cos(v*PI);
      const n=new T.Vector3(s*.48*ca+along*sa,1,along*ca-s*.48*sa).normalize();
      return {p,n};
    },tile,tint);
  }
  finish(){
    const g=new T.BufferGeometry();
    g.setAttribute('position',new T.Float32BufferAttribute(this.positions,3));
    g.setAttribute('normal',new T.Float32BufferAttribute(this.normals,3));
    g.setAttribute('color',new T.Float32BufferAttribute(this.colors,3));
    g.setAttribute('uv',new T.Float32BufferAttribute(this.uv,2));g.setIndex(this.index);
    if(this.spineWeights.some(Boolean)){
      const bends=[[],[],[]];
      for(const t of this.spineWeights){
        const neck=T.MathUtils.smoothstep(t,.61,1),tail=1-T.MathUtils.smoothstep(t,.0,.46);
        bends[0].push(neck*.09+tail*.075,0,0);
        bends[1].push(tail*.065*Math.cos(t*TAU*1.8),0,tail*.075);
        bends[2].push(0,-neck*.17,neck*.30);
      }
      g.morphTargetsRelative=true;
      g.morphAttributes.position=bends.map(values=>new T.Float32BufferAttribute(values,3));
    }
    g.computeBoundingSphere();
    const mesh=new T.Mesh(g);mesh.name=this.group.name+' surface';
    this.group.add(mesh);
  }
}

function skeleton(){
  const root=new T.Group(),parts=[];
  function part(name,parent,x=0,y=0,z=0){
    const joint=new T.Group();joint.name=name;joint.position.set(x,y,z);parent.add(joint);
    const paint=new PaintedPart(joint);parts.push(paint);return paint;
  }
  const body=part('torso',root);
  return {root,body,part,finish(){for(const p of parts)if(p.positions.length)p.finish();return root;}};
}

function poring(){
  const rig=skeleton(),body=rig.body;
  body.ell([0,.53,0],[.53,.52,.46],0,white,(p,n)=>{p.x*=1-.17*n.y;p.z*=1-.15*n.y;});
  const cap=rig.part('leaf mantle',body.group,0,.89,-.015);
  cap.grid(11,21,(u,v)=>{
    const s=u*2-1,spread=Math.pow(Math.max(.0001,Math.sin(v*PI)),.72);
    const x=-.61+1.19*v,mid=.09+.15*Math.sin(v*PI)-.27*Math.pow(1-v,3)+.25*Math.pow(v,7);
    const z=s*.49*spread-.10*v;
    const y=mid-s*s*.21*spread+.032*Math.sin(v*Math.PI*5)*s;
    return {p:new T.Vector3(x,y,z),n:new T.Vector3(-.23,1,s*.78).normalize()};
  },2);
  cap.ell([-.07,.204,-.079],[.092,.033,.076],3,0xca9e5c);
  cap.ell([-.07,.223,-.079],[.075,.038,.060],3,0xffe9a1);
  cap.ell([-.087,.251,-.052],[.022,.006,.012],6,0xfff1bf);
  for(const s of [-1,1]){
    const foot=rig.part('foot'+s,body.group,s*.28,.092,.05);
    foot.ell([s*.026,0,.047],[.146,.092,.215],7,0xb9f7ed);
    body.ell([s*.441,.38,.168],[.062,.039,.048],7,0xeaffeb);
  }
  return rig.finish();
}

function fabre(){
  const rig=skeleton(),back=rig.body;
  for(let j=0;j<5;j++){
    const fraction=j/4,size=.15+j*.022,cy=.24+.22*fraction*fraction,z=-.69+j*.244;
    const ring=rig.part('segment'+j,back.group,0,cy,z);
    ring.ell([0,0,0],[size*1.19,size*1.16,size*1.18],1);
    ring.ell([0,-size*.32,.035],[size*.88,size*.73,size*1.02],6,0xf2d29a);
    for(const s of [-1,1]){
      const foot=rig.part('leg'+j+':'+s,ring.group,s*size*.70,-cy+.068,.016);
      const upper=cy-size*.47-.068;
      foot.tube([[-s*.013,upper,-.023],[s*.013,upper*.55,-.006],[0,.012,.016]],[.059,.044,.043],1,0xe6c488,6,6);
      foot.ell([0,-.009,.025],[.080,.058,.094],4,0xffc682);
    }
  }
  const head=rig.part('head',back.group,0,.79,.48);
  head.ell([0,0,0],[.319,.326,.29],0);
  head.ell([0,-.243,-.059],[.266,.144,.211],6,0xe6c790);
  for(const s of [-1,1]){
    head.tube([[s*.192,.206,-.024],[s*.274,.258,-.047],[s*.293,.350,-.067],[s*.26,.398,-.075],[s*.20,.419,-.07]],
      [.085,.082,.058,.031,.005],4,0xf2bf86,12);
    head.tube([[s*.225,-.135,.091],[s*.287,-.15,.075],[s*.312,-.184,.055]],[.086,.058,.002],2);
    for(let j=0;j<3;j++){
      const x=s*(.05+j*.074),y=.255-j*.024;
      head.leaf(.178-j*.017,.081,v=>[x+s*v*.037,y+.078*Math.sin(v*PI)-v*.025,.015],2,white,s*(.33+j*.46));
    }
  }
  return rig.finish();
}

function rocker(){
  const rig=skeleton(),body=rig.body;
  body.ell([0,.47,-.16],[.26,.255,.57],1);
  body.ell([0,.57,.21],[.282,.251,.268],1,0xe3d99c);
  const head=rig.part('head',body.group,0,.721,.47);
  head.ell([0,0,0],[.275,.223,.214],0);
  for(const s of [-1,1]){
    const wing=rig.part('wing'+s,body.group,s*.112,.626,.23);
    wing.leaf(-.99,.159,v=>[s*(.066+.072*v),.116*Math.sin(v*PI)-.163*v,0],2);
    head.tube([[s*.092,.172,.015],[s*.127,.344,.05],[s*.22,.504,.169],[s*.353,.563,.326],[s*.449,.521,.462]],
      [.025,.019,.014,.009,.003],5,0xddc47a,18,6);
    head.tube([[s*.18,.015,-.09],[s*.258,.067,-.092],[s*.284,.111,-.113]],
      [.069,.048,.003],3,0xc6ad70,8);
    head.tube([[s*.09,-.103,.145],[s*.056,-.168,.199],[s*.015,-.163,.207]],[.036,.025,.003],3,0xe5c377,7);
    for(let j=0;j<3;j++){
      const rear=j===2,startZ=.30-j*.28,leg=rig.part('leg'+j+':'+s,body.group,s*.190,.50,startZ);
      const knee=rear?[s*.235,.313,-.27]:[s*(.16+j*.05),-.104,.075-j*.10];
      const ankle=rear?[s*.46,-.426,-.492]:[s*(.29+j*.061),-.442,.19-j*.18];
      leg.tube([[0,0,0],knee,ankle,[ankle[0]+s*.069,-.48,ankle[2]+.077],[ankle[0]+s*.126,-.483,ankle[2]+.095]],
        [rear?.103:.053,rear?.095:.047,.024,.020,.003],5,0xd6c089,18);
      if(rear)leg.tube([[s*.043,.06,-.05],[s*.12,.20,-.145],[s*.211,.27,-.24]],
        [.046,.071,.046],2,0xd2cf76,10);
    }
  }
  return rig.finish();
}
function snake(){
  const rig=skeleton(),body=rig.body;
  body.tube([[-.74,.064,-.59],[-.49,.085,-.705],[-.14,.111,-.71],[.465,.16,-.38],
    [.555,.184,.147],[.22,.20,.468],[-.32,.196,.409],[-.52,.204,.025],[-.348,.298,-.269],
    [.025,.432,-.262],[.202,.653,-.13],[.118,.909,.015],[-.035,1.11,.083],[0,1.186,.192]],
    [.012,.063,.099,.144,.164,.166,.158,.15,.145,.14,.132,.121,.113,.118],1,white,72,14,true);
  const head=rig.part('head',body.group,0,1.18,.222);
  head.ell([0,0,.072],[.238,.158,.252],0,white,(p,n)=>{p.x*=1-.23*n.z;p.y-=.024*n.z;});
  head.ell([0,-.078,.174],[.145,.051,.128],6,0xe6b882);
  for(const s of [-1,1]){
    head.tube([[s*.083,.094,-.014],[s*.108,.149,-.078],[s*.143,.205,-.099]],
      [.071,.049,.003],7,0xf3c382,7);
    head.tube([[s*.13,.04,.10],[s*.19,.097,.04],[s*.204,.132,-.019]],[.050,.034,.003],7,0xf1bd86,8);
  }
  const tongue=rig.part('tongue',head.group,0,-.056,.271);
  tongue.tube([[0,0,0],[0,-.018,.092],[.013,-.014,.151]],[.014,.012,.009],6,0x9b4864,6,6);
  for(const s of [-1,1])tongue.tube([[.011,-.014,.135],[s*.020,-.011,.181],[s*.042,-.028,.211]],[.010,.007,.001],6,0xa45365,6,6);
  return rig.finish();
}

const speciesBook={
  PORING:{build:poring,height:1.32},FABRE:{build:fabre,height:1.23},
  ROCKER:{build:rocker,height:1.33},SNAKE:{build:snake,height:1.41}
};
export function createMonsterModel(species){
  if(!Object.hasOwn(speciesBook,species))throw new Error('No monster mesh registered for '+species);
  const design=speciesBook[species];
  if(!templates.has(species))templates.set(species,design.build());
  if(!textures.has(species)){
    const url=new URL('./art/monsters/'+species+'-skin.webp',import.meta.url);
    const texture=new T.TextureLoader().load(url.href);texture.colorSpace=T.SRGBColorSpace;
    texture.anisotropy=2;textures.set(species,texture);
  }
  const group=templates.get(species).clone(true),joints={};
  const material=new T.MeshBasicMaterial({map:textures.get(species),vertexColors:true,side:T.DoubleSide});
  material.onBeforeCompile=shader=>{
    shader.vertexShader=shader.vertexShader.replace('void main() {','varying float paintFacing;\nvoid main() {')
      .replace('#include <project_vertex>','#include <project_vertex>\npaintFacing=abs(dot(normalize(normalMatrix*normal),normalize(-mvPosition.xyz)));');
    shader.fragmentShader=shader.fragmentShader.replace('void main() {','varying float paintFacing;\nvoid main() {')
      .replace('#include <opaque_fragment>','outgoingLight*=mix(.49,1.,smoothstep(.03,.62,paintFacing));\n#include <opaque_fragment>');
  };
  group.traverse(node=>{if(node.isMesh)node.material=material;joints[node.name]=node;});
  group.name=species+' world model';group.userData.species=species;group.userData.height=design.height;
  let time=0,energy=0,stagger=0,deadBlend=0,offset=null;
  const torso=joints.torso,bodySurface=joints['torso surface'];
  function tick(dt,motion={}){
    const elapsed=T.MathUtils.clamp(dt,0,.10);
    if(offset===null)offset=Number.isFinite(motion.phase)?motion.phase:0;
    const moving=Number(motion.moving)||0,wind=T.MathUtils.clamp(Number(motion.windup)||0,0,1);
    const swing=T.MathUtils.clamp(Number(motion.strike)||0,0,1);
    const hit=T.MathUtils.clamp(Number(motion.hit)||0,0,1);
    energy=T.MathUtils.damp(energy,Math.min(1,moving),8,elapsed);
    stagger=Math.max(hit,stagger*Math.exp(-elapsed*10));
    deadBlend=T.MathUtils.damp(deadBlend,motion.dead?1:0,8,elapsed);
    time+=elapsed*(2.5+energy*5);
    const phase=time+offset,sin=Math.sin(phase),cos=Math.cos(phase),bounce=(sin*.5+.5);
    const pulse=.015*sin,step=Number(energy);
    torso.rotation.z=stagger*.085+deadBlend*.70;
    torso.position.z=-wind*.065+swing*.14;
    torso.scale.set(1,1-deadBlend*.53,1);
    material.color.setRGB(1,1-stagger*.42,1-stagger*.52);
    if(species==='PORING'){
      const hop=Math.pow(Math.max(0,sin),.85)*step;
      torso.position.y=hop*.16;
      const squash=pulse+(step*.055*(1-hop)-hop*.045)+wind*.13-stagger*.07;
      torso.scale.set(1+squash,Math.max(.3,1-squash-deadBlend*.50),1+squash*.72);
      joints['leaf mantle'].rotation.z=.041*cos+.085*step*Math.sin(phase-.45)-wind*.12;
      for(const s of [-1,1])joints['foot'+s].rotation.x=step*(-.27*s*cos-.10);
    }else if(species==='FABRE'){
      torso.rotation.x=-.12*wind+.14*swing;
      for(let j=0;j<5;j++){
        const wave=Math.sin(phase-j*.82);
        const segment=joints['segment'+j];const f=j/4;
        segment.position.y=.24+.22*f*f+(wave*.5+.5)*(.013+.085*step);
        segment.rotation.z=wave*(.016+.065*step);
        for(const s of [-1,1])joints['leg'+j+':'+s].rotation.x=(s*wave*.45-.12)*step;
      }
      joints.head.rotation.x=.04*cos-.27*wind+.30*swing;
      joints.head.position.y=.79+.022*Math.sin(phase-2)+step*.028*bounce;
    }else if(species==='ROCKER'){
      torso.position.y=.07*step*bounce;
      torso.rotation.x=-.16*wind+.20*swing;
      joints.head.rotation.x=pulse+.17*swing;
      for(const s of [-1,1]){
        joints['wing'+s].rotation.z=s*(.045+.020*cos+wind*.50+swing*.31+step*.07*bounce);
        for(let j=0;j<3;j++){
          const stroke=Math.sin(phase+s*1.57+j*2.23);
          const leg=joints['leg'+j+':'+s];
          leg.rotation.x=step*.30*stroke+(j===2?wind*.28-swing*.38:-wind*.16+swing*.21);
        }
      }
    }else{
      const bend=Math.sin(phase*.79)*(.20+.80*step),flick=Math.sin(phase*1.15)*(.31+.69*step);
      const thrust=swing-wind*.48;
      bodySurface.morphTargetInfluences[0]=bend;
      bodySurface.morphTargetInfluences[1]=flick;
      bodySurface.morphTargetInfluences[2]=thrust;
      joints.head.position.set(bend*.09,1.18-thrust*.17,.222+thrust*.30);
      joints.head.rotation.y=.14*bend;joints.head.rotation.x=-.13*wind+.11*swing;
      joints.tongue.scale.z=.28+.72*Math.pow(.5+.5*Math.sin(phase*1.82),4);
    }
  }
  return {group,height:design.height,tick,dispose(){group.removeFromParent();material.dispose();}};
}
