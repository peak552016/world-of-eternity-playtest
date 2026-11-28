import * as T from './vendor/three.module.min.js';
import {makeAtlas} from './appearance.js';
import {bindGait,loadGait,sampleFeet} from './gait.js';
import {measureFooting} from './actor-shadow.js';

export async function attachTownPainting(actor,profile){
  if(actor.group.userData.tripo)return actor;
  if(['cc0','mesh'].includes(new URLSearchParams(location.search).get('actors')))return actor;
  const [atlas,flow]=await Promise.all([makeAtlas(profile,true),loadGait(profile)]);
  const skin=new T.CanvasTexture(atlas);
  skin.colorSpace=T.SRGBColorSpace;
  skin.repeat.set(.2,.2);
  const material=new T.SpriteMaterial({map:skin,transparent:true,alphaTest:.12});
  const sprite=new T.Sprite(material);
  sprite.renderOrder=4;
  sprite.name='Town walking artwork';
  const feet=measureFooting(atlas),gait=bindGait([material],flow);
  const models=actor.group.children.filter(part=>part.visible),tickModel=actor.tick,release=actor.dispose;
  actor.group.add(sprite);
  actor.townPainting=sprite;
  let town,weight=0,breath=0;
  actor.tick=(dt,state)=>{
    if(town!==state.town){
      town=state.town;
      sprite.visible=town;
      for(const part of models)part.visible=!town;
    }
    if(!town){tickModel(dt,state);return;}
    weight+=(Math.min(1,state.speed/2.6)-weight)*(1-Math.exp(-dt*(state.speed>.05?15:24)));
    const moving=state.attack===null&&weight>.008;
    const step=moving?(state.phase<.5?1:2):0;
    const extension=step?Math.sin(Math.PI*(state.phase*2%1))**2*weight:0;
    const row=state.attack!==null?(state.attack<.40?3:state.attack<.92?4:0):(extension>.5?step:0);
    const angle=state.heading-state.yaw;
    const sector=Math.round(Math.atan2(Math.sin(angle),Math.cos(angle))/(Math.PI/4));
    const column=Math.abs(sector),mirror=sector<0&&column!==4;
    skin.repeat.x=(mirror?-1:1)/5;
    skin.offset.set((column+Number(mirror))/5,(4-row)/5);
    gait.stridePose.value.set(column,row,step,extension);
    const pose=step?sampleFeet(feet[0][column],feet[step][column],extension):feet[row][column];
    sprite.center.set(.5,pose.anchor);
    breath+=dt*2.35;
    sprite.scale.set(1.68,2.20*(1+.0035*Math.sin(breath)*(1-weight)+.008*Math.cos(4*Math.PI*state.phase)*weight),1);
    sprite.position.y=.003;
    material.color.setRGB(1,1-state.hit*.39,1-state.hit*.48);
  };
  actor.dispose=()=>{
    sprite.removeFromParent();skin.dispose();flow.dispose();material.dispose();release();
  };
  return actor;
}
