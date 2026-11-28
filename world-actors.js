import * as T from './vendor/three.module.min.js';
import {makeAtlas,getTurntableRegions} from './appearance.js';
import {buildPaintedVolume} from './painted-volume.js';
import {looks} from './jobs.js';
import {createHead,chinRow,wearsHeadwear,paintHeadwear} from './character-head.js';
import {createCC0Actor,hasRecipe,renderPortrait} from './cc0-actors.js';

import {isTripoSwordman,createTripoSwordman} from './tripo-swordman.js';

// Pilot switch for owner review: ?actors=cc0 uses the adapted CC0 models where a recipe exists.
const actorSet=new URLSearchParams(globalThis.location?.search||'').get('actors')==='cc0'?'cc0':'painted';

const residentLooks={
  keeper:{job:'Merchant',gender:'female',hair:0,skin:0,eyes:0,lips:0,height:1.87,offset:.31},
  trainer:{job:'Swordman',gender:'male',hair:2,skin:1,eyes:0,lips:0,height:2.04,offset:1.75},
  outfitter:{job:'Novice',gender:'female',hair:1,skin:0,eyes:2,lips:1,height:1.88,offset:3.67}
};
const shared=new Map(), TAU=2*Math.PI;
const clamp=T.MathUtils.clamp, smooth=T.MathUtils.smoothstep;

// Bind positions in fractions of the full standing figure, aligned with +Z forward.
const joints=[
  ['hips',-1,0,.34,0],['chest',0,0,.49,0],['head',1,0,.665,0],
  ['rightArm',1,-.105,.615,0],['rightElbow',3,-.152,.49,.008],['rightHand',4,-.178,.395,.018],
  ['leftArm',1,.105,.615,0],['leftElbow',6,.152,.49,.008],['leftHand',7,.178,.395,.018],
  ['rightThigh',0,-.066,.33,0],['rightShin',9,-.068,.17,0],['rightBoot',10,-.07,.064,.012],
  ['leftThigh',0,.066,.33,0],['leftShin',12,.068,.17,0],['leftBoot',13,.07,.064,.012]
];

function makeRig(){
  const bones=joints.map(([name])=>{const bone=new T.Bone();bone.name=name;return bone;});
  joints.forEach(([,parent,x,y,z],i)=>{
    const ref=parent<0?[0,0,0,0,0]:joints[parent];
    bones[i].position.set(x-ref[2],y-ref[3],z-ref[4]);
    if(parent>=0)bones[parent].add(bones[i]);
  });
  return bones;
}

function bindWeights(position,job){
  const index=[],weight=[],slots=new Float32Array(joints.length);
  for(let i=0;i<position.count;i++){
    slots.fill(0);
    const x=position.getX(i),y=position.getY(i),across=Math.abs(x);
    const hand=x<0?3:6,leg=x<0?9:12;
    const handRegion=smooth(across,.109,.174)*(1-smooth(y,.604,.699))*smooth(y,.308,.411);
    // Outlying equipment is rigidly led by its hand, even below the cuff.
    const lowerGear=smooth(across,.152,.218)*(1-smooth(y,.385,.53));
    const raisedGear=(job==='Mage'||job==='Archer'||job==='Acolyte')?
      smooth(across,.178,.26)*smooth(y,.51,.66):0;
    const arm=Math.max(handRegion,lowerGear,raisedGear);
    const rigid=Math.max(lowerGear,raisedGear);
    const cuff=Math.max(rigid,1-smooth(y,.386,.462)),shoulder=smooth(y,.465,.56);
    slots[hand+2]=arm*cuff;
    slots[hand+1]=arm*(1-cuff)*(1-shoulder);
    slots[hand]=arm*(1-cuff)*shoulder;
    const legPart=(1-arm)*(1-smooth(y,.282,.407));
    const toe=1-smooth(y,.055,.13),thigh=smooth(y,.145,.225);
    slots[leg+2]=legPart*toe;
    slots[leg+1]=legPart*(1-toe)*(1-thigh);
    slots[leg]=legPart*(1-toe)*thigh;
    const core=Math.max(0,1-legPart-arm),neck=smooth(y,.625,.705),ribs=smooth(y,.375,.51);
    slots[2]=core*neck;slots[1]=core*(1-neck)*ribs;slots[0]=core*(1-neck)*(1-ribs);
    const first=weight.length;
    let total=0;
    for(let k=0;k<4;k++){
      let chosen=0;
      for(let j=1;j<slots.length;j++)if(slots[j]>slots[chosen])chosen=j;
      index.push(chosen);weight.push(slots[chosen]);total+=slots[chosen];slots[chosen]=0;
    }
    for(let k=0;k<4;k++)weight[first+k]/=total;
  }
  return {indices:new T.Uint16BufferAttribute(index,4),weights:new T.Float32BufferAttribute(weight,4)};
}

// Source triangles were baked for a close-up. Cluster nearby samples on the same
// UV chart: a walkable hero occupies tens of screen pixels on a landscape phone.
function compactGeometry(original,profile){
  const job=profile.job,neck=wearsHeadwear(job)?Infinity:493-chinRow(profile);
  const p=original.attributes.position,uv=original.attributes.uv,box=original.boundingBox;
  const inverse=1/(box.max.y-box.min.y),groups=new Map(),points=[],tex=[],count=[],source=new Uint32Array(p.count);
  for(let i=0;i<p.count;i++){
    const x=p.getX(i)*inverse,y=(p.getY(i)-box.min.y)*inverse,z=p.getZ(i)*inverse;
    const u=uv.getX(i),v=uv.getY(i);
    const chart=Math.min(4,Math.floor(u*5)),gx=Math.round(x*56)+128,gy=Math.round(y*56)+8,gz=Math.round(z*56)+128;
    const key=((((chart*256+gx)*128+gy)*256+gz)*1024)+Math.floor((u*5-chart)*30)*32+Math.floor(v*30);
    let j=groups.get(key);
    if(j===undefined){
      j=count.length;groups.set(key,j);points.push(0,0,0);tex.push(0,0);count.push(0);
    }
    source[i]=j;count[j]++;points[3*j]+=x;points[3*j+1]+=y;points[3*j+2]+=z;tex[2*j]+=u;tex[2*j+1]+=v;
  }
  for(let i=0;i<count.length;i++){
    for(let j=0;j<3;j++)points[3*i+j]/=count[i];
    tex[2*i]/=count[i];tex[2*i+1]/=count[i];
  }
  const tri=[],index=original.index.array;
  for(let k=0;k<index.length;k+=3){
    const ia=index[k],ib=index[k+1],ic=index[k+2];
    if((p.getY(ia)+p.getY(ib)+p.getY(ic))/3>neck){
      // The Archer's bow extends alongside the head in the source volume.
      const gear=job==='Archer'&&Math.abs(p.getX(ia)+p.getX(ib)+p.getX(ic))/3>104;
      if(!gear)continue;
    }
    const a=source[ia],b=source[ib],c=source[ic];
    if(a!==b&&b!==c&&a!==c)tri.push(a,b,c);
  }
  const geometry=new T.BufferGeometry();
  const positions=new T.Float32BufferAttribute(points,3),skin=bindWeights(positions,job);
  geometry.setAttribute('position',positions);
  geometry.setAttribute('uv',new T.Float32BufferAttribute(tex,2));
  geometry.setAttribute('skinIndex',skin.indices);geometry.setAttribute('skinWeight',skin.weights);
  geometry.setIndex(tri);geometry.computeBoundingBox();geometry.computeBoundingSphere();
  return geometry;
}

function residentDetails(role,rig,geometry){
  // Fitted pins and tools share one draw call. Sample the painted shell before
  // attaching the small mesh so it sits on the coat, even on different bodies.
  const src=geometry.attributes.position,vertices=[],colors=[];
  function surface(x,y){
    let z=0;
    for(let i=0;i<src.count;i++){
      const dx=x-src.getX(i),dy=y-src.getY(i),gap=Math.hypot(dx,dy);
      if(gap<.022)z=Math.max(z,src.getZ(i));
    }
    return z+.004;
  }
  const gold=0xe0b265,ink=0x72513d,steel=0xc9d4ce,silk=0x386e74,coral=0xb86751;
  const light=new T.Vector3(-.35,.75,.56).normalize(),color=new T.Color(),normal=new T.Vector3(),point=new T.Vector3();
  function part(piece,x,y,z,rx,ry,rz,tint){
    piece.rotateX(rx);piece.rotateY(ry);piece.rotateZ(rz);piece.translate(x,y,z);
    const p=piece.attributes.position,n=piece.attributes.normal,idx=piece.index;
    for(let k=0;k<(idx?idx.count:p.count);k++){
      const j=idx?idx.getX(k):k;
      point.fromBufferAttribute(p,j);normal.fromBufferAttribute(n,j);
      vertices.push(point.x,point.y,point.z);
      color.setHex(tint).multiplyScalar(.70+.37*Math.max(0,normal.dot(light)));colors.push(color.r,color.g,color.b);
    }
    piece.dispose();
  }
  const ring=(x,y,z,r,t,tint)=>part(new T.TorusGeometry(r,t,6,14),x,y,z,0,0,0,tint);
  const strip=(x,y,z,width,height,roll,tint)=>part(new T.BoxGeometry(width,height,.004),x,y,z,0,0,roll,tint);
  let anchor;
  if(role==='trainer'){
    anchor=1;
    const x=.073,y=.55,z=surface(x,y);
    strip(x,y,z,.074,.057,-.20,0x6f4645);
    for(let i=0;i<2;i++)strip(x,y+.012-i*.025,z+.006,.060,.006,-.20,gold);
    part(new T.OctahedronGeometry(.010),x-.019,y+.022,z+.013,0,0,0,steel);
  }else if(role==='keeper'){
    anchor=0;
    const x=.095,y=.367,z=surface(x,y);
    ring(x,y+.023,z,.017,.004,gold);
    part(new T.LatheGeometry([new T.Vector2(.005,0),new T.Vector2(.009,.003),new T.Vector2(.010,.015),new T.Vector2(.019,.032),new T.Vector2(.03,.045),new T.Vector2(.032,.052)],16),x,y+.003,z,0,0,Math.PI,gold);
    part(new T.SphereGeometry(.009,8,6),x,y-.052,z,0,0,0,ink);
    ring(x-.033,y,z-.004,.013,.003,steel);
    strip(x-.034,y-.026,z-.004,.006,.039,-.08,steel);strip(x-.026,y-.045,z-.004,.018,.006,0,steel);
  }else{
    anchor=0;
    const x=-.091,y=.351,z=surface(x,y);
    strip(x,y,z,.086,.067,-.10,silk);
    for(let i=0;i<2;i++)ring(x-.025+i*.031,y+.018,z+.009,.012,.004,gold);
    strip(x-.004,y-.014,z+.006,.007,.061,.38,steel);strip(x-.018,y-.013,z+.009,.007,.061,-.32,steel);
    part(new T.CylinderGeometry(.012,.012,.055,10),x+.032,y,z+.013,0,0,-.22,coral);
  }
  const kit=new T.BufferGeometry();
  kit.setAttribute('position',new T.Float32BufferAttribute(vertices,3));kit.setAttribute('color',new T.Float32BufferAttribute(colors,3));
  const detail=new T.Mesh(kit,new T.MeshBasicMaterial({vertexColors:true,side:T.DoubleSide}));
  const [, ,x,y,z]=joints[anchor];detail.position.set(-x,-y,-z);detail.name=role+' insignia';rig[anchor].add(detail);
  return detail;
}

function legPose(bones,start,swing,lift,weight){
  const thigh=bones[start],shin=bones[start+1],foot=bones[start+2];
  thigh.rotation.x=-swing*.48*weight;
  shin.rotation.x=(lift*.61+Math.max(0,-swing)*.10)*weight;
  foot.rotation.x=-.76*(thigh.rotation.x+shin.rotation.x)-swing*.075*weight;
  return .16*(1-Math.cos(thigh.rotation.x))+.106*(1-Math.cos(thigh.rotation.x+shin.rotation.x))
    +.064*(1-Math.cos(thigh.rotation.x+shin.rotation.x+foot.rotation.x));
}
function gesture(bones,t,style){
  const wind=smooth(t,0,.24)*(1-smooth(t,.24,.50)),strike=smooth(t,.25,.50)*(1-smooth(t,.57,1));
  const chest=bones[1],head=bones[2],arm=bones[3],elbow=bones[4],hand=bones[5],other=bones[6],otherElbow=bones[7];
  if(style==='arrow'){
    const raised=wind*.78+strike;
    other.rotation.x-=raised*1.24;other.rotation.z+=raised*.19;
    arm.rotation.x-=raised*.85;elbow.rotation.x-=wind*.82;elbow.rotation.z-=wind*.49;
    chest.rotation.y-=wind*.27;head.rotation.y+=wind*.16;hand.rotation.x+=strike*.12;
  }else if(style==='spell'){
    const raised=wind*.8+strike*.7;
    other.rotation.z+=raised*.28;other.rotation.x-=raised*.75;otherElbow.rotation.x-=raised*.36;
    arm.rotation.x-=wind*1.00+strike*.69;arm.rotation.z-=wind*.37;elbow.rotation.x-=wind*.32;
    chest.rotation.x-=wind*.11-strike*.09;head.rotation.x-=wind*.06;
  }else if(style==='thrust'){
    chest.rotation.y+=wind*.24-strike*.30;chest.rotation.x-=wind*.10-strike*.22;
    arm.rotation.x+=wind*.33-strike*1.12;elbow.rotation.x-=wind*.69+strike*.10;
    other.rotation.x+=strike*.26;hand.rotation.z+=strike*.16;
  }else{
    const heavy=style==='chop';
    chest.rotation.y+=wind*.38-strike*.51;head.rotation.y-=wind*.15-strike*.16;
    arm.rotation.x-=wind*(heavy?1.48:.82)+strike*(heavy?.61:.95);
    arm.rotation.z+=wind*.35-strike*.43;arm.rotation.y+=wind*.36-strike*(style==='swing'?.72:.60);
    elbow.rotation.x-=wind*.70+strike*.17;hand.rotation.z+=wind*.20-strike*.21;
    other.rotation.x+=wind*.29-strike*.25;chest.rotation.x+=strike*.13;
  }
}

function makeActorMotion(profile,bones,material,headModel,offset){
  let time=offset,weight=0;
  function tick(dt,state={}){
    time+=dt;
    const speed=Math.max(0,state.speed||0),phase=TAU*(state.phase||0),s=Math.sin(phase),c=Math.cos(phase);
    const flash=clamp(Number(state.hit)||0,0,1);
    weight+=(Math.min(1,speed/4.4)-weight)*(1-Math.exp(-dt*14));
    if(speed===0&&weight<.001)weight=0;
    const right=legPose(bones,9,s,Math.max(0,c),weight),left=legPose(bones,12,-s,Math.max(0,-c),weight);
    const hips=bones[0],chest=bones[1],head=bones[2];
    hips.position.y=joints[0][3]-Math.min(right,left);
    hips.position.x=.010*s*weight;
    hips.rotation.set(0,s*.086*weight,.024*c*weight);
    chest.rotation.set(.046*weight+.014*Math.sin(time*2.5)*(1-weight)-flash*.13,-s*.135*weight,.010*s*weight);
    head.rotation.set(-.026*weight+.012*Math.sin(time*1.85),s*.032*weight+.020*Math.sin(time*.68)*(1-weight),-.01*c*weight);
    for(let i=0;i<2;i++){
      const start=i===0?3:6,dir=i===0?1:-1;
      bones[start].rotation.set(dir*.31*s*weight,0,dir*.018*Math.sin(time*1.9));
      bones[start+1].rotation.set(-.055-dir*s*.105*weight,0,0);bones[start+2].rotation.set(0,0,0);
    }
    if(Number.isFinite(state.attack)&&state.attack>=0&&state.attack<=1)gesture(bones,state.attack,state.style||looks[profile.job]?.style);
    material.color.setRGB(1,1-flash*.39,1-flash*.48);headModel?.tint(material.color);
  }
  return tick;
}

export async function createWorldActor(profile,options={}){
  if(actorSet==='cc0'&&hasRecipe(profile,options.role))return createCC0Actor(profile,options);
  if(!options.role && isTripoSwordman(profile))return createTripoSwordman(profile,options,makeRig,bindWeights,makeActorMotion,renderPortrait);
  const paint=await makeAtlas(profile,false,true),volume=await buildPaintedVolume(profile,paint);
  const original=volume.getObjectByName('paintedBody'),key=profile.job+'-'+profile.gender;
  let resource=shared.get(key);
  if(!resource){resource={geometry:compactGeometry(original.geometry,profile),users:0};shared.set(key,resource);}
  resource.users++;original.geometry.dispose();
  const material=original.material,draw=document.createElement('canvas');
  draw.width=1280;draw.height=336;draw.getContext('2d').drawImage(paint,0,0,draw.width,draw.height);
  material.map.image=draw;material.map.anisotropy=2;material.map.needsUpdate=true;
  const group=new T.Group(),bones=makeRig(),skeleton=new T.Skeleton(bones),mesh=new T.SkinnedMesh(resource.geometry,material);
  mesh.name='Painted actor';mesh.add(bones[0]);mesh.updateMatrixWorld(true);mesh.bind(skeleton);
  mesh.boundingSphere=resource.geometry.boundingSphere.clone();mesh.boundingSphere.radius+=.21;
  const height=options.height||1.98;mesh.scale.setScalar(height);
  group.name=options.role||'Player';group.userData.profile=key;group.userData.worldActor=true;group.add(mesh);
  const headModel=wearsHeadwear(profile.job)?null:createHead(profile,paint,await getTurntableRegions(profile),original.geometry.boundingBox,bones[2]);
  if(!headModel)paintHeadwear(material);
  const detail=options.role?residentDetails(options.role,bones,resource.geometry):null;
  let released=false;
  const tick=makeActorMotion(profile,bones,material,headModel,options.offset||0);
  tick(0);
  function dispose(){
    if(released)return;released=true;
    headModel?.dispose();material.map.dispose();material.dispose();skeleton.dispose();detail?.geometry.dispose();detail?.material.dispose();
    group.removeFromParent();
    if(--resource.users===0){resource.geometry.dispose();shared.delete(key);}
  }
  return {group,height,portraitSource:draw,tick,dispose};
}

export function createTownResident(id){
  const look=residentLooks[id];
  if(!look)throw new Error('Unknown town resident: '+id);
  return createWorldActor(look,{role:id,height:look.height,offset:look.offset});
}

