import * as T from './vendor/three.module.min.js';
import {createArchitecture} from './architecture.js';
import {buildTownSquare,townFloorHeight} from './town-layout.js';

import {maps,fieldGates,dungeonGate} from './map-scale.js';
const palette={
  town:{fog:0xb6deeb,density:.009,tile:4.8},
  field:{fog:0xd0ecd5,density:.012,tile:5.8},
  dungeon:{fog:0x7fa8b6,density:.019,tile:6.1}
};
function randomFrom(seed){
  return ()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296;};
}
function painting(w,h,draw){
  const c=document.createElement('canvas');c.width=w;c.height=h;
  draw(c.getContext('2d'),w,h);
  const t=new T.CanvasTexture(c);t.colorSpace=T.SRGBColorSpace;return t;
}
function radial(){
  return painting(96,96,(c,w,h)=>{
    const gradient=c.createRadialGradient(w/2,h/2,1,w/2,h/2,w/2);
    gradient.addColorStop(0,'rgba(255,255,255,1)');gradient.addColorStop(.48,'rgba(255,255,255,.68)');gradient.addColorStop(1,'rgba(255,255,255,0)');
    c.fillStyle=gradient;c.fillRect(0,0,w,h);
  });
}
function makeWater(){
  const rnd=randomFrom(139);
  const t=painting(256,512,(c,w,h)=>{
    const g=c.createLinearGradient(0,0,w,0);
    for(const [at,col] of [[0,'#b1b77d'],[.05,'#d6ca94'],[.12,'#85c9bf'],[.32,'#55bfc0'],[.6,'#38afb9'],[.85,'#78c8c1'],[.94,'#b2d5b5'],[1,'#bab887']])g.addColorStop(at,col);
    c.fillStyle=g;c.fillRect(0,0,w,h);
    for(let i=0;i<48;i++){
      const x=rnd()*w,y=rnd()*h,r=3+rnd()*10;
      c.fillStyle=i%2?'#75b4a4a0':'#488f9a70';c.beginPath();c.ellipse(x,y,r,r*.53,.22,0,Math.PI*2);c.fill();
      c.strokeStyle='#d3edce88';c.lineWidth=1.4;c.beginPath();c.ellipse(x-1,y-1,r,r*.55,.22,3.6,5.7);c.stroke();
    }
    for(let i=0;i<320;i++){
      let x=rnd()*w,y=rnd()*h;const u=x/w;
      c.strokeStyle=u<.12||u>.91?'#f5ebca83':i%3?'#c7f0d783':'#5dacc290';c.lineWidth=.8+rnd()*2;
      c.beginPath();c.moveTo(x,y);c.quadraticCurveTo(x+9,y-2-rnd()*3,x+5+rnd()*22,y);c.stroke();
    }
  });
  t.wrapT=T.RepeatWrapping;return t;
}
const xyPlane=new T.PlaneGeometry(1,1);
function strip(group,points,widths,material,stretch=1){
  const vert=[],uv=[],idx=[];let run=0;
  for(let i=0;i<points.length;i++){
    const [x,z]=points[i],p=points[Math.max(0,i-1)],n=points[Math.min(i+1,points.length-1)];
    if(i)run+=Math.hypot(x-p[0],z-p[1]);
    const dx=n[0]-p[0],dz=n[1]-p[1],len=Math.hypot(dx,dz)||1,h=widths[i]*.5;
    const nx=-dz/len*h,nz=dx/len*h;
    vert.push(x-nx,.045,z-nz,x+nx,.045,z+nz);uv.push(0,run/stretch,1,run/stretch);
    if(i){const a=2*i-2;idx.push(a,a+1,a+2,a+1,a+3,a+2);}
  }
  const geom=new T.BufferGeometry();geom.setAttribute('position',new T.Float32BufferAttribute(vert,3));
  geom.setAttribute('uv',new T.Float32BufferAttribute(uv,2));geom.setIndex(idx);
  material.transparent=true;material.depthWrite=false;
  material.onBeforeCompile=shader=>{
    shader.fragmentShader=shader.fragmentShader.replace('#include <alphamap_fragment>',[
      '#include <alphamap_fragment>',
      'float bank = min(vMapUv.x,1.0-vMapUv.x);',
      'float grain = .021*sin(vMapUv.y*49.0 + sin(vMapUv.y*23.0)) + .010*sin(vMapUv.y*118.0);',
      'diffuseColor.a *= smoothstep(.002,.113,bank+grain);'
    ].join('\n'));
  };
  const obj=new T.Mesh(geom,material);group.add(obj);return obj;
}
function ribbon(group){
  const a=new T.Vector3(-3.2,3.74,-9.4),b=new T.Vector3(3.2,3.74,-9.4);
  const lr=t=>a.clone().lerp(b,t).add(new T.Vector3(0,-.63*Math.sin(Math.PI*t),0));
  const cord=new T.BufferGeometry().setFromPoints(Array.from({length:26},(_,i)=>lr(i/25)));
  group.add(new T.Line(cord,new T.LineBasicMaterial({color:0x735c65,transparent:true,opacity:.86})));
  const vert=[],color=[];
  for(let i=0;i<=17;i++){
    const t=.026+i*.055,p=lr(t),q=lr(t+.038),m=p.clone().lerp(q,.54),h=.29+(i%3)*.045;
    vert.push(p.x,p.y,p.z,q.x,q.y,q.z,m.x+.052,m.y-h,m.z+.025);
    const col=new T.Color([0xe68c88,0xf2d892,0x7ca9b6,0xb2a0c5][i%4]);for(let n=0;n<3;n++)color.push(col.r,col.g,col.b);
  }
  const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(vert,3));g.setAttribute('color',new T.Float32BufferAttribute(color,3));group.add(new T.Mesh(g,new T.MeshBasicMaterial({vertexColors:true,side:T.DoubleSide})));
}
export function paintedLandscapes(renderer) {
  const textures=new Map(),loader=new T.TextureLoader();
  const soft=radial(),water=makeWater(),architecture=createArchitecture(renderer);
  const ready=new Map();
  const anisotropy=Math.min(6,renderer.capabilities.getMaxAnisotropy());
  function asset(id,tiled=false){
    if(!textures.has(id)){
      let resolve,reject;
      const loaded=new Promise((ok,fail)=>{resolve=ok;reject=fail;});
      // Adjacent maps may start loading after the player is already walking.
      loaded.catch(()=>{});
      const url=id==='street-paving'?'./art/scenery/sunstone-paving.webp':'./art/scenery/'+id+'.webp';
      const texture=loader.load(url,()=>resolve(texture),undefined,reject);
      texture.colorSpace=T.SRGBColorSpace;texture.anisotropy=anisotropy;
      if(tiled)texture.wrapS=texture.wrapT=T.RepeatWrapping;
      textures.set(id,texture);ready.set(id,loaded);
    }
    return textures.get(id);
  }
  function create(name) {
    const group=new T.Group(),blocks=[],surfaces=new Set();
    const rng=randomFrom({town:832,field:193,dungeon:698}[name]);
    const tone=palette[name],isTown=name==='town',isField=name==='field';
    function use(id,tile=false){surfaces.add(id);return asset(id,tile);}
    const {halfX,halfZ}=maps[name],widthX=2*halfX+32,depthZ=2*halfZ+32;
    const groundTex=use(isTown?'field-ground':name+'-ground',true);
    const ground=new T.Mesh(new T.PlaneGeometry(widthX,depthZ),new T.MeshBasicMaterial({map:groundTex,color:isTown?0xeaf7d0:isField?0xecefdc:0xe2e4ed}));
    const uv=ground.geometry.attributes.uv;
    for(let i=0;i<uv.count;i++)uv.setXY(i,uv.getX(i)*widthX/tone.tile,uv.getY(i)*depthZ/tone.tile);
    const wash=isTown?'vec3(.42,.53,.25)':isField?'vec3(.37,.48,.20)':'vec3(.22,.30,.38)';
    ground.material.customProgramCacheKey=()=>name+'-wash';
    ground.material.onBeforeCompile=shader=>{
      shader.fragmentShader=shader.fragmentShader.replace('#include <map_fragment>','#include <map_fragment>\n diffuseColor.rgb=mix(diffuseColor.rgb,'+wash+',.24);');
    };
    ground.rotation.x=-Math.PI/2;group.add(ground);
    const mix=(tex,color,opacity=1)=>new T.MeshBasicMaterial({map:tex,color,transparent:true,opacity,depthWrite:false});
    const shadeMat=mix(soft,isTown?0x5c607e:isField?0x697949:0x4b4268,.48);
    const sunMat=mix(soft,0xffcc72,.24),fungusMat=mix(soft,0xb7b0ff,.28);
    const pathMat=isField?new T.MeshBasicMaterial({map:use('field-path',true),side:T.DoubleSide,color:0xf2dfbe}):null;
    function decal(x,z,w,d,m,y=.033){
      const tile=new T.Mesh(xyPlane,m);tile.position.set(x,y,z);tile.rotation.x=-Math.PI/2;tile.scale.set(w,d,1);tile.renderOrder=1;group.add(tile);return tile;
    }
    const distantShadows=[];
    const solid=architecture.zone(group,blocks,(x,z,w,d)=>{
      decal(x+.12*w,z-.16*d,w*1.2,d*1.25,shadeMat,.032);
      decal(x+.02*w,z,w*.82,d*.81,shadeMat,.034);
    });
    const flowers=[],planters=[],festivalBeds=[];
    let fountainTime;
        function fountainWater(x,z,size){
      const origin=new T.Group();origin.position.set(x,0,z);origin.scale.setScalar(size);group.add(origin);
      fountainTime={value:0};
      const disk=new T.CircleGeometry(1,48);
      for(const [h,r,lower] of [[.520,.795,1],[1.193,.347,0]]){
        const water=new T.ShaderMaterial({
          uniforms:{clock:fountainTime,lower:{value:lower},shallows:{value:new T.Color(0x73c9bc)},
            depth:{value:new T.Color(0x418c91)},sky:{value:new T.Color(0xc7e6d5)}},
          vertexShader:`varying vec2 pool;void main(){pool=uv*2.-1.;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
          fragmentShader:`uniform float clock;uniform float lower;uniform vec3 shallows;uniform vec3 depth;uniform vec3 sky;varying vec2 pool;
            void main(){
              float r=length(pool);
              float drift=sin(5.2*pool.x+3.8*pool.y+.88*clock)+.55*sin(8.2*pool.y-4.3*pool.x-.53*clock);
              float reflection=smoothstep(.39,1.68,drift);
              vec3 color=mix(depth,shallows,.16+.59*r+.10*drift);
              color=mix(color,sky,(.08+.15*r)*reflection);
              float ripple=0.;
              for(int i=0;i<4;i++){
                float a=.55+float(i)*1.5707963;
                float d=length(pool-.89*vec2(cos(a),sin(a)));
                float wave=.5+.5*cos(d*54.-clock*4.2);
                ripple+=lower*(.26*exp(-6.8*d)*wave*wave+.38*exp(-72.*d));
              }
              color=mix(color,sky,clamp(ripple,0.,.6)+.16*smoothstep(.89,1.,r));
              gl_FragColor=vec4(color,1.);
              #include <colorspace_fragment>
            }`
        });
        const face=new T.Mesh(disk,water);face.rotation.x=-Math.PI/2;face.position.y=h;face.scale.setScalar(r);origin.add(face);
      }
      const arc=new T.QuadraticBezierCurve3(new T.Vector3(.397,1.151,0),new T.Vector3(.525,1.144,0),new T.Vector3(.708,.522,0));
      const streamSkin=new T.ShaderMaterial({transparent:true,depthWrite:false,uniforms:{clock:fountainTime,
        edge:{value:new T.Color(0xdaf5ed)},interior:{value:new T.Color(0x75bfcc)}},
        vertexShader:`varying vec2 along;void main(){along=uv;gl_Position=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(position,1.);}`,
        fragmentShader:`uniform float clock;uniform vec3 edge;uniform vec3 interior;varying vec2 along;
          void main(){
            float wave=.5+.5*sin(along.x*31.-clock*6.+along.y*3.);
            float sheen=pow(.5+.5*cos(along.y*6.2831853-.6),3.);
            gl_FragColor=vec4(mix(interior,edge,.18+.45*sheen+.20*wave),.48+.22*sheen+.16*wave);
            #include <colorspace_fragment>
          }`});
      const streams=new T.InstancedMesh(new T.TubeGeometry(arc,12,.015,6,false),streamSkin,4);
      const pose=new T.Object3D();
      for(let i=0;i<4;i++){
        pose.rotation.y=.55+i*Math.PI/2;pose.updateMatrix();streams.setMatrixAt(i,pose.matrix);
      }
      origin.add(streams);
    }
function put(id,x,z,size,opts={}){
      if(id==='plazaFountain')fountainWater(x,z,size);
      if(id==='flowerUrn'){
        planters.push({x,z,size});
        festivalBeds.push({x,z,size:size*1.28,y:size*.47});
      }
      if(id==='wildflowers'){
        // The town urns receive their own raised flower canopy.
        if(planters.some(p=>Math.hypot(x-p.x,z-p.z)<.42*p.size))return;
        flowers.push({x,z,size,angle:Math.sin(x*7.1+z)*3});return;
      }
      const obj=solid.add(id,x,z,size,opts);
      if(Math.max(Math.abs(x),Math.abs(z))>38&&!['curtainWall','watchTurret','fieldGate'].includes(id)){
        const box=obj.geometry.boundingBox,scale=obj.scale;
        distantShadows.push([x,z,(box.max.x-box.min.x)*scale.x,(box.max.z-box.min.z)*scale.z]);
      }
      return obj;
    }
    function bakeFestivalFlowers(){
      if(!festivalBeds.length)return;
      const geometry=new T.PlaneGeometry(1,1,8,3);
      const pos=geometry.attributes.position;
      // Curve the painted flower faces around the planting so each approach
      // sees an outer bank of blossoms and a raised leafy central crown.
      for(let i=0;i<pos.count;i++){
        const x=pos.getX(i),y=pos.getY(i)+.5;
        pos.setXYZ(i,x,y,(.19-.65*x*x)*Math.sin(y*1.65));
      }
      pos.needsUpdate=true;geometry.computeBoundingSphere();
      const material=new T.MeshBasicMaterial({map:use('festival-flowers'),alphaTest:.38,side:T.DoubleSide});
      const mesh=new T.InstancedMesh(geometry,material,festivalBeds.length*3),pose=new T.Object3D();
      festivalBeds.forEach(({x,z,size,y},i)=>{
        const turn=.7*x+.36*z;
        for(let petal=0;petal<3;petal++){
          const a=turn+petal*Math.PI*2/3;
          pose.position.set(x+Math.sin(a)*size*.10,y,z+Math.cos(a)*size*.10);
          pose.rotation.set(0,a,0);
          pose.scale.set(size*(petal===1?.84:.96),size*(petal===1?.76:.59),size);
          pose.updateMatrix();mesh.setMatrixAt(i*3+petal,pose.matrix);
        }
      });
      mesh.computeBoundingSphere();group.add(mesh);
    }
    function bakeFlowers(){
      if(!flowers.length)return;
      const mat=new T.MeshBasicMaterial({map:use('wildflowers'),side:T.DoubleSide,transparent:true,alphaTest:.28,depthWrite:true});
      const geo=new T.PlaneGeometry(1,1);geo.translate(0,.5,0);
      const mesh=new T.InstancedMesh(geo,mat,flowers.length*2),pose=new T.Object3D();
      flowers.forEach(({x,z,size,angle},i)=>{
        for(let k=0;k<2;k++){
          pose.position.set(x,.014,z);pose.rotation.set(.06,angle+k*Math.PI*.5,0);pose.scale.setScalar(size);pose.updateMatrix();
          mesh.setMatrixAt(2*i+k,pose.matrix);
        }
      });mesh.computeBoundingSphere();group.add(mesh);
    }
    function twigs(id,spots,sz){
      for(let i=0;i<spots.length;i++){const [x,z,s]=spots[i];put(id,x,z,s||sz*(.86+rng()*.32));}
    }
    function trees(id,count,inner,outer,sz){
      for(let i=0;i<count;i++){
        const angle=i*2.39996,dist=inner+rng()*(outer-inner),x=Math.cos(angle)*dist,z=Math.sin(angle)*dist;
        put(id,x,z,sz*(.71+rng()*.61),{solid:.77});
      }
    }
    let horizon=null,waterStrip=null,floorHeight=isTown?townFloorHeight:()=>0;
    if(isTown){
      const sky=use('frostbell-valley');sky.wrapS=T.MirroredRepeatWrapping;sky.repeat.x=2;
      horizon=new T.Mesh(new T.CylinderGeometry(87,87,78,96,1,true),
        new T.MeshBasicMaterial({map:sky,side:T.BackSide,fog:false,depthWrite:false}));
      horizon.position.y=20;horizon.rotation.y=1.18;horizon.renderOrder=-10;group.add(horizon);
      buildTownSquare(group,put,use);
      for(const [x,z,size] of [[-1.48,-5.60,1.02],[1.48,-5.60,1.02],[-3.02,-7.30,.94],[3.02,-7.30,.94]]){
        festivalBeds.push({x,z,size,y:.10});
      }
      trees('pine',32,28,44,5.55);
      for(const [x,z] of [[-3.46,-2.53],[3.38,-2.50],[-2.63,6.08],[3.70,5.74],[-2.7,-10.9],[2.8,-10.9]])decal(x,z,2.45,2.05,sunMat,.048);
      ribbon(group);
    }else if(isField){
      const centers=[],river=[],rw=[],width=[];
      for(let z=Math.ceil(halfZ);z>=-halfZ;z--){
        centers.push([.9*Math.sin(z*.15)+.42*Math.cos(z*.34),z]);
        width.push(3.0+.45*Math.sin(z*.31)+rng()*.17);
        river.push([7.7+1.15*Math.sin(z*.23)+.55*Math.cos(z*.37),z]);
        rw.push(2.5+.38*Math.sin(z*.21));
      }
      strip(group,centers,width,pathMat,3.9);
      waterStrip=strip(group,river,rw,new T.MeshBasicMaterial({map:water,side:T.DoubleSide}),7.2);
      put('windmill',-6.8,-5.0,7.8,{solid:2.8});
      const bridge=put('bridge',8.35,2.0,1);
      floorHeight=(x,z)=>{
        if(Math.abs(x-bridge.position.x)<=2.08&&Math.abs(z-bridge.position.z)<=.81)return .14;
        const t=centers[0][1]-z,i=Math.floor(t),f=t-i;
        if(i<0||i+1>=centers.length)return 0;
        const inside=(line,widths)=>Math.abs(x-(line[i][0]*(1-f)+line[i+1][0]*f))<
          (widths[i]*(1-f)+widths[i+1]*f)*.5;
        return (inside(centers,width)||inside(river,rw)) ? .045 : 0;
      };
      put('oak',5.1,-4.5,5.6,{solid:.65});
      put('blossom',-7.6,3.1,4.4,{solid:.78});put('oak',-10,-9,5.7,{solid:.75});
      put('oak',8.4,-11.2,6.9,{solid:.78});put('oak',-9.7,6.2,5.1,{solid:.65});
      put('root-arch',0,fieldGates.north,6.6);
      put('cottage',-14,-10,6.3);put('windmill',16,-18.6,5.0);
      trees('oak',28,17,32,5.7);
      twigs('moss-rock',[[-4.3,-3.7,1.03],[4.2,-1.1,1.65],[7.2,4.3,1.2],[5.6,3.8,.86],[-4.4,4.7,1.1],[-9.4,-11.2,2]],1.2);
      for(let i=0;i<58;i++){
        const z=rng()*28-16,x=(i%2?1:-1)*(2.4+rng()*7.5);
        if(Math.abs(x-(7.7+Math.sin(z*.23)))<1.35)continue;
        put('wildflowers',x,z,.53+rng()*.91,{shadow:false});
      }
      for(let i=0;i<19;i++){
        const z=rng()*27-16,s=.55+rng()*.93;
        if(Math.abs(z-2.0)>1.75)put('moss-rock',6.4+Math.sin(z*.23)+.4*Math.cos(z*.37),z,s);
      }
    }else{
      put('root-arch',0,dungeonGate,7.0);
      put('oak',-8.3,-4.3,6.4,{tint:0x97b9b1});put('oak',8.1,-6.7,7.1,{tint:0x89a5c1});
      put('root-arch',4.1,-18.4,6.6);put('root-arch',-8.3,8.9,5.6);
      put('oak',9.1,7.8,6.5,{tint:0xaeb3c5});put('root-arch',-3,15.6,6.1);
      for(let i=0;i<18;i++){
        const a=i*2.4,r=18+rng()*12;
        put(i%4?'oak':'root-arch',Math.cos(a)*r,Math.sin(a)*r,5.5+rng()*2.6,{tint:i%2?0x9dbdc2:0x8aa1b2});
      }
      for(const side of [-1,1])for(let j=0;j<10;j++){
        const z=-15+j*2.9,x=side*(5+rng()*4);
        const s=1.5+rng()*1.3;
        put('moss-rock',x,z,s,{solid:.50});put('glowshrooms',x-side*.62,z+.35,.78+rng()*1.28);
        decal(x-side*.55,z+.45,s*1.26,s*.9,fungusMat,.042);
      }
      twigs('glowshrooms',[[-3.3,3.2,1.15],[3.4,2.7,1.35],[3.9,-3.8,1.5],[-4.4,-6.1,1.63],[2.3,-10.9,1.23],[-2.7,-11.7,1.11],[6.8,.7,2.3]],1.3);
      twigs('moss-rock',[[-9,2.1,3.5],[8.6,1.3,3.7],[-8.7,-9.8,4],[9,-11.1,4.2]],3.6);
    }
    if(!isTown){
      // Repeated terrain is batched by district. Keep the gate-to-gate trail clear.
      for(let x=-Math.floor((halfX-18)/28)*28;x<halfX-16;x+=28){
        for(let z=-Math.floor((halfZ-18)/30)*30;z<halfZ-16;z+=30){
          if(Math.abs(x)<27&&Math.abs(z)<32)continue;
          const side=x===0?1:Math.sign(x),px=x+side*(9+rng()*4),pz=z+rng()*5;
          if(isField){
            put(rng()>.28?'oak':'blossom',px,pz,4.5+rng()*2.1);
            put('moss-rock',px+side*3,pz+4,1.6+rng());
            put('wildflowers',px-2,pz+3,1.3);
          }else{
            put('moss-rock',px,pz,3.2+rng()*1.5);
            put('moss-rock',px+side*3,pz+2,2.8);
            put('glowshrooms',px-2,pz+1,1.2);
            if(Math.abs(x)%56===0)put('root-arch',x,z,5.8);
          }
        }
      }
      if(!isField){
        const path=new T.MeshBasicMaterial({map:use('dungeon-ground',true),side:T.DoubleSide,color:0xabaaa1});
        for(let x=-112;x<=112;x+=56)strip(group,[[x,halfZ-2],[x,-halfZ+2]],[4,4],path,5);
        for(let z=-120;z<=120;z+=60)strip(group,[[-halfX+2,z],[halfX-2,z]],[3.5,3.5],path,5);
      }
    }
    if(distantShadows.length){
      const shade=new T.InstancedMesh(xyPlane,shadeMat,distantShadows.length),pose=new T.Object3D();pose.rotation.x=-Math.PI/2;
      distantShadows.forEach(([x,z,w,d],i)=>{pose.position.set(x,.054,z);pose.scale.set(w*1.15,d*1.1,1);pose.updateMatrix();shade.setMatrixAt(i,pose.matrix);});
      shade.computeBoundingSphere();group.add(shade);
    }
    solid.bake();bakeFlowers();bakeFestivalFlowers();
    const readyToDraw=Promise.all([architecture.ready,...[...surfaces].map(id=>ready.get(id))]);
    function tick(dt,camera,player){
      if(horizon){horizon.position.x=player.x;horizon.position.z=player.z;}
      if(fountainTime)fountainTime.value=(fountainTime.value+dt)%4096;
      if(waterStrip)water.offset.y=(water.offset.y-dt*.011)%1;
      solid.tick(dt,camera,player);
    }
    return {group,blocks,floorHeight,ready:readyToDraw,tick,...tone};
  }
  return {create};
}
