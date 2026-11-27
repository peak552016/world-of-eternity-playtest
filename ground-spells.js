import * as T from './vendor/three.module.min.js';

const TAU=Math.PI*2;
const clamp=T.MathUtils.clamp;

function canvasTexture(draw){
  const canvas=document.createElement('canvas');
  canvas.width=canvas.height=512;
  const c=canvas.getContext('2d');
  c.translate(256,256);
  draw(c);
  const result=new T.CanvasTexture(canvas);
  result.colorSpace=T.SRGBColorSpace;
  return result;
}

function fissures(c){
  // A tapered, forked silhouette stays legible even on a busy stone floor.
  let seed=7293;
  const random=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
  function fracture(x,y,angle,length,width,branch){
    const pts=[[x,y,width]];
    for(let i=1;i<=7;i++){
      const a=angle+(random()-.5)*.84,step=length/7;
      x+=Math.cos(a)*step;y+=Math.sin(a)*step;
      pts.push([x,y,width*(1-i/7)]);
    }
    if(branch){
      const p=pts[3];
      fracture(p[0],p[1],angle+(random()>.5?.72:-.72),length*.44,width*.50,false);
    }
    const nx=-Math.sin(angle),ny=Math.cos(angle);
    function fill(scale,color,offset){
      c.beginPath();
      for(let i=0;i<pts.length;i++){
        const [px,py,w]=pts[i];
        if(i===0)c.moveTo(px+nx*w*scale,py+ny*w*scale+offset);
        else c.lineTo(px+nx*w*scale,py+ny*w*scale+offset);
      }
      for(let i=pts.length-1;i>=0;i--){
        const [px,py,w]=pts[i];c.lineTo(px-nx*w*scale,py-ny*w*scale+offset);
      }
      c.closePath();c.fillStyle=color;c.fill();
    }
    fill(1.45,'rgba(255,196,112,.8)',2);
    fill(1.17,'#211b1a',0);
    fill(.43,'#dd8436',0);
    fill(.14,'#ffdd9b',0);
  }
  const bruise=c.createRadialGradient(0,0,0,0,0,190);
  bruise.addColorStop(0,'rgba(30,18,13,.87)');bruise.addColorStop(.58,'rgba(47,27,12,.36)');bruise.addColorStop(1,'rgba(30,18,13,0)');
  c.fillStyle=bruise;c.fillRect(-256,-256,512,512);
  for(let j=0;j<11;j++)fracture(0,0,TAU*(j+random()*.43)/11,170+random()*80,4+random()*4,true);
}

function shockwave(c){
  const wave=c.createRadialGradient(0,0,0,0,0,253);
  wave.addColorStop(0,'rgba(186,129,81,0)');wave.addColorStop(.77,'rgba(186,129,81,0)');
  wave.addColorStop(.89,'rgba(207,158,102,.53)');wave.addColorStop(.944,'rgba(255,231,167,.95)');
  wave.addColorStop(.962,'rgba(255,199,124,.65)');wave.addColorStop(1,'rgba(186,129,81,0)');
  c.fillStyle=wave;c.fillRect(-256,-256,512,512);
}

function stoneSurface(c){
  c.fillStyle='#d6cabb';c.fillRect(-256,-256,512,512);
  let seed=4619;
  const rand=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
  for(let n=0;n<21;n++){
    const y=n*31-340;
    c.beginPath();c.moveTo(-270,y);
    for(let j=0;j<=8;j++)c.lineTo(-270+j*70,y+j*10+rand()*20);
    c.lineTo(270,y+116);c.lineTo(-270,y+47);c.closePath();
    c.fillStyle=n%3?'rgba(103,92,84,.17)':'rgba(248,238,207,.42)';c.fill();
  }
  for(let i=0;i<1500;i++){
    c.fillStyle=i%2?'rgba(78,72,66,.24)':'rgba(255,245,216,.52)';
    const size=.6+rand()*2.2;c.fillRect(rand()*512-256,rand()*512-256,size*2.6,size);
  }
  c.strokeStyle='rgba(68,62,59,.60)';c.lineWidth=1.5;
  for(let i=0;i<12;i++){
    let x=rand()*512-256,y=rand()*512-256;c.beginPath();c.moveTo(x,y);
    for(let j=0;j<4;j++){x+=5+rand()*30;y+=rand()*20-6;c.lineTo(x,y);}
    c.stroke();
  }
}

function warningMark(c){
  const wash=c.createRadialGradient(0,0,0,0,0,248);
  wash.addColorStop(0,'rgba(223,75,18,.10)');wash.addColorStop(.76,'rgba(253,117,43,.18)');
  wash.addColorStop(.94,'rgba(225,75,27,.46)');wash.addColorStop(1,'rgba(252,171,62,.16)');
  c.fillStyle=wash;c.beginPath();c.arc(0,0,248,0,TAU);c.fill();
  c.strokeStyle='#ffc36d';c.lineWidth=4;
  c.beginPath();c.arc(0,0,245,0,TAU);c.stroke();
  c.strokeStyle='#f39852';c.lineWidth=2;c.setLineDash([20,8]);c.beginPath();c.arc(0,0,227,0,TAU);c.stroke();c.setLineDash([]);
  for(let j=0;j<12;j++){
    c.save();c.rotate(TAU*j/12);c.fillStyle='#ffcf7a';c.beginPath();
    c.moveTo(-6,-219);c.lineTo(6,-219);c.lineTo(0,-202);c.closePath();c.fill();c.restore();
  }
  c.strokeStyle='#ffe9b9';c.lineWidth=4;c.beginPath();c.moveTo(-35,0);c.lineTo(-17,0);
  c.lineTo(-9,-13);c.lineTo(0,16);c.lineTo(8,-23);c.lineTo(17,0);c.lineTo(35,0);c.stroke();
}

export function paintGround(c,kind){
  c.save();
  c.lineCap='round';
  if(kind==='fire'){
    c.strokeStyle='#ffb875';c.lineWidth=2.2;
    for(let i=0;i<7;i++){
      c.save();c.rotate(TAU*i/7);c.beginPath();c.moveTo(10,-23);
      c.bezierCurveTo(52,-39,36,-66,53,-79);c.bezierCurveTo(29,-72,22,-57,26,-45);
      c.quadraticCurveTo(18,-46,14,-61);c.quadraticCurveTo(2,-38,10,-23);c.stroke();c.restore();
    }
  }else if(kind==='arrow'){
    c.strokeStyle='#cde998';c.lineWidth=1.8;
    for(let i=0;i<5;i++){
      const a=i*2.4,r=i===0?0:40+i*6,x=Math.cos(a)*r,y=Math.sin(a)*r;
      c.beginPath();c.arc(x,y,10,0,TAU);c.moveTo(x-14,y);c.lineTo(x+14,y);
      c.moveTo(x,y-14);c.lineTo(x,y+14);c.stroke();
    }
  }else if(kind==='holy'||kind==='ghost'){
    c.strokeStyle=kind==='holy'?'#ffdc94':'#d6bbff';c.lineWidth=2;
    for(let i=0;i<6;i++){
      c.save();c.rotate(TAU*i/6);c.beginPath();c.moveTo(0,-9);
      c.quadraticCurveTo(-27,-39,0,-76);c.quadraticCurveTo(27,-39,0,-9);c.stroke();c.restore();
    }
  }
  c.restore();
}

export function quakeFactory(){
  const stamps=new Map(),plane=new T.PlaneGeometry(1,1);
  const slabGeometry=new T.CylinderGeometry(.79,1,.8,5,1);
  const chipGeometry=new T.TetrahedronGeometry(.6);
  const pose=new T.Object3D();
  const stamp=(id,paint)=>{
    if(!stamps.has(id))stamps.set(id,canvasTexture(paint));
    return stamps.get(id);
  };
  return function quake(kind,at,radius,duration){
    const group=new T.Group(), materials=[], batches=[];
    group.name=kind;
    group.position.set(at.x,.065,at.z);
    const warning=kind==='quake-warning';
    const life=Number.isFinite(duration)&&duration>0?duration:(warning?1.35:.91);
    function decal(id,paint,layer){
      const material=new T.MeshBasicMaterial({map:stamp(id,paint),transparent:true,depthWrite:false,side:T.DoubleSide,fog:false,toneMapped:false});
      const mesh=new T.Mesh(plane,material);
      mesh.name=id;mesh.rotation.x=-Math.PI/2;mesh.position.y=layer*.012;
      mesh.renderOrder=2+layer;materials.push(material);group.add(mesh);return mesh;
    }
    const mark=decal(warning?'tremor warning':'fractures',warning?warningMark:fissures,0);
    mark.scale.setScalar(radius*2);
    const waves=Array.from({length:warning?1:3},(_,i)=>decal('shock front',shockwave,i+1));
    let slabs,chips;
    function rocks(geometry,colors,count){
      const material=new T.MeshLambertMaterial({color:0xffffff,map:stamp('stone surface',stoneSurface),flatShading:true,transparent:true,depthWrite:true});
      const mesh=new T.InstancedMesh(geometry,material,count);
      mesh.frustumCulled=false;
      for(let i=0;i<count;i++)mesh.setColorAt(i,new T.Color(colors[i%colors.length]));
      mesh.instanceColor.needsUpdate=true;
      group.add(mesh);materials.push(material);batches.push(mesh);return mesh;
    }
    if(!warning){
      slabs=rocks(slabGeometry,[0x6c5c4c,0x856d54,0x8e7660,0x554d47],17);
      chips=rocks(chipGeometry,[0xa0886a,0x735b4d,0xc99b60],24);
    }
    function animate(t){
      if(warning){
        mark.material.opacity=.72+.20*Math.sin(t*Math.PI*4);
        waves[0].scale.setScalar(2*radius*(1-.78*t));
        waves[0].material.opacity=.41+.49*t;
        return;
      }
      mark.scale.setScalar(2*radius*(.38+.62*Math.min(1,t*3.8)));
      mark.material.opacity=Math.min(1,(1-t)*5);
      waves.forEach((wave,i)=>{
        const u=clamp((t-i*.235)/.52,0,1);
        wave.visible=u>0&&u<1;
        wave.scale.setScalar(2*radius*(.08+.92*u));
        wave.material.opacity=Math.min(1,10*u)*(1-u)*.96;
      });
      slabs.material.opacity=chips.material.opacity=Math.min(1,(1-t)*6.5);
      for(let i=0;i<slabs.count;i++){
        const a=i*2.4,dist=.12+.68*((i*.618)%1);
        const u=clamp((t-dist*.29)/.68,0,1);
        const h=Math.sin(Math.PI*u), s=radius*(.075+(i%3)*.023);
        pose.position.set(Math.cos(a)*dist*radius,s*(.15+.95*h),Math.sin(a)*dist*radius);
        pose.rotation.set(Math.sin(a)*h*.59,-a,Math.cos(a)*h*.56);
        pose.scale.set(s*(1.1+i%2*.55),s*(.04+1.65*h),s*.84).multiplyScalar(.001+.999*Math.min(1,12*u,8*(1-u)));
        pose.updateMatrix();slabs.setMatrixAt(i,pose.matrix);
      }
      for(let i=0;i<chips.count;i++){
        const a=i*2.4+.5,u=clamp((t-(i%3)*.17)/.65,0,1),lift=4*u*(1-u);
        const d=radius*(.08+(.30+.49*((i*.41)%1))*u),s=radius*(.018+.026*(i%3)/2);
        pose.position.set(Math.cos(a)*d,radius*(.03+lift*(.16+.18*((i*.53)%1))),Math.sin(a)*d);
        pose.rotation.set(a+4*u,a-3*u,2*u);
        pose.scale.setScalar(s*lift);pose.updateMatrix();chips.setMatrixAt(i,pose.matrix);
      }
      slabs.instanceMatrix.needsUpdate=true;chips.instanceMatrix.needsUpdate=true;
    }
    animate(0);
    return {group,materials,batches,age:0,life,animate};
  };
}

