import * as T from './vendor/three.module.min.js';
import {palettes} from './appearance.js';
import {buildHead} from './avatar-head.js';
import {buildOutfit} from './avatar-outfit.js';

const uniforms = {
  Novice:   ['#39474a','#d99335','#f6dfac','#654232','#93949a'],
  Swordman: ['#803d48','#363b56','#eec678','#55403a','#a1b1c5'],
  Mage:     ['#4e4279','#9780bd','#efd692','#563e4f','#b0c1d4'],
  Archer:   ['#436748','#b3bc79','#eacc8a','#614632','#a0b4a6'],
  Acolyte:  ['#e6d8bc','#517a96','#dfb66e','#6b5147','#becad0'],
  Merchant: ['#306266','#bc7740','#f9ce86','#774a37','#a6b9ac'],
  Thief:    ['#484259','#96576d','#c8a376','#4c3743','#9ba7b6']
};
// The first swatch on the painted world sheets preserves each artist's base color.
const nativeHair = {
  Novice:'#815437', Swordman:'#945236', Mage:'#855f76', Archer:'#976435',
  Acolyte:'#ad9164', Merchant:'#945b35', Thief:'#53455a'
};
function clothingProfile(profile){
  const [primary,secondary,trim,leather,metal]=uniforms[profile.job]||uniforms.Novice;
  const color=key=>palettes[key][profile[key]]||palettes[key][0];
  return {primary,secondary,trim,leather,metal,skin:color('skin'),eyes:color('eyes'),lips:color('lips'),
    hair:Number(profile.hair)>0?color('hair'):nativeHair[profile.job]||nativeHair.Novice};
}

// Build fitted sections as elliptical cross-sections. All dimensions here are in figure space.
function shell(rows,segments=24){
  const positions=[],indices=[];
  for(const [y,rx,rz,cx=0,cz=0] of rows){
    for(let i=0;i<segments;i++){
      const a=i/segments*Math.PI*2;
      positions.push(cx+Math.sin(a)*rx,y,cz+Math.cos(a)*rz);
    }
  }
  for(let k=1;k<rows.length;k++)for(let i=0;i<segments;i++){
    const a=(k-1)*segments+i,b=(k-1)*segments+(i+1)%segments;
    indices.push(a,b,b+segments,a,b+segments,a+segments);
  }
  // The first and last rings can also be visible under a cuff or under the chin.
  for(let i=1;i<segments-1;i++){
    const last=(rows.length-1)*segments;
    indices.push(0,i+1,i,last,last+i,last+i+1);
  }
  const geo=new T.BufferGeometry();
  geo.setAttribute('position',new T.Float32BufferAttribute(positions,3));
  geo.setIndex(indices);geo.computeVertexNormals();
  return geo;
}

export function buildAvatar(profile){
  const figure=new T.Group(),upper=new T.Group(),hips=new T.Group(),torso=new T.Group(),neck=new T.Group();
  figure.name='Creator avatar';figure.userData.profile=profile.job+'-'+profile.gender;
  const style=clothingProfile(profile),cache=new Map(),arms=[],forearms=[],legs=[];
  function fabric(color,metalness=0){
    const key=color+':'+metalness;
    if(!cache.has(key))cache.set(key,new T.MeshStandardMaterial({color,roughness:metalness?.43:.87,metalness}));
    return cache.get(key);
  }
  const coat=fabric(style.primary),leather=fabric(style.leather),shadowLeather=fabric('#382e32'),
    piping=fabric(style.trim),wool=fabric('#d9caad'),brass=fabric('#c5a06d',.36),
    pants=fabric(profile.job==='Thief'?'#342f42':'#42414b');
  function sculpt(parent,geometry,mat,x=0,y=0,z=0){
    const mesh=new T.Mesh(geometry,mat);mesh.position.set(x,y,z);parent.add(mesh);return mesh;
  }
  function oval(parent,x,y,z,sx,sy,sz,mat){
    const m=sculpt(parent,new T.SphereGeometry(1,18,12),mat,x,y,z);m.scale.set(sx,sy,sz);return m;
  }
  function braid(parent,coords,radius,mat){
    const points=coords.map(p=>new T.Vector3(...p));
    return sculpt(parent,new T.TubeGeometry(new T.CatmullRomCurve3(points),10,radius,6,false),mat);
  }
  figure.add(hips,upper);
  // Animate around anatomical pivots while keeping art authoring coordinates at foot level.
  upper.position.y=.90;torso.position.y=-.90;upper.add(torso);
  neck.position.set(0,1.55,0);torso.add(neck);
  const face=buildHead(profile,style);face.position.y=-1.55;neck.add(face);
  const chestWidth=profile.gender==='female'?.283:.302;
  sculpt(torso,shell([[.68,.296,.181],[.706,.31,.195],[.79,.296,.203],[.99,.247,.17],[1.08,.244,.168],
    [1.27,.29,.185],[1.42,chestWidth,.174],[1.48,.23,.14],[1.5,.142,.105]]),coat);
  sculpt(torso,shell([[.697,.304,.193],[.711,.312,.198],[.755,.309,.202],[.77,.3,.201]]),fabric(profile.job==='Thief'?style.secondary:style.trim));
  sculpt(torso,shell([[1.47,.113,.105],[1.52,.12,.116],[1.62,.13,.12]]),fabric(style.skin));
  for(const side of [-1,1]){
    const legX=side*.163,forward=side===1?.041:0;
    const thigh=new T.Bone(),shin=new T.Bone();
    thigh.name=side<0?'thighR':'thighL';shin.name=side<0?'shinR':'shinL';
    thigh.position.set(legX,.84,forward);shin.position.y=-.30;thigh.add(shin);hips.add(thigh);
    const trouser=shell([[.265,.092,.088],[.35,.101,.107],[.434,.116,.118],[.487,.126,.12],[.533,.13,.124],
      [.575,.135,.13],[.637,.136,.129],[.708,.137,.124],[.796,.123,.112],[.867,.108,.107]]);
    trouser.translate(legX,0,forward);
    const point=trouser.attributes.position,weights=[],joints=[];
    for(let i=0;i<point.count;i++){
      const upperWeight=T.MathUtils.smoothstep(point.getY(i),.457,.62);
      joints.push(0,1,0,0);weights.push(upperWeight,1-upperWeight,0,0);
    }
    trouser.setAttribute('skinIndex',new T.Uint16BufferAttribute(joints,4));
    trouser.setAttribute('skinWeight',new T.Float32BufferAttribute(weights,4));
    const clothLeg=new T.SkinnedMesh(trouser,pants);
    hips.add(clothLeg);hips.updateMatrixWorld(true);clothLeg.bind(new T.Skeleton([thigh,shin]));
    const boot=new T.Group();boot.position.set(legX,0,forward);boot.name=side<0?'bootR':'bootL';boot.rotation.y=side*.09;figure.add(boot);legs.push({thigh,shin,boot,side,legX,forward});
    sculpt(boot,shell([[0,.13,.198,0,.044],[.022,.146,.208,0,.045],[.057,.148,.209,0,.044],[.073,.142,.201,0,.043]]),shadowLeather);
    sculpt(boot,shell([[.063,.144,.199,0,.043],[.098,.148,.20,0,.039],[.13,.142,.181,0,.032],[.166,.123,.147,0,.013],
      [.245,.107,.112],[.318,.119,.115],[.376,.126,.128],[.399,.122,.124]]),leather);
    sculpt(boot,shell([[.309,.128,.132],[.326,.134,.136],[.377,.137,.137],[.389,.129,.133]]),wool);
    for(const y of [.168,.218]){
      braid(boot,[[-.075,y-.02,.127],[0,y,.151],[.077,y+.022,.113]],.009,brass);
      braid(boot,[[.076,y-.018,.125],[0,y+.008,.153],[-.072,y+.024,.117]],.009,shadowLeather);
    }
    const shoulder=new T.Group(),arm=new T.Group(),sx=side*.322;
    shoulder.name=side<0?'shoulderR':'shoulderL';
    shoulder.position.set(sx,1.432,0);arm.position.set(-sx,-1.432,0);shoulder.add(arm);torso.add(shoulder);arms.push(shoulder);
    sculpt(arm,shell([[1.162,.09,.09,side*.402,.013],[1.22,.109,.105,side*.394,.014],
      [1.328,.131,.126,side*.364,0],[1.422,.128,.123,side*.329,0],[1.465,.102,.092,side*.315,0],[1.48,.063,.065,side*.312,0]]),coat);
    const elbow=new T.Group(),lowerArm=new T.Group();
    elbow.name=side<0?'elbowR':'elbowL';
    elbow.position.set(side*.399,1.204,.021);lowerArm.position.copy(elbow.position).negate();
    elbow.add(lowerArm);arm.add(elbow);forearms.push(elbow);
    sculpt(lowerArm,shell([[.956,.078,.087,side*.461,.086],[1.037,.092,.096,side*.444,.062],
      [1.154,.099,.102,side*.412,.025],[1.231,.095,.10,side*.395,.015]]),coat);
    sculpt(lowerArm,shell([[.973,.087,.098,side*.462,.086],[.989,.099,.105,side*.457,.078],
      [1.049,.099,.104,side*.443,.063],[1.061,.093,.099,side*.441,.057]]),wool);
    oval(lowerArm,side*.467,.923,.092,.089,.101,.087,leather);
    oval(lowerArm,side*.416,.929,.154,.048,.060,.044,leather);
  }
  const outfit=buildOutfit(profile,style);
  torso.add(outfit);figure.updateMatrixWorld(true);
  for(const [index,name] of ['heldR','heldL'].entries()){
    const piece=outfit.getObjectByName(name);if(piece)forearms[index].attach(piece);
  }
  // Let the lower hem move aside above each advancing knee, including the class-specific apron or tabard.
  const hems=[];
  const tailoring=outfit.getObjectByName('tailoring');
  for(const mesh of [...torso.children,...tailoring.children]){
    if(!mesh.isMesh)continue;
    const geometry=mesh.geometry,pos=geometry.attributes.position;
    geometry.computeBoundingBox();if(geometry.boundingBox.min.y>=.95)continue;
    const targets=Array.from({length:4},()=>new Float32Array(pos.count*3));
    for(let i=0;i<pos.count;i++){
      const side=T.MathUtils.smoothstep(pos.getX(i),-.115,.115),front=T.MathUtils.smoothstep(pos.getZ(i),-.07,.07);
      const drop=T.MathUtils.clamp(.95-pos.getY(i),0,.37);
      targets[0][i*3+2]=drop*(1-side)*front;targets[1][i*3+2]=-drop*(1-side)*(1-front);
      targets[2][i*3+2]=drop*side*front;targets[3][i*3+2]=-drop*side*(1-front);
    }
    geometry.morphTargetsRelative=true;geometry.morphAttributes.position=targets.map(v=>new T.BufferAttribute(v,3));
    mesh.updateMorphTargets();hems.push(mesh);
  }
  const paint=face.userData;
  figure.userData.pose=(t,cycle,walk)=>{
    // The center of mass transfers between planted feet over several breaths.
    const breath=Math.sin(t*1.65-.4),shift=.65*Math.sin(t*.66)+.35*Math.sin(t*.94+.3);
    const phase=cycle*2*Math.PI,rock=Math.sin(phase),bob=(1-Math.cos(phase*2))*.012*walk;
    const sway=shift*.006*(1-walk)+rock*.032*walk;
    hips.position.set(sway,bob-walk*.022,0);
    const clamp=T.MathUtils.clamp;
    for(const {thigh,shin,boot,side,legX,forward} of legs){
      const f=(cycle+(side<0?.5:0))%1,stance=f<.60;
      const swing=clamp((f-.60)/.4,0,1),arc=Math.sin(swing*Math.PI);
      const stride=stance?.191-.382*f/.60:-.191+.382*swing*swing*(3-2*swing);
      const lift=.115*arc**1.45*walk;
      const roll=stance?-.12*Math.max(0,1-f/.12)+.20*T.MathUtils.smoothstep(f,.40,.60):.20*(1-swing)-.12*swing;
      const tilt=roll*walk;
      const heelLift=.243*Math.max(0,Math.sin(tilt))+.155*Math.max(0,-Math.sin(tilt));
      boot.position.set(legX,lift+heelLift,forward+stride*walk);
      boot.rotation.x=tilt;
      // Solve the bent knee from hip to ankle, keeping the shoe on its heel/toe contact.
      const ankleY=boot.position.y+.279*Math.cos(tilt),ankleZ=boot.position.z+.279*Math.sin(tilt);
      const drop=.84+hips.position.y-ankleY,reach=ankleZ-forward;
      const span=clamp(Math.hypot(drop,reach),.025,.5849),upperLength=.30,lowerLength=.285;
      const lead=Math.acos(clamp((span*span+upperLength**2-lowerLength**2)/(2*span*upperLength),-1,1));
      thigh.rotation.x=-Math.atan2(reach,drop)-lead;
      thigh.rotation.z=-sway/Math.max(.28,drop);
      shin.rotation.x=Math.PI-Math.acos(clamp((upperLength**2+lowerLength**2-span**2)/(2*upperLength*lowerLength),-1,1));
    }
    for(const hem of hems)for(let i=0;i<legs.length;i++){
      const bend=clamp(-Math.tan(legs[i].thigh.rotation.x),-.8,1.2);
      hem.morphTargetInfluences[2*i]=Math.max(0,bend);hem.morphTargetInfluences[2*i+1]=Math.max(0,-bend);
    }
    upper.position.set(sway,.900+breath*.005+bob-walk*.022,0);
    upper.rotation.set(.007+breath*.012+walk*.045,shift*.021+Math.cos(phase)*walk*.075,-shift*.010+rock*walk*.037);
    neck.rotation.set(.014-breath*.009-walk*.032,-shift*.036+Math.sin(t*.51)*.036-Math.cos(phase)*walk*.049,shift*.019-rock*walk*.040);
    for(const [i,arm] of arms.entries()){
      const sign=i?1:-1;
      const armSwing=sign*Math.cos(phase-.24)*walk;
      arm.rotation.set(.07+breath*.016+sign*.013*shift+.41*armSwing,sign*.008*shift,sign*(.016+.012*breath+.019*walk));
      forearms[i].rotation.x=-.18+armSwing*.115-.13*walk;

    }
    if(typeof paint.blink==='function'){
      const phase=t%4.83;paint.blink(phase<.20?Math.sin(phase/.20*Math.PI)**2:0);
    }
  };
  return figure;
}

export function disposeAvatar(root){
  const geometries=new Set(),materials=new Set(),textures=new Set();
  root.traverse(object=>{
    if(!object.isMesh)return;
    object.skeleton?.dispose();geometries.add(object.geometry);
    for(const m of [].concat(object.material)){
      materials.add(m);for(const v of Object.values(m))if(v?.isTexture)textures.add(v);
    }
  });
  for(const collection of [geometries,materials,textures])for(const item of collection)item.dispose();
}
