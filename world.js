import * as T from './vendor/three.module.min.js';

import {makeContactShadow} from './actor-shadow.js';
import {playCombatSound} from './combat-sound.js';
import {createZones} from './zones.js';
import {createEffects} from './area-effects.js';

export async function buildTown(host, actor) {
  const scene = new T.Scene();
  scene.background = new T.Color(0x9aaec5);
  scene.fog = new T.FogExp2(0x9babca,.019);
  const renderer = new T.WebGLRenderer({antialias:true,powerPreference:'low-power'});
  renderer.setPixelRatio(Math.min(devicePixelRatio,1.7)); host.replaceChildren(renderer.domElement);
  const camera=new T.PerspectiveCamera(43,1,.1,185);
  const target=new T.Vector3(2,0,-.8);
  const skyLight=new T.HemisphereLight(0xfff2d6,0xa1b6bf,1.85);
  const sun=new T.DirectionalLight(0xffe9c4,1.7);sun.position.set(-7,14,6);scene.add(skyLight,sun);
  const zones=createZones(scene,renderer),fx=createEffects(scene);
  await zones.ready;
  const plazaStart=new T.Vector3(0,0,2);
  const player=plazaStart.clone();
  let hero=actor,hitFlash=0,lastStance=-1;
  function placeHero(next){
    hero=next;hero.group.userData.actorKind='hero';
    hero.group.userData.height=hero.height;scene.add(hero.group);
  }
  placeHero(actor);
  const contact=makeContactShadow(.92,.64),castShadow=makeContactShadow(1.34,.52);
  castShadow.material.opacity=.28;scene.add(contact,castShadow);
  const ring=new T.Mesh(new T.RingGeometry(.72,.80,36),new T.MeshBasicMaterial({transparent:true,color:0x80ffef,side:T.DoubleSide,depthWrite:false}));
  ring.rotation.x=-Math.PI/2;scene.add(ring);ring.visible=false;
  const lock=new T.Mesh(new T.RingGeometry(.70,.81,40),new T.MeshBasicMaterial({
    color:0xffbc62,transparent:true,opacity:.91,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-3,side:T.DoubleSide
  }));
  lock.rotation.x=-Math.PI/2;lock.visible=false;lock.renderOrder=2;lock.name='Selected combat target';scene.add(lock);
  const flakes=new Float32Array(330*3);
  for(let i=0;i<flakes.length;i+=3){flakes[i]=(Math.random()-.5)*55;flakes[i+1]=Math.random()*18;flakes[i+2]=(Math.random()-.5)*55;}
  const flakeGeo=new T.BufferGeometry();flakeGeo.setAttribute('position',new T.BufferAttribute(flakes,3));
  const motes=new T.Points(flakeGeo,new T.PointsMaterial({color:0xf5f9ff,size:.052,transparent:true,opacity:.8}));
  scene.add(motes);
  const cameraPitch=T.MathUtils.degToRad(32);
  const cameraFocus=new T.Vector3();
  const defaultDistance=15.5;
  let yaw=0,range=defaultDistance,goalRange=defaultDistance,direction=new T.Vector2(0,-1),stride=0,ringTime=0;
  let motion=null;
  const shaft=new T.Mesh(new T.ConeGeometry(.06,.68,8),new T.MeshBasicMaterial({color:0xf4dfaa}));
  const spark=new T.Mesh(new T.IcosahedronGeometry(.16),new T.MeshBasicMaterial({color:0xbcb4ff}));
  scene.add(shaft,spark);shaft.visible=spark.visible=false;
  const strideLength=3.18;
  const velocity=new T.Vector2(),requested=new T.Vector2();

  // Each mark is left at a planted foot. Reuse a small pool on mobile.
  const footMaterial=new T.MeshBasicMaterial({color:0x323841,transparent:true,opacity:0,depthWrite:false});
  const bootGeometry=new T.CircleGeometry(1,12);
  const prints=Array.from({length:10},()=>{
    const mesh=new T.Mesh(bootGeometry,footMaterial.clone());
    mesh.rotation.x=-Math.PI/2;mesh.scale.set(.08,.16,1);mesh.visible=false;
    mesh.renderOrder=2;mesh.userData.actorShadow=true;scene.add(mesh);return mesh;
  });
  let nextPrint=0;
  function plant(sole){
    const print=prints[nextPrint++%prints.length];
    print.position.copy(sole);print.position.y-=.001;
    print.rotation.z=-Math.atan2(direction.x,direction.y);
    print.userData.life=.9;print.visible=true;
  }

  const facing=new T.Vector2();
  const ray=new T.Raycaster(),floorPlane=new T.Plane(new T.Vector3(0,1,0),0);
  function allowed(x,z){
    return zones.allowed(x,z);
  }
  allowed.segment=(a,b)=>zones.clearSegment(a,b);
  function pointerRay(px,py){
    const rect=renderer.domElement.getBoundingClientRect();
    ray.setFromCamera(new T.Vector2(2*(px-rect.left)/rect.width-1,1-2*(py-rect.top)/rect.height),camera);
    return ray;
  }
  function project(at,height=0){
    const v=new T.Vector3(at.x,(at.y??0)+height,at.z).project(camera);
    return {x:(v.x+1)*50,y:(1-v.y)*50,visible:v.z<1&&v.z>-1&&Math.abs(v.x)<1.04&&Math.abs(v.y)<1.04};
  }
  // A billboard's apparent height follows camera-up even when the camera looks steeply down.
  function projectAbove(at,height){
    const top=new T.Vector3().setFromMatrixColumn(camera.matrixWorld,1).multiplyScalar(height);
    top.x+=at.x;top.y+=at.y??0;top.z+=at.z;
    return project(top);
  }
  function resize(){const w=host.clientWidth,h=host.clientHeight;renderer.setSize(w,h,false);camera.aspect=w/Math.max(1,h);camera.updateProjectionMatrix();}
  new ResizeObserver(resize).observe(host);resize();
  function aim(){
    const x=Math.sin(yaw),z=Math.cos(yaw);
    const floor=zones.floorHeight(player.x,player.z);
    cameraFocus.set(player.x-x*.75,floor+.62,player.z-z*.75);
    const horizontal=range*Math.cos(cameraPitch);
    camera.position.set(cameraFocus.x+x*horizontal,cameraFocus.y+range*Math.sin(cameraPitch),cameraFocus.z+z*horizontal);
    camera.lookAt(cameraFocus);
    camera.updateMatrixWorld();
  }
  aim();
  const markerGeometry=new T.BufferGeometry();
  markerGeometry.setAttribute('position',new T.Float32BufferAttribute([
    -.28,0,-.13,0,0,.14,0,0,.32, -.28,0,-.13,0,0,.32,-.28,0,.05,
    0,0,.14,.28,0,-.13,.28,0,.05, 0,0,.14,.28,0,.05,0,0,.32
  ],3));
  const routeMesh=new T.InstancedMesh(markerGeometry,new T.MeshBasicMaterial({color:0xffda80,transparent:true,opacity:.9,depthWrite:false,side:T.DoubleSide}),20);
  routeMesh.frustumCulled=false;routeMesh.count=0;scene.add(routeMesh);
  const pen=new T.Object3D();let trail=[],phase=0;
  function renderTrail(dt){
    if(!trail.length){routeMesh.count=0;return;}
    phase=(phase+dt*.65)%1;
    let left=.65+phase*.65,index=0,from=player;
    for(const to of trail){
      const dx=to.x-from.x,dz=to.z-from.z,len=Math.hypot(dx,dz);
      while(left<len && index<20){
        pen.position.set(from.x+left*dx/len,.105,from.z+left*dz/len);
        pen.rotation.y=Math.atan2(dx,dz);pen.updateMatrix();
        routeMesh.setMatrixAt(index++,pen.matrix);left+=1.15;
      }
      if(index===20)break;
      left-=len;from=to;
    }
    routeMesh.count=index;routeMesh.instanceMatrix.needsUpdate=true;
  }
  const mapImages=new Map(),mapReady=new Set();
  function captureMap(name){
    if(zones.current!==name)return;
    const extent=40,dimension=384,centerX=Math.round(player.x/32)*32,centerZ=Math.round(player.z/32)*32;
    const previousTile=mapImages.get(name);
    if(previousTile?.centerX===centerX&&previousTile?.centerZ===centerZ)return;
    const lens=new T.OrthographicCamera(-extent,extent,extent,-extent,.1,130);
    lens.position.set(centerX,85,centerZ);lens.up.set(0,0,-1);lens.lookAt(centerX,0,centerZ);
    const framebuffer=new T.WebGLRenderTarget(dimension,dimension,{colorSpace:T.SRGBColorSpace});
    const previous=renderer.getRenderTarget(),fog=scene.fog,hidden=[];
    const pixels=new Uint8Array(dimension*dimension*4);
    try{
      scene.traverse(o=>{
        if(o.visible&&(o.isSprite||o.isPoints||o===routeMesh||o.userData.actorShadow||o.userData.actorKind)){
          hidden.push(o);o.visible=false;
        }
      });
      scene.fog=null;renderer.setRenderTarget(framebuffer);renderer.render(scene,lens);
      renderer.readRenderTargetPixels(framebuffer,0,0,dimension,dimension,pixels);
    }finally{
      scene.fog=fog;for(const o of hidden)o.visible=true;
      renderer.setRenderTarget(previous);framebuffer.dispose();
    }
    const canvas=document.createElement('canvas');canvas.width=canvas.height=dimension;
    const ctx=canvas.getContext('2d'),img=ctx.createImageData(dimension,dimension),bytes=dimension*4;
    for(let y=0;y<dimension;y++)img.data.set(pixels.subarray((dimension-y-1)*bytes,(dimension-y)*bytes),y*bytes);
    ctx.putImageData(img,0,0);mapImages.set(name,{canvas,extent,centerX,centerZ});
  }
  const api={
    get mapImage(){if(mapReady.has(zones.current))captureMap(zones.current);return mapImages.get(zones.current);},get heading(){return Math.atan2(direction.x,-direction.y);},
    setTrail(points){trail=points.slice(1);if(!trail.length)routeMesh.count=0;},
    player,target,project,projectAbove,canWalk:allowed,
    get buildings(){return zones.blocks;},
    get landmarks(){return zones.landmarks;},get zone(){return zones.current;},
    setZone(name,entrance){
      trail=[];for(const print of prints){print.visible=false;print.userData.life=0;}zones.switchZone(name);zones.ready.then(()=>{mapReady.add(name);captureMap(name);}).catch(e=>console.error('Map overview',e));fx.clear();ringTime=0;ring.visible=false;
      const gate=zones.landmarks.find(l=>l.id===entrance&&l.to);
      const inward=gate&&gate.id!=='return'?1:-1;
      motion=null;shaft.visible=spark.visible=false;
      if(name==='town'&&!gate)player.copy(plazaStart);
      else player.set(gate?.x??0,0,gate?gate.z+inward*3:2);
      stride=0;velocity.set(0,0);lastStance=-1;hitFlash=0;
      if(name==='town' && !gate){
        const welcomeHeading=yaw+Math.PI/6;
        direction.set(Math.sin(welcomeHeading),Math.cos(welcomeHeading));
      }else direction.set(0,inward);
      flakeGeo.setDrawRange(0,name==='town'?44:name==='field'?92:55);
      motes.material.color.setHex(name==='town'?0xffedc5:name==='field'?0xffe6a5:0xb6ffbf);
      motes.material.size=name==='dungeon' ? .077 : .052;
      aim();
    },
    setEnemies:zones.setEnemies,mobLabelHeight:zones.mobLabelHeight,
    pickEnemy(px,py){return zones.pick(pointerRay(px,py));},
    pickDummy(px,py){
      if(zones.current!=='town')return null;
      const dummies=[];
      scene.traverseVisible(node=>{if(node.userData.trainingDummy)dummies.push(node);});
      const hit=pointerRay(px,py).intersectObjects(dummies,true)[0];
      if(!hit)return null;
      let station=hit.object;
      while(station&&!station.userData.trainingDummy)station=station.parent;
      if(!station)return null;
      const at=station.getWorldPosition(new T.Vector3());
      at.y=zones.floorHeight(at.x,at.z);
      return at;
    },
    markTarget(at){
      lock.visible=!!at;
      if(at)lock.position.set(at.x,zones.floorHeight(at.x,at.z)+.023,at.z);
    },
    areaFX(kind,at,radius,duration){fx.spawn(kind,at,radius,duration);},
    get yaw(){return yaw;},get zoom(){return goalRange;},
    orbit(radians){yaw+=radians;},zoomBy(amount){goalRange=T.MathUtils.clamp(goalRange+amount,12,24);},
    setActor(next){scene.remove(hero.group);hero.dispose();placeHero(next);motion=null;hitFlash=0;},
    hit(){hitFlash=1;playCombatSound('hurt','blunt',true);},
    get actorHeight(){return hero.height;},
    get playerLabel(){return hero.townPainting&&zones.current==='town'?projectAbove(player,2.22):project(player,hero.height+.19);},
    attack(at,style,color,impact,skill){
      if(motion) return false;
      const base=new T.Vector3(at.x,at.y??0,at.z),to=base.clone().setY(.95),from=player.clone().setY(1.05);
      const facing=new T.Vector2(to.x-from.x,to.z-from.z);
      if(facing.lengthSq()>.0001) direction.copy(facing.normalize());
      const shot=style==='arrow'?shaft:style==='spell'?spark:null;
      if(shot){
        shot.material.color.set(color);
        const delta=to.clone().sub(from);
        if(delta.lengthSq()>.0001)shot.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),delta.normalize());
      }
      const seconds=({thrust:.44,slice:.38,arrow:.62,chop:.74,spell:.72,swing:.62,staff:.62,slash:.54})[style]??.58;
      motion={at:base,from,to,shot,color,impact,skill,style,elapsed:0,seconds,hit:false};
      playCombatSound(skill,style);
      return true;
    },
    onGround(px,py){
      const beam=pointerRay(px,py).ray,at=new T.Vector3();
      floorPlane.constant=0;
      if(!beam.intersectPlane(floorPlane,at))return null;
      for(let i=0;i<2;i++){
        floorPlane.constant=-zones.floorHeight(at.x,at.z);
        if(!beam.intersectPlane(floorPlane,at))return null;
      }
      return at;
    },
    effect(color,at){ring.material.color.set(color);ring.position.set(at.x,.07,at.z);ringTime=.46;ring.visible=true;},
    label(){return project(target,2.2);},
    tick(dt,move,goal){
      const sin=Math.sin(yaw),cos=Math.cos(yaw);
      let dx=move.x*cos+move.y*sin, dz=-move.x*sin+move.y*cos;
      const analog=Math.hypot(dx,dz),guided=goal&&analog<.02;
      let remaining=Infinity;
      if(guided){dx=goal.x-player.x;dz=goal.z-player.z;remaining=Math.hypot(dx,dz);}
      const length=Math.hypot(dx,dz);
      const targetSpeed=motion?0:guided?Math.min(5,Math.sqrt(2*29*remaining)):analog>.04?Math.min(1,analog)*5:0;
      requested.set(dx,dz).multiplyScalar(length>.0001?targetSpeed/length:0);
      const previousSpeed=velocity.length();
      const change=requested.sub(velocity),diff=change.length(),rate=targetSpeed>=previousSpeed?23:32;
      velocity.addScaledVector(change,diff>.00001?Math.min(1,dt*rate/diff):0);
      if(motion||guided&&remaining<.045)velocity.set(0,0);
      const oldX=player.x,oldZ=player.z;
      const travel=Math.min(dt,remaining/Math.max(.0001,velocity.length()));
      const x=oldX+velocity.x*travel,z=oldZ+velocity.y*travel;
      if(allowed(x,oldZ))player.x=x;else velocity.x=0;
      if(allowed(player.x,z))player.z=z;else velocity.y=0;
      const movedX=player.x-oldX,movedZ=player.z-oldZ;
      const distance=Math.hypot(movedX,movedZ);

      const speed=distance/Math.max(.001,dt);
      if(distance>.00001){
        facing.set(movedX,movedZ).normalize();
        const angle=Math.atan2(direction.x,direction.y),delta=Math.atan2(Math.sin(Math.atan2(facing.x,facing.y)-angle),Math.cos(Math.atan2(facing.x,facing.y)-angle));
        const turn=angle+Math.sign(delta)*Math.min(Math.abs(delta),dt*17);
        direction.set(Math.sin(turn),Math.cos(turn));
        // A short analog step covers less ground; normal walking and a brisk stride share a continuous phase.
        const length=strideLength*(.62+.38*Math.min(1,speed/5));
        stride=(stride+distance/length)%1;
      }
      if(motion){
        const m=motion;m.elapsed+=dt;
        const phase=m.elapsed/m.seconds;

        if(m.shot){
          m.shot.visible=phase>=.40&&phase<.76;
          m.shot.position.lerpVectors(m.from,m.to,T.MathUtils.clamp((phase-.40)/.36,0,1));
        }
        if(!m.hit && phase>=(m.shot ? .76 : .48)){
          m.hit=true;api.effect(m.color,m.at);playCombatSound(m.skill,m.style,true);m.impact?.();
        }
        if(phase>=1){if(m.shot)m.shot.visible=false;motion=null;}
      }
      player.y=zones.floorHeight(player.x,player.z);
      hero.group.position.copy(player);
      hero.group.rotation.y=Math.atan2(direction.x,direction.y);
      hero.group.userData.attacking=Boolean(motion);
      hitFlash=Math.max(0,hitFlash-dt*4);
      hero.tick(dt,{town:zones.current==='town',yaw,speed,phase:stride,attack:motion?Math.min(1,motion.elapsed/motion.seconds):null,style:motion?.style,hit:hitFlash,heading:hero.group.rotation.y});
      contact.position.set(player.x,player.y+.007,player.z);
      castShadow.position.set(player.x+.34,player.y+.006,player.z-.23);
      castShadow.rotation.z=.55;
      const stance=stride<.5?0:1;
      if(speed>.65&&stance!==lastStance){
        const foot=player.clone(),side=stance===0?1:-1;
        foot.x+=direction.y*side*.15;foot.z-=direction.x*side*.15;
        foot.y=zones.floorHeight(foot.x,foot.z)+.004;plant(foot);lastStance=stance;
      }
      range+=(goalRange-range)*(1-Math.exp(-12*dt));aim();
      if(ringTime>0){ringTime-=dt;ring.scale.setScalar(1+(.46-ringTime)*4);ring.material.opacity=Math.max(0,ringTime/.46);ring.visible=ringTime>0;}
      for(const print of prints)if(print.visible){
        print.userData.life-=dt;print.visible=print.userData.life>0;
        print.material.opacity=.22*Math.max(0,print.userData.life/.9);
      }
      renderTrail(dt);zones.tick(dt,camera,player);fx.tick(dt);
      motes.position.set(player.x,0,player.z);
      const petals=zones.current==='town';
      for(let i=1;i<flakeGeo.drawRange.count*3&&i<flakes.length;i+=3){
        flakes[i]+=petals?-dt*(.18+i%4*.05):dt*(.19+i%4*.1);
        if(flakes[i]<0)flakes[i]=18;else if(flakes[i]>18)flakes[i]=0;
      }
      flakeGeo.attributes.position.needsUpdate=true;renderer.render(scene,camera);
    }
  };return api;
}
