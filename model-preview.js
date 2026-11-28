import * as T from './vendor/three.module.min.js';
import {createWorldActor} from './world-actors.js';

import {createIllustratedTurn} from './creator-turn.js';
import {isTripoSwordman} from './tripo-swordman.js';
import {engraveSeal} from './creator-seal.js';

const reviewWorldActor=['cc0','mesh'].includes(new URLSearchParams(location.search).get('actors'));

async function createFigure(profile){
  if(!reviewWorldActor&&!isTripoSwordman(profile))return createIllustratedTurn(profile);
  const actor=await createWorldActor(profile,{preview:true});
  const group=actor.group;group.scale.multiplyScalar(.91/actor.height);
  group.userData.pose=(yaw,phase,weight,dt)=>{
    group.rotation.y=yaw;actor.tick(dt,{speed:weight*4.7,phase,attack:null,hit:0,heading:yaw});
  };
  group.userData.release=()=>actor.dispose();
  return group;
}

export function createModelPreview(){
  const canvas=document.getElementById('paper'),message=document.getElementById('modelLoad'),slider=document.getElementById('modelZoom');
  const seal=engraveSeal(document.getElementById('creatorSeal'));
  const dust=document.querySelector('.seal-dust');
  for(let i=0;i<25;i++){
    const mote=document.createElement('i');
    mote.style.left=((i*47+3)%100)+'%';mote.style.top=((i*37+5)%100)+'%';
    mote.style.setProperty('--size',(i%6===0?3:1.5)+'px');
    mote.style.setProperty('--delay',(-i*1.17)+'s');dust.append(mote);
  }
  const scene=new T.Scene(),rig=new T.Group(),camera=new T.OrthographicCamera(-1,1,1,-1,.02,12);
  scene.add(rig);
  let renderer,figure,visible=false,lastTick=0;
  const still=matchMedia('(prefers-reduced-motion: reduce)');
  const restPitch=reviewWorldActor ? .075 : .15;
  let yaw=0,pitch=restPitch,zoom=1,dirty=0,requestId=0,lastProfile='';
  const fingers=new Map();
  const turnStep=Math.PI/12;
  let targetYaw=0;
  const walkButton=document.getElementById('modelWalk');
  let walking=false,cycle=0,walkBlend=0;
  function setWalking(on){
    walking=on;walkButton.setAttribute('aria-pressed',String(on));
    walkButton.textContent=on?'หยุดเดิน':'ลองเดิน';schedule();
  }
  walkButton.onclick=()=>setWalking(!walking);
  const pedestal=new T.Mesh(new T.CylinderGeometry(.35,.326,.034,96),new T.MeshStandardMaterial({color:0x16393d,roughness:.76,metalness:.25}));
  pedestal.position.y=-.017;scene.add(pedestal);
  const rim=new T.Mesh(new T.TorusGeometry(.342,.004,8,96),new T.MeshStandardMaterial({color:0x98d6c1,metalness:.68,roughness:.35}));
  rim.rotation.x=Math.PI/2;rim.position.y=.001;scene.add(rim);
  const sealTexture=new T.CanvasTexture(seal);
  sealTexture.colorSpace=T.SRGBColorSpace;
  const baseMark=new T.Mesh(new T.PlaneGeometry(.87,.87),new T.MeshBasicMaterial({map:sealTexture,transparent:true,opacity:.9,depthWrite:false}));
  baseMark.rotation.x=-Math.PI/2;baseMark.position.y=.0015;scene.add(baseMark);
  const lamp=new T.DirectionalLight(0xffebd9,1.72);lamp.position.set(-2,4,3.6);
  const rimLight=new T.DirectionalLight(0xc3dbff,1.4);rimLight.position.set(2.2,3,-2.4);
  scene.add(lamp,rimLight,new T.HemisphereLight(0xfff4e9,0xb3a3af,1.52));
  const brush=document.createElement('canvas');brush.width=brush.height=64;
  const ctx=brush.getContext('2d'),fade=ctx.createRadialGradient(32,32,0,32,32,31);
  fade.addColorStop(0,'#161722d4');fade.addColorStop(.48,'#22222c78');fade.addColorStop(1,'#22222c00');ctx.fillStyle=fade;ctx.fillRect(0,0,64,64);
  const contact=new T.Mesh(new T.PlaneGeometry(.57,.37),new T.MeshBasicMaterial({map:new T.CanvasTexture(brush),transparent:true,depthWrite:false}));
  contact.rotation.x=-Math.PI/2;contact.position.y=.0004;contact.material.opacity=.50;rig.add(contact);
  function render(now=performance.now()){
    dirty=0;if(!visible||!renderer||canvas.clientWidth<1)return;
    // One character on a fitting-room pedestal needs fewer frames than the active game.
    const turning=Math.abs(targetYaw-yaw)>.0001;
    if(lastTick&&!turning&&!fingers.size&&now-lastTick<1000/30&&!still.matches){schedule();return;}
    const w=canvas.clientWidth,h=canvas.clientHeight,aspect=w/h;
    const dpr=Math.min(2.5,Math.max(1.5,window.devicePixelRatio||1),2160/Math.max(w,h));
    if(canvas.width!==Math.floor(w*dpr)||canvas.height!==Math.floor(h*dpr)){
      renderer.setPixelRatio(dpr);renderer.setSize(w,h,false);
    }
    const half=Math.max(.59,.44/aspect)/zoom;
    camera.left=-half*aspect;camera.right=half*aspect;camera.top=half;camera.bottom=-half;
    const target=.49+(zoom-1)*.37;
    camera.position.set(0,target+2.9*Math.sin(pitch),2.9*Math.cos(pitch));camera.lookAt(0,target,0);camera.updateProjectionMatrix();
    

    const animate=((reviewWorldActor&&!still.matches)||walking||walkBlend>.001)&&!document.hidden&&figure;
    const dt=lastTick?Math.min(.08,(now-lastTick)/1000):0;
    if(animate){
      walkBlend+=((walking?1:0)-walkBlend)*(1-Math.exp(-dt*9));
      cycle=(cycle+dt*1.05*walkBlend)%1;
      if(!walking&&walkBlend<=.001){walkBlend=0;cycle=0;}
    }
    yaw=still.matches?targetYaw:T.MathUtils.lerp(yaw,targetYaw,1-Math.exp(-dt*22));
    if(Math.abs(targetYaw-yaw)<.0001)yaw=targetYaw;
    lastTick=now;
    figure?.userData.pose(yaw,cycle,walkBlend,animate?dt:0);
    renderer.render(scene,camera);
    if(animate||yaw!==targetYaw)schedule();
  }
  function schedule(){if(visible&&!dirty)dirty=requestAnimationFrame(render);}
  function rotate(amount){
    if(yaw===targetYaw)lastTick=performance.now();
    targetYaw+=amount;schedule();
  }
  function setZoom(value){zoom=T.MathUtils.clamp(value,1,1.75);slider.value=String(zoom);schedule();}
  document.getElementById('rotatePrev').onclick=()=>rotate(-turnStep);
  document.getElementById('rotateNext').onclick=()=>rotate(turnStep);
  slider.oninput=()=>setZoom(Number(slider.value));
  const separation=()=>{const [a,b]=fingers.values();return b?Math.hypot(a.x-b.x,a.y-b.y):0;};
  canvas.onpointerdown=e=>{if(e.button!==0)return;canvas.setPointerCapture(e.pointerId);fingers.set(e.pointerId,{x:e.clientX,y:e.clientY});};
  canvas.onpointermove=e=>{
    const p=fingers.get(e.pointerId);if(!p)return;const gap=separation(),dx=e.clientX-p.x,dy=e.clientY-p.y;
    fingers.set(e.pointerId,{x:e.clientX,y:e.clientY});
    if(gap>1)setZoom(zoom*separation()/gap);
    else{pitch=T.MathUtils.clamp(pitch+dy*.003,-.07,.26);rotate(dx*Math.PI*2/Math.max(200,canvas.clientWidth));yaw=targetYaw;}
  };
  canvas.onlostpointercapture=e=>fingers.delete(e.pointerId);
  canvas.addEventListener('wheel',e=>{e.preventDefault();setZoom(zoom*Math.exp(-e.deltaY*.001));},{passive:false});
  canvas.onkeydown=e=>{if(!['ArrowLeft','ArrowRight','Home'].includes(e.key))return;e.preventDefault();
    if(e.key==='Home'){targetYaw=yaw=0;pitch=restPitch;setZoom(1);}else rotate((e.key==='ArrowLeft'?-1:1)*turnStep);};
  new ResizeObserver(schedule).observe(canvas);
  canvas.addEventListener('webglcontextrestored',schedule);

  document.addEventListener('visibilitychange',()=>{lastTick=0;schedule();});
  still.addEventListener('change',schedule);
  function removeFigure(){
    if(!figure)return;
    rig.remove(figure);figure.userData.release();figure=null;
  }
  async function update(profile){
    if(!profile)return;
    const currentProfile={...profile};
    if(!visible)return;
    const signature=[profile.job,profile.gender,profile.hair,profile.skin,profile.eyes,profile.lips].join('/');
    if(lastProfile===signature){schedule();return;}
    lastProfile=signature;
    const request=++requestId;
    canvas.setAttribute('aria-busy','true');
    message.hidden=false;message.textContent='กำลังเตรียมตัวละคร…';
    schedule();
    try{
      if(!renderer){
        renderer=new T.WebGLRenderer({canvas,alpha:true,antialias:true,powerPreference:'low-power'});
        renderer.setClearColor(0,0);
      }
      const next=await createFigure(currentProfile);
      if(request!==requestId){next.userData.release();return;}
      removeFigure();figure=next;figure.userData.profile=profile.job+'-'+profile.gender;
      rig.add(figure);message.hidden=true;schedule();
    }catch(error){
      if(request!==requestId)return;
      console.error(error);
      lastProfile='';message.hidden=false;message.textContent='โหลดภาพตัวละครไม่สำเร็จ';
    }finally{if(request===requestId)canvas.setAttribute('aria-busy','false');}
  }
  return {update,show(profile){visible=true;lastTick=0;return update(profile);},hide(){
    visible=false;setWalking(false);cycle=walkBlend=lastTick=0;fingers.clear();if(dirty)cancelAnimationFrame(dirty);dirty=0;
  }};
}
