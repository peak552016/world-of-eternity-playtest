import * as T from './vendor/three.module.min.js';

import {paintedLandscapes} from './scenery.js';
import {makeContactShadow} from './actor-shadow.js';
import {createWarpPortal} from './warp-portal.js';
import {createTownResident} from './world-actors.js';
import {createMonsterModel} from './monster-models.js';
import {northWarp} from './town-layout.js';

import {plazaWarp,meadowWarp,fieldGates,dungeonGate,obstacleIndex,withinMap} from './map-scale.js';
import {setting} from './journey-rules.js';
const markerSet = {
  town: [{id:'keeper', x:-2, z:1, radius:.67}, {id:'trainer', x:-4.8, z:4.9, radius:.76}, {id:'outfitter', x:5.8, z:1.15, radius:.70}, {id:'exit', ...plazaWarp, to:'field', arrival:'return'}, {id:'outerExit', ...northWarp, to:'field', arrival:'return'}],
  field: [{id:'return', x:0, z:fieldGates.south, to:'town', arrival:'exit'}, {id:'exit', ...meadowWarp, to:'dungeon', arrival:'return'}, {id:'outerExit', x:0, z:fieldGates.north, to:'dungeon', arrival:'return'}],
  dungeon: [{id:'return', x:0, z:dungeonGate, to:'field', arrival:'exit'}]
};
const residents={
  keeper:{icon:'!',role:'ผู้ดูแลหอระฆัง',tint:'#ffdd83',url:'./art/jobs/Merchant-female.webp',sheet:true,height:2.20,yaw:.96},
  trainer:{icon:'⚔',role:'ครูฝึก',tint:'#eeb28a',url:'./art/town/trainer.webp',height:2.32,yaw:1.99},
  outfitter:{icon:'✦',role:'ช่างอุปกรณ์',tint:'#96e6cd',url:'./art/town/outfitter.webp',height:2.22,yaw:-1.29}
};
function badge(info){
  const c=document.createElement('canvas');c.width=256;c.height=76;
  const g=c.getContext('2d');g.font='bold 28px "Leelawadee UI",Tahoma,sans-serif';g.textAlign='center';g.textBaseline='middle';
  const w=Math.max(110,g.measureText(info.role).width+58),x=(256-w)/2;
  g.fillStyle='#253c3582';g.beginPath();g.roundRect(x,11,w,47,18);g.fill();g.strokeStyle=info.tint;g.lineWidth=2;g.stroke();
  g.fillStyle=info.tint;g.font='bold 27px Georgia,serif';g.fillText(info.icon,x+20,36);
  g.fillStyle='#fff2d8';g.font='bold 27px "Leelawadee UI",Tahoma,sans-serif';g.fillText(info.role,128+11,36);
  const tex=new T.CanvasTexture(c);tex.colorSpace=T.SRGBColorSpace;return tex;
}
function makeMarkers(group,markers,floorHeight) {
  const people=[],portals=[],loads=[];
  for(const {id,x,z,to} of markers){
    const info=residents[id],floor=floorHeight(x,z);
    if(info&&!['mesh','cc0'].includes(new URLSearchParams(location.search).get('actors'))){
      loads.push(new T.TextureLoader().loadAsync(info.url).then(texture=>{
        texture.colorSpace=T.SRGBColorSpace;
        if(info.sheet){texture.repeat.set(.2,.2);texture.offset.y=.8;}
        const person=new T.Sprite(new T.SpriteMaterial({map:texture,transparent:true,alphaTest:.075,depthWrite:false}));
        person.name=info.role;person.userData.role=id;person.userData.actorKind='resident';
        person.center.set(.5,.01);person.scale.set(info.height*.78,info.height,1);person.position.set(x,floor+.025,z);
        const shadow=makeContactShadow(1.05,.72);shadow.position.set(x,floor+.008,z);
        const sign=new T.Sprite(new T.SpriteMaterial({map:badge(info),transparent:true,depthWrite:false}));
        sign.scale.set(2.16,.64,1);sign.position.set(x,floor+info.height+.30,z);
        group.add(person,shadow,sign);people.push({person,sign});
      }));
    }else if(info){
      loads.push(createTownResident(id).then(actor=>{
        const root=actor.group;root.position.set(x,floor,z);root.rotation.y=info.yaw;
        root.userData.actorKind='resident';root.userData.role=id;root.userData.height=actor.height;
        const shadow=makeContactShadow(1.15,.78);shadow.position.set(x,floor+.008,z);
        const sign=new T.Sprite(new T.SpriteMaterial({map:badge(info),transparent:true,depthWrite:false}));
        sign.scale.set(2.16,.64,1);sign.position.set(x,floor+actor.height+.26,z);
        group.add(root,shadow,sign);people.push({actor,sign});
      }));
    }else{
      const portal=createWarpPortal();portal.group.name='Warp gate '+id;
      const title=new T.Sprite(new T.SpriteMaterial({map:badge({icon:'✦',role:setting[to].name,tint:'#b9f9ff'}),depthWrite:false,transparent:true}));
      title.name='Warp destination';title.scale.set(4.25,1.26,1);title.position.y=3.95;portal.group.add(title);
      portal.group.position.set(x,floor,z);group.add(portal.group);portals.push(portal);
    }
  }
  return {people,portals,ready:Promise.all(loads)};
}
export function createZones(scene,renderer) {
  const scenery=paintedLandscapes(renderer),maps={},markers={},enemies=new Map();
  const actors=new T.Group();scene.add(actors);
  let current='town',time=0;
  const barBack=new T.SpriteMaterial({color:0x263036,depthWrite:false}),barFill=new T.SpriteMaterial({color:0xf8ae81,depthWrite:false});
  function forget(id,e){
    actors.remove(e.root);e.model.dispose();e.shadow.geometry.dispose();e.shadow.material.dispose();enemies.delete(id);
  }
  function makeEnemy(info){
    const model=createMonsterModel(info.species),root=new T.Group(),shadow=makeContactShadow(1.2,.77);
    root.name=info.id;Object.assign(root.userData,{actorKind:'monster',mobId:info.id,height:model.height,hpRatio:1});
    shadow.position.set(0,.009,0);
    const back=new T.Sprite(barBack),bar=new T.Sprite(barFill);
    back.scale.set(1.12,.12,1);bar.scale.set(1.04,.065,1);bar.renderOrder=2;back.renderOrder=1;
    back.position.y=bar.position.y=model.height+.16;
    root.position.set(info.x,maps[current].floorHeight(info.x,info.z),info.z);
    const phase=info.homeX*.79+info.homeZ*1.51;
    model.group.rotation.y=Math.sin(phase)*1.5;
    root.add(model.group,back,bar,shadow);actors.add(root);
    return {root,model,bar,back,shadow,state:info,hp:info.hp,flash:0,walking:0,phase,yaw:model.group.rotation.y,previousWind:0,windDuration:0,strike:0,dying:0};
  }
  function setEnemies(list){
    const present=new Set();
    for(const item of list){
      present.add(item.id);
      let e=enemies.get(item.id);
      if(item.hp<=0){
        if(e&&e.hp>0){e.hp=0;e.root.userData.hpRatio=0;e.dying=.30;e.bar.visible=e.back.visible=false;}
        continue;
      }
      if(!e){e=makeEnemy(item);enemies.set(item.id,e);}
      e.state=item;if(item.hp<e.hp)e.flash=1;e.hp=item.hp;
      const dx=item.x-e.root.position.x,dz=item.z-e.root.position.z;
      if(Math.hypot(dx,dz)>.002){e.walking=1;e.yaw=Math.atan2(dx,dz);}
      e.root.position.set(item.x,maps[current].floorHeight(item.x,item.z),item.z);
      e.root.userData.hpRatio=T.MathUtils.clamp(item.hp/Math.max(1,item.maxHp),0,1);
      e.bar.scale.x=e.root.userData.hpRatio*1.04;
    }
    for(const [id,e] of enemies)if(!present.has(id))forget(id,e);
  }
  function switchZone(name){
    if(!Object.hasOwn(markerSet,name))throw Error('Unknown zone: '+name);
    if(!maps[name]){
      const map=maps[name]=scenery.create(name);scene.add(map.group);
      map.blocked=obstacleIndex([...map.blocks,...markerSet[name].filter(l=>l.radius).map(l=>({...l,radius:l.radius+.44}))]);
      markers[name]=makeMarkers(map.group,markerSet[name],map.floorHeight);
      map.ready=Promise.all([map.ready,markers[name].ready]);
      map.ready.catch(error=>console.error('Map artwork failed to load',name,error));
    }
    for(const [key,zone] of Object.entries(maps))zone.group.visible=key===name;
    setEnemies([]);current=name;
    const map=maps[name];scene.background.set(map.fog);scene.fog.color.set(map.fog);scene.fog.density=map.density;
  }
  switchZone('town');
  const screenUp=new T.Vector3();
  function tick(dt,camera,player){
    maps[current].tick(dt,camera,player);time+=dt;
    for(const p of markers[current].portals)p.tick(time);
    screenUp.setFromMatrixColumn(camera.matrixWorld,1);
    for(const {actor,person,sign} of markers[current].people){
      if(actor)actor.tick(dt,{speed:0,phase:0,attack:null,hit:0,heading:actor.group.rotation.y});
      else sign.position.copy(person.position).addScaledVector(screenUp,person.scale.y*(1-person.center.y)+.30+.055*Math.sin(time*2.6));
    }
    for(const [id,e] of enemies){
      if(e.hp<=0){
        e.dying-=dt;if(e.dying<=0){forget(id,e);continue;}
        e.model.tick(dt,{dead:true,hit:e.dying/.30,phase:e.phase});continue;
      }
      e.walking=Math.max(0,e.walking-6*dt);e.flash=Math.max(0,e.flash-4.5*dt);
      const wind=e.state.wind;
      if(wind>e.previousWind)e.windDuration=wind;
      if(wind<=0&&e.previousWind>0)e.strike=1;else e.strike=Math.max(0,e.strike-dt*4.7);
      e.previousWind=wind;
      if(e.state.aggro)e.yaw=Math.atan2(player.x-e.root.position.x,player.z-e.root.position.z);
      const currentYaw=e.model.group.rotation.y;
      e.model.group.rotation.y+=Math.atan2(Math.sin(e.yaw-currentYaw),Math.cos(e.yaw-currentYaw))*(1-Math.exp(-dt*10));
      e.model.tick(dt,{moving:e.walking,hit:e.flash,phase:e.phase,windup:wind>0?1-wind/Math.max(.01,e.windDuration):0,strike:e.strike,heading:e.yaw});
    }
  }
  return {
    setEnemies,switchZone,tick,
    floorHeight(x,z){return maps[current].floorHeight(x,z);},
    mobLabelHeight(id){const e=enemies.get(id);return (e?.root.position.y||0)+(e?.model.height||1.65)+.35;},
    get current(){return current;},get landmarks(){return markerSet[current];},
    allowed(x,z){return withinMap(current,x,z)&&!maps[current].blocked(x,z);},
    clearSegment(a,b){return withinMap(current,a.x,a.z)&&withinMap(current,b.x,b.z)&&!maps[current].blocked.segment(a,b);},
    get blocks(){return maps[current].blocks;},get ready(){return maps[current].ready;},
    pick(ray){
      const meshes=[];
      for(const e of enemies.values())if(e.hp>0)meshes.push(e.model.group);
      const hit=ray.intersectObjects(meshes,true)[0];let o=hit?.object;
      while(o&&o.userData.mobId===undefined)o=o.parent;
      return o?.userData.mobId??null;
    }
  };
}
