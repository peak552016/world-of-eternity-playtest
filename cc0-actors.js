// Adapted CC0 characters (KayKit Adventurers 1.0 by Kay Lousberg, see SourceArt/cc0/kaykit-adventurers).
// Each look is a recipe: one base rig file, skinned parts and rigid props taken from any base file,
// and swatch recolours on the 8x4 gradient atlas. Animation clips come from the shared motions.glb.
import * as T from './vendor/three.module.min.js';
import {GLTFLoader} from './vendor/GLTFLoader.js';
import {clone as cloneSkinned} from './vendor/SkeletonUtils.js';
import {palettes} from './appearance.js';
import {looks} from './jobs.js';

const art=new URL('./art/actors/',import.meta.url);
const loader=new GLTFLoader();
const files=new Map();
function load(name){
  if(!files.has(name)){
    const loading=loader.loadAsync(new URL(name+'.glb',art).href).catch(error=>{files.delete(name);throw error;});
    files.set(name,loading);
  }
  return files.get(name);
}

// Atlas cells are [column,row] on the 8 x 4 swatch grid. Head cells are identical in every base file.
const HEAD={skin:[0,0],hair:[1,0],eyes:[2,0]};
const nativeHair={Mage:'#2d292c',Rogue:'#a9684d',Knight:'#e2bc8d',Barbarian:'#a29b94'};

// Only pilot looks are listed. Jobs without a recipe keep the painted actor.
const recipes={
  'Novice-male':{
    base:'Rogue',
    parts:[['Mage','Mage_Head'],['Rogue','Rogue_Body'],['Rogue','Rogue_ArmLeft'],['Rogue','Rogue_ArmRight'],['Rogue','Rogue_LegLeft'],['Rogue','Rogue_LegRight']],
    props:[['Rogue','Knife']],
    tint:{Rogue:[[[1,1],'#c98a3c'],[[0,1],'#efe0bd'],[[7,1],'#6b4a33']]}
  },
  'Novice-female':{
    base:'Rogue',
    parts:[['Rogue','Rogue_Head'],['Rogue','Rogue_Body'],['Rogue','Rogue_ArmLeft'],['Rogue','Rogue_ArmRight'],['Rogue','Rogue_LegLeft'],['Rogue','Rogue_LegRight']],
    props:[['Rogue','Knife']],
    tint:{Rogue:[[[1,1],'#c98a3c'],[[0,1],'#efe0bd'],[[7,1],'#6b4a33']]}
  },
  // Bell keeper: the female merchant palette on the long coat body, ledger in the left hand.
  'keeper':{
    base:'Mage',
    parts:[['Rogue','Rogue_Head'],['Mage','Mage_Body'],['Mage','Mage_ArmLeft'],['Mage','Mage_ArmRight'],['Mage','Mage_LegLeft'],['Mage','Mage_LegRight']],
    props:[['Mage','Spellbook']],
    tint:{Mage:[[[0,1],'#306266'],[[7,1],'#1f4447'],[[2,1],'#bc7740'],[[5,0],'#bc7740']],Rogue:[]},
    hairDefault:'#7a4a2c',idle:'Idle'
  }
};
const recipeKey=(profile,role)=>role?role:profile.job+'-'+profile.gender;
// Residents use only their own recipe, never the player look of the same job.
export const hasRecipe=(profile,role)=>Boolean(recipes[recipeKey(profile,role)]);

const ATTACK={thrust:'1H_Melee_Attack_Stab',slash:'1H_Melee_Attack_Slice_Diagonal',spell:'Spellcast_Shoot',arrow:'1H_Ranged_Shoot',
  swing:'1H_Melee_Attack_Chop',chop:'1H_Melee_Attack_Chop',slice:'Dualwield_Melee_Attack_Slice'};

const textures=new Map();
// Luminance-preserving swatch recolour keeps each cell's authored gradient.
function recolour(image,changes){
  const size=image.width,cell=size/8,rowHeight=size/4;
  const canvas=document.createElement('canvas');canvas.width=canvas.height=size;
  const ctx=canvas.getContext('2d',{willReadFrequently:true});ctx.drawImage(image,0,0);
  const color=new T.Color();
  for(const [[col,row],hex] of changes){
    if(!hex)continue;
    const data=ctx.getImageData(col*cell,row*rowHeight,cell,rowHeight),p=data.data;
    let mean=0;for(let i=0;i<p.length;i+=4)mean+=.2126*p[i]+.7152*p[i+1]+.0722*p[i+2];
    mean=Math.max(1,mean/(p.length/4));
    color.set(hex);
    const [r,g,b]=[color.r,color.g,color.b].map(v=>Math.pow(v,1/2.2)*255);
    for(let i=0;i<p.length;i+=4){
      const k=(.2126*p[i]+.7152*p[i+1]+.0722*p[i+2])/mean;
      p[i]=Math.min(255,r*k);p[i+1]=Math.min(255,g*k);p[i+2]=Math.min(255,b*k);
    }
    ctx.putImageData(data,col*cell,row*rowHeight);
  }
  const texture=new T.CanvasTexture(canvas);
  texture.flipY=false;texture.colorSpace=T.SRGBColorSpace;
  texture.magFilter=T.NearestFilter;texture.minFilter=T.LinearFilter;texture.generateMipmaps=false;
  return texture;
}
function materialFor(file,source,changes){
  const key=file+'|'+JSON.stringify(changes);
  if(!textures.has(key))textures.set(key,{map:recolour(source.map.image,changes),users:0});
  const entry=textures.get(key);entry.users++;
  // The texture is shared; the material is per actor so a hit flash tints only that actor.
  const material=new T.MeshLambertMaterial({map:entry.map,name:'cc0 '+file});
  return {material,release(){material.dispose();if(--entry.users===0){entry.map.dispose();textures.delete(key);}}};
}

export async function createCC0Actor(profile,options={}){
  const key=recipeKey(profile,options.role);
  const recipe=recipes[key];
  if(!recipe)throw new Error('No CC0 recipe for '+key);
  const needed=new Set([recipe.base,...recipe.parts.map(p=>p[0]),...recipe.props.map(p=>p[0])]);
  const [motions,...loaded]=await Promise.all([load('motions'),...[...needed].map(load)]);
  const gltf=Object.fromEntries([...needed].map((name,i)=>[name,loaded[i]]));
  const color=field=>palettes[field][profile[field]]||palettes[field][0];
  const hairPick=Number(profile.hair)>0?color('hair'):null;

  const rig=cloneSkinned(gltf[recipe.base].scene);
  const bones={};rig.traverse(n=>{if(n.isBone)bones[n.name]=n;});
  const armature=rig.getObjectByName('Rig');
  // Strip every mesh of the base, then add the chosen ones.
  const strip=[];rig.traverse(n=>{if(n.isMesh)strip.push(n);});strip.forEach(n=>n.removeFromParent());
  const released=[];
  function paint(file,mesh){
    const headFile=recipe.parts.find(([,part])=>/_Head/.test(part))?.[0];
    const changes=[...(recipe.tint[file]||[])];
    if(file===headFile){
      changes.push([HEAD.hair,hairPick||recipe.hairDefault||(profile.job==='Novice'?'#815437':nativeHair[file])]);
      changes.push([HEAD.skin,color('skin')]);
      changes.push([HEAD.eyes,Number(profile.eyes)>0?color('eyes'):null]);
    }
    const {material,release}=materialFor(file,gltf[file].scene.getObjectByProperty('isMesh',true).material,changes);
    released.push(release);mesh.material=material;mesh.castShadow=true;
  }
  for(const [file,name] of recipe.parts){
    const copy=cloneSkinned(gltf[file].scene),mesh=copy.getObjectByName(name);
    if(!mesh?.isSkinnedMesh)throw new Error('Missing skinned part '+file+'/'+name);
    const skeleton=new T.Skeleton(mesh.skeleton.bones.map(b=>bones[b.name]),mesh.skeleton.boneInverses);
    armature.add(mesh);mesh.bind(skeleton,mesh.bindMatrix);
    mesh.frustumCulled=false;paint(file,mesh);
  }
  for(const [file,name] of recipe.props){
    const source=gltf[file].scene.getObjectByName(name),mesh=source.clone();
    bones[source.parent.name].add(mesh);paint(file,mesh);
  }

  const group=new T.Group();
  group.name=options.role||'Player';group.userData.profile=key;group.userData.worldActor=true;group.userData.cc0=true;
  rig.updateMatrixWorld(true);
  const box=new T.Box3().setFromObject(rig,true),height=options.height||1.98;
  rig.scale.setScalar(height/Math.max(.01,box.max.y-box.min.y));
  rig.position.y=-box.min.y*rig.scale.y;
  group.add(rig);

  const mixer=new T.AnimationMixer(rig),actions={};
  for(const clip of motions.animations){const a=mixer.clipAction(clip);a.enabled=true;a.setEffectiveWeight(0);a.play();actions[clip.name]=a;}
  const idle=actions[recipe.idle||'Idle'],walk=actions.Walking_A,run=actions.Running_A,hitClip=actions.Hit_A;
  const attackClip=actions[ATTACK[options.style||looks[profile.job]?.style]]||actions['1H_Melee_Attack_Chop'];
  for(const a of [attackClip,hitClip]){a.paused=true;}
  idle.time=(options.offset||0)%idle.getClip().duration;
  const flash=new T.Color();let move=0,lastAttack=null,disposed=false;

  function tick(dt,state={}){
    const speed=Math.max(0,state.speed||0);
    move+=(Math.min(1,speed/4.4)-move)*(1-Math.exp(-dt*12));
    if(speed===0&&move<.002)move=0;
    const running=T.MathUtils.smoothstep(speed,3.4,4.6);
    const attack=Number.isFinite(state.attack)&&state.attack>=0&&state.attack<=1?state.attack:null;
    const hit=T.MathUtils.clamp(Number(state.hit)||0,0,1);
    const strike=attack===null?0:1;
    if(attack!==null){
      const clip=ATTACK[state.style]?actions[ATTACK[state.style]]:attackClip;
      if(lastAttack&&lastAttack!==clip)lastAttack.setEffectiveWeight(0);
      clip.paused=true;clip.time=attack*clip.getClip().duration;clip.setEffectiveWeight(1);lastAttack=clip;
    }else if(lastAttack){lastAttack.setEffectiveWeight(0);lastAttack=null;}
    const free=1-strike;
    hitClip.time=(1-hit)*hitClip.getClip().duration*.6;hitClip.setEffectiveWeight(free*hit*.8);
    const rest=free*(1-hit*.8);
    idle.setEffectiveWeight(rest*(1-move));
    walk.setEffectiveWeight(rest*move*(1-running));run.setEffectiveWeight(rest*move*running);
    walk.setEffectiveTimeScale(Math.max(.4,speed/2.6));run.setEffectiveTimeScale(Math.max(.6,speed/4.4));
    mixer.update(dt);
    flash.setRGB(1,1-hit*.39,1-hit*.48);
    for(const entry of rig.children)entry.traverse?.(n=>{if(n.isMesh)n.material.color.copy(flash);});
  }
  tick(0);
  let portrait=null;
  function dispose(){
    if(disposed)return;disposed=true;
    mixer.stopAllAction();mixer.uncacheRoot(rig);group.removeFromParent();
    released.forEach(r=>r());
  }
  return {group,height,tick,dispose,
    get portraitSource(){return portrait||(portrait=renderPortrait(rig,height));}};
}

// HUD portrait sheet: matches the 5 x 192 turntable crop used by game.js (head at 41..149, 9..117).
let portraitRenderer=null;
export function renderPortrait(rig,height){
  const sheet=document.createElement('canvas');sheet.width=960;sheet.height=252;
  try{
    portraitRenderer??=new T.WebGLRenderer({alpha:true,antialias:true,preserveDrawingBuffer:true});
    portraitRenderer.setSize(216,216,false);portraitRenderer.setClearColor(0,0);
    const scene=new T.Scene(),holder=rig.parent;
    scene.add(new T.HemisphereLight(0xfff4e9,0x9a8f99,2.2));
    const lamp=new T.DirectionalLight(0xffffff,1.6);lamp.position.set(1,2,3);scene.add(lamp);
    const head=rig.getObjectByName('head'),at=new T.Vector3();
    const proxy=new T.Group();scene.add(proxy);proxy.add(rig);rig.updateMatrixWorld(true);
    head.getWorldPosition(at);
    const camera=new T.PerspectiveCamera(22,1,.05,20);
    // Frame the oversized chibi head: its centre sits about a sixth of the height above the neck bone.
    const centre=at.y+height*.17;
    camera.position.set(at.x,centre+height*.05,at.z+height*1.55);camera.lookAt(at.x,centre,at.z);
    portraitRenderer.render(scene,camera);
    holder?.add(rig);
    sheet.getContext('2d').drawImage(portraitRenderer.domElement,41,9,108,108);
  }catch(error){console.warn('Portrait render failed',error);}
  return sheet;
}
