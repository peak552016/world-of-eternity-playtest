import * as T from './vendor/three.module.min.js';
import {quakeFactory,paintGround} from './ground-spells.js';

const TAU=Math.PI*2;
const styles={
  fire:[0xff7430,0xffe69d], ice:[0x70d9fa,0xe2ffff], lightning:[0x8187ff,0xeaffff],
  holy:[0xffcf70,0xffffe3], wind:[0x70dac5,0xd9ffd7], earth:[0xbc966e,0xffcf83],
  slash:[0xf4b373,0xffe9b9], poison:[0x9f6ad6,0xd6f987], arrow:[0xabcb7b,0xffe8a3],
  warning:[0xd94532,0xff8060], ghost:[0xa57be8,0xf1e2ff]
};
function element(value){
  if(value==='quake-warning'||value==='quake')return value;
  if(Object.hasOwn(styles,value))return value;
  const id=String(value).toUpperCase();
  if(/EARTH.?QUAKE/.test(id))return 'quake';
  if(/NAPALM|GHOST/.test(id))return 'ghost';
  if(/THUNDER|LIGHTNING/.test(id))return 'lightning';
  if(/COLD|FROST|ICE/.test(id))return 'ice';
  if(/FIRE|MAGNUM/.test(id))return 'fire';
  if(/HOLY|HEAL|BLESS|DIVINA|RUWACH/.test(id))return 'holy';
  if(/SHOWER|ARROW|CHARGEARROW/.test(id))return 'arrow';
  if(/POISON|VENOM/.test(id))return 'poison';
  if(/SAND|CART/.test(id))return 'earth';
  if(/WIND|GALE/.test(id))return 'wind';
  return 'slash';
}
// Ground sigils mark the real hit footprint. Atmospheric particles stay inside it.
function sigil(color,kind) {
  const canvas=document.createElement('canvas');canvas.width=canvas.height=256;
  const c=canvas.getContext('2d');c.translate(128,128);
  c.strokeStyle='#'+color.toString(16).padStart(6,'0');c.fillStyle=c.strokeStyle;
  const ring=(r,w,dash=[])=>{c.setLineDash(dash);c.lineWidth=w;c.beginPath();c.arc(0,0,r,0,TAU);c.stroke();};
  const glow=c.createRadialGradient(0,0,5,0,0,125);
  const rgb=[(color>>16)&255,(color>>8)&255,color&255].join(',');
  glow.addColorStop(0,'rgba('+rgb+',.05)');glow.addColorStop(.80,'rgba('+rgb+',.13)');glow.addColorStop(.97,'rgba('+rgb+',.34)');glow.addColorStop(1,'rgba('+rgb+',0)');
  c.fillStyle=glow;c.fillRect(-128,-128,256,256);
  ring(122,3);ring(114,2,kind==='warning'?[14,6]:[28,5,4,4]);c.setLineDash([]);
  const n=kind==='warning'?8:6;
  for(let i=0;i<n;i++){
    c.save();c.rotate(TAU*i/n);c.beginPath();
    c.moveTo(0,-111);c.lineTo(4,-105);c.lineTo(0,-96);c.lineTo(-4,-105);c.closePath();c.stroke();
    c.restore();
  }
  paintGround(c,kind);
  const texture=new T.CanvasTexture(canvas);texture.colorSpace=T.SRGBColorSpace;return texture;
}
export function createEffects(scene){
  const live=[],textures=new Map(),up=new T.Vector3(0,1,0),makeQuake=quakeFactory();
  const geo={
    plate:new T.PlaneGeometry(1,1), needle:new T.ConeGeometry(.55,1,5), crystal:new T.OctahedronGeometry(.5),
    stone:new T.DodecahedronGeometry(.5), trail:new T.CylinderGeometry(.5,.5,1,5),
    arc:new T.TorusGeometry(1,.055,5,28,Math.PI*1.35)
  };
  const spellRows={fire:0,ice:1,holy:2,lightning:1,wind:3,poison:3};
  const paintedFrames=[];
  new T.TextureLoader().load('./art/scenery/magic-blooms.webp',sheet=>{
    sheet.colorSpace=T.SRGBColorSpace;
    for(let i=0;i<16;i++){
      const frame=sheet.clone();frame.repeat.set(.25,.25);frame.offset.set(i%4*.25,(3-Math.floor(i/4))*.25);
      frame.needsUpdate=true;paintedFrames.push(frame);
    }
  });
  function end(f){
    scene.remove(f.group);
    for(const material of f.materials)material.dispose();
    for(const obj of f.batches)obj.dispose();
  }
  function track(effect){
    if(live.length>=16)end(live.shift());
    scene.add(effect.group);live.push(effect);
  }
  function spawn(value,at,radius,duration){
    if(!at||!Number.isFinite(at.x)||!Number.isFinite(at.z)||!Number.isFinite(radius)||radius<=0)return;
    const kind=element(value),warning=kind==='warning';
    if(kind==='quake'||kind==='quake-warning'){track(makeQuake(kind,at,radius,duration));return;}
    const [main,accent]=styles[kind],group=new T.Group(),materials=[],batches=[];
    group.position.set(at.x,.055,at.z);
    function material(color,opacity=1,map=null){
      const m=new T.MeshBasicMaterial({color,map,transparent:true,opacity,depthWrite:false,side:T.DoubleSide,toneMapped:false,fog:false});
      materials.push(m);return m;
    }
    if(!textures.has(kind))textures.set(kind,sigil(main,kind));
    const glow=material(0xffffff,.94,textures.get(kind));
    const plate=new T.Mesh(geo.plate,glow);plate.rotation.x=-Math.PI/2;plate.scale.set(radius*2,radius*2,1);group.add(plate);
    const core=material(main),rim=material(accent);
    const count=warning?0:kind==='lightning'?16:kind==='arrow'?12:10;
    const geometry=({fire:'needle',ice:'crystal',earth:'stone',arrow:'needle',holy:'trail',wind:'arc',slash:'arc',poison:'stone',lightning:'trail',ghost:'arc'})[kind];
    const pose=new T.Object3D();
    let particles, sparks;
    if(count){
      particles=new T.InstancedMesh(geo[geometry],core,count);particles.frustumCulled=false;
      sparks=new T.InstancedMesh(geo.crystal,rim,16);sparks.frustumCulled=false;
      group.add(particles,sparks);batches.push(particles,sparks);
    }
    const artRow=spellRows[kind];
    let bloom=null;
    if(artRow!=null && paintedFrames.length===16){
      const ink=new T.SpriteMaterial({map:paintedFrames[artRow*4],transparent:true,depthWrite:false,toneMapped:false,fog:false});
      materials.push(ink);bloom=new T.Sprite(ink);bloom.renderOrder=3;group.add(bloom);
      if(kind==='fire'||kind==='poison')particles.visible=false;
    }
    const life=Number.isFinite(duration)&&duration>0?duration:(warning ? .68 : 1.05);
    function animate(t){
      plate.rotation.z=(warning?1:0.5)*t;
      glow.opacity=warning ? .68+.26*Math.cos(12*t) : Math.min(1,(1-t)*3);
      if(warning)return;
      if(bloom){
        const frame=Math.min(3,Math.floor(t*4));
        bloom.material.map=paintedFrames[artRow*4+frame];
        bloom.material.opacity=Math.min(1,(1-t)*5);
        const span=Math.max(2,radius*1.9);
        bloom.scale.setScalar(span*(.8+.2*t));bloom.position.y=.6+span*.16;
      }
      const power=Math.sin(Math.PI*t),flash=T.MathUtils.clamp(1.45-t*1.4,0,1);
      core.opacity=flash;rim.opacity=Math.max(.02,power);
      for(let i=0;i<count;i++){
        const a=i*2.4,d=radius*(.19+.68*((i*.618)%1)),wave=T.MathUtils.clamp((t-(i%3)*.045)/.8,0,1);
        let x=d*Math.cos(a),z=d*Math.sin(a),y=.1+power,sz=.3,sy=1,rz=0,rx=0,ry=a;
        if(kind==='lightning'){
          const strand=Math.floor(i/4),j=i%4,phase=strand*1.56;
          const point=k=>{
            const span=radius*.63;
            return new T.Vector3(Math.cos(phase)*span+Math.sin(phase+k*2.6)*.23,k*.92,Math.sin(phase)*span+Math.cos(phase+k*1.9)*.21);
          };
          const start=point(j),dest=point(j+1),delta=dest.clone().sub(start);
          pose.position.copy(start).lerp(dest,.5);pose.quaternion.setFromUnitVectors(up,delta.clone().normalize());
          pose.scale.set(.075,delta.length(),.075).multiplyScalar(t>.12&&t<.79?1:.001);
          pose.updateMatrix();particles.setMatrixAt(i,pose.matrix);continue;
        }
        if(kind==='arrow'){
          y= Math.max(.19,4.7-6.3*wave);x+=(1-wave)*1.2;z-=(1-wave)*.8;
          sy=1.14;sz=.115;rz=.28+Math.PI;rx=.13;
        }else if(kind==='ice'){
          y=.09+1.25*Math.sin(wave*Math.PI);sy=.05+2.1*Math.sin(wave*Math.PI);sz=.48;rz=Math.cos(a)*.27;
        }else if(kind==='fire'){
          sy=.1+2.15*power;y=.10+sy*.49;sz=.4+power*.48;rz=.22*Math.cos(a+t*5);
        }else if(kind==='holy'){
          sy=.1+3*power;y=sy*.48;sz=.075+power*.045;
        }else if(kind==='ghost'){
          const angle=a+t*4,span=radius*(.21+.1*(i%3))*(1-.45*t);
          x=Math.cos(angle)*span*.65;z=Math.sin(angle)*span*.65;
          y=.16+.55*i/count+power*.7;rx=Math.PI/2+.7*Math.cos(a);rz=angle;sy=sz=span;
        }else if(kind==='wind'||kind==='slash'){
          const spin=a+t*(kind==='wind'?7:-5),span=radius*(.32+(i%3)*.17);
          x=.1*Math.cos(spin);z=.1*Math.sin(spin);y=.25+(i%3)*.26;
          rx=Math.PI/2+(kind==='wind'?.13:.36)*Math.sin(a);ry=0;rz=spin;sz=span;sy=span;
        }else if(kind==='earth'){
          x*=.4+t;z*=.4+t;y=.1+2*power;sz=.18+power*.44;sy=sz*(1+i%2);rz=a+t*4;
        }else if(kind==='poison'){
          y=.13+wave*1.65;x+=.22*Math.sin(a+wave*4);sz=.12+.55*power;sy=sz;rz=a+t;
        }
        pose.position.set(x,y,z);pose.rotation.set(rx,ry,rz);pose.scale.set(sz,sy,sz);pose.updateMatrix();particles.setMatrixAt(i,pose.matrix);
      }
      for(let i=0;i<16;i++){
        const a=i*2.4,dist=radius*(.1+.85*t);
        pose.position.set(Math.cos(a)*dist,.10+(.60+i%4*.20)*power,Math.sin(a)*dist);
        pose.rotation.set(0,a,t*4);pose.scale.setScalar(.045+.12*power);pose.updateMatrix();sparks.setMatrixAt(i,pose.matrix);
      }
      particles.instanceMatrix.needsUpdate=true;sparks.instanceMatrix.needsUpdate=true;
    }
    animate(0);track({group,materials,batches,age:0,life,animate});
  }
  return {spawn,tick(dt){for(let i=live.length-1;i>=0;i--){const f=live[i];f.age+=dt;if(f.age>=f.life){end(f);live.splice(i,1);}else f.animate(f.age/f.life);}},
    clear(){for(const f of live)end(f);live.length=0;}};
}
