import * as T from './vendor/three.module.min.js';
import {townFixtures} from './town-props.js';
import {wallBayWidth,wallPrefabs} from './town-perimeter.js';

const TAU=2*Math.PI;
const tiles=['cottage-front','cottage-side','cottage-roof','bakery-front','bakery-side','bakery-roof','apothecary-front','apothecary-side','apothecary-roof','stone-gable','wood','metal','glass','leaves','needles','white','blossom','rock','plaster','timber','cap','gills'];
const tileIndex=Object.fromEntries(tiles.map((id,i)=>[id,i]));
function seed(value){return ()=>{value=(Math.imul(1664525,value)+1013904223)>>>0;return value/4294967296;};}
function tileCanvas(id){
  const c=document.createElement('canvas');c.width=c.height=512;const g=c.getContext('2d'),r=seed(341+id.length);
  if(id==='wood'){
    g.fillStyle='#907558';g.fillRect(0,0,512,512);
    for(let i=0;i<155;i++){
      const x=r()*512;g.strokeStyle=i%3?'#60483d77':'#d0a47b99';g.lineWidth=1+r()*3;
      g.beginPath();g.moveTo(x,0);g.bezierCurveTo(x+24*r(),140,x-15*r(),310,x+r()*7,512);g.stroke();
    }
    for(let i=0;i<4;i++){g.strokeStyle='#483c37aa';g.lineWidth=3;g.strokeRect(i*128,0,128,512);}
  }else if(id==='metal'){
    const gg=g.createLinearGradient(0,0,512,480);gg.addColorStop(0,'#fff2b4');gg.addColorStop(.3,'#b29359');gg.addColorStop(.52,'#dfc986');gg.addColorStop(1,'#776957');g.fillStyle=gg;g.fillRect(0,0,512,512);
    for(let i=0;i<900;i++){g.fillStyle=i%2?'#fffbcf2a':'#6552461f';g.fillRect(r()*512,r()*512,1+r()*12,1);}
  }else if(id==='glass'){
    const gg=g.createLinearGradient(0,0,0,512);gg.addColorStop(0,'#fff2a0');gg.addColorStop(.5,'#ffd278');gg.addColorStop(1,'#e89b55');g.fillStyle=gg;g.fillRect(0,0,512,512);
    g.strokeStyle='#af703c';g.lineWidth=16;g.strokeRect(4,4,504,504);g.fillStyle='#b17a4a';g.fillRect(246,0,14,512);g.fillRect(0,294,512,12);
  }else{
    g.fillStyle='#fff';g.fillRect(0,0,512,512);
  }
  return c;
}
function makeAtlas(renderer){
  const canvas=document.createElement('canvas');canvas.width=canvas.height=2048;
  const ctx=canvas.getContext('2d'),loader=new T.ImageLoader(),edge=400,gutter=4;
  const texture=new T.CanvasTexture(canvas);texture.colorSpace=T.SRGBColorSpace;texture.anisotropy=Math.min(8,renderer.capabilities.getMaxAnisotropy());
  function paste(i,image){
    const x=i%5*edge,y=Math.floor(i/5)*edge,dim=edge-2*gutter;
    ctx.drawImage(image,x+gutter,y+gutter,dim,dim);
    ctx.drawImage(image,0,0,1,image.height,x,y,gutter,edge);
    ctx.drawImage(image,image.width-1,0,1,image.height,x+edge-gutter,y,gutter,edge);
    ctx.drawImage(image,0,0,image.width,1,x,y,edge,gutter);
    ctx.drawImage(image,0,image.height-1,image.width,1,x,y+edge-gutter,edge,gutter);
  }
  const ready=Promise.all(tiles.map(async(id,i)=>{
    let image;
    if(['metal','glass','wood','white'].includes(id))image=tileCanvas(id);
    else {
      const file=({leaves:'oak-leaves',needles:'pine-needles',blossom:'oak-leaves',rock:'stone-gable',plaster:'cottage-side',timber:'cottage-side',cap:'stone-gable',gills:'stone-gable'})[id]||id;
      image=await loader.loadAsync('./art/architecture/'+file+'.webp');
      if(['rock','cap','gills','plaster','timber'].includes(id)){
        const c=document.createElement('canvas');c.width=c.height=400;const g=c.getContext('2d');
        let crop;
        if(id==='rock'){image=await loader.loadAsync('./art/scenery/moss-rock.webp');crop=[155,114,160,188];}
        else if(id==='cap'||id==='gills'){
          image=await loader.loadAsync('./art/scenery/glowshrooms.webp');
          crop=id==='cap'?[191,45,84,42]:[141,124,66,33];
        }
        else crop=id==='plaster'?[349,324,85,84]:[520,35,17,134];
        g.drawImage(image,...crop,0,0,400,400);image=c;
      }
      if(id==='blossom'){
        const c=document.createElement('canvas');c.width=c.height=400;const g=c.getContext('2d');
        g.drawImage(image,0,0,400,400);const pixels=g.getImageData(0,0,400,400),d=pixels.data;
        for(let n=0;n<d.length;n+=4){
          const v=(d[n]*.20+d[n+1]*.67+d[n+2]*.13)/255;
          d[n]=83+v*187;d[n+1]=44+v*185;d[n+2]=73+v*163;
        }
        g.putImageData(pixels,0,0);image=c;
      }
    }
    paste(i,image);
  })).then(()=>{texture.needsUpdate=true;});
  return {texture,ready};
}
const sunlight=new T.Vector3(-.48,.82,.60).normalize();
function brush(texture){
  const positions=[],colors=[],uv=[],indices=[];
  let layer=new T.Color(0xffffff);
  function surface(points,material,tint=0xffffff,coords=null){
    const tile=tileIndex[material];if(tile===undefined)throw Error('Unknown surface '+material);
    const a=new T.Vector3(...points[0]),b=new T.Vector3(...points[1]),c=new T.Vector3(...points[2]);
    const n=b.sub(a).cross(c.sub(a)).normalize();
    const light=.64+.36*Math.max(0,n.dot(sunlight)) + .015*Math.max(-1,n.y);
    const color=new T.Color(tint).multiply(layer).multiplyScalar(light);
    const start=positions.length/3,u=tile%5*400/2048,v=1-(Math.floor(tile/5)+1)*400/2048;
    const base=coords||(points.length===3?[[0,0],[1,0],[.5,1]]:[[0,0],[1,0],[1,1],[0,1]]);
    points.forEach((p,i)=>{
      positions.push(...p);colors.push(color.r,color.g,color.b);
      uv.push(u+.0022+.1909*base[i][0],v+.0022+.1909*base[i][1]);
    });
    for(let i=1;i<points.length-1;i++)indices.push(start,start+i,start+i+1);
  }
  function box(x,y,z,w,h,d,tile='wood',tint=0xffffff){
    const l=x-w/2,r=x+w/2,b=y-h/2,t=y+h/2,f=z+d/2,k=z-d/2;
    const a=typeof tile==='string'?Array(6).fill(tile):tile;
    surface([[l,b,f],[r,b,f],[r,t,f],[l,t,f]],a[0],tint);
    surface([[r,b,k],[l,b,k],[l,t,k],[r,t,k]],a[1],tint);
    surface([[r,b,f],[r,b,k],[r,t,k],[r,t,f]],a[2],tint);
    surface([[l,b,k],[l,b,f],[l,t,f],[l,t,k]],a[3],tint);
    surface([[l,t,f],[r,t,f],[r,t,k],[l,t,k]],a[4],tint);
    surface([[l,b,k],[r,b,k],[r,b,f],[l,b,f]],a[5],tint);
  }
  // Successive rings define bevelled bases, shaped belfries, roots and foliage.
  function rings(levels,n,tile,tint=0xffffff,phase=0,variation=0){
    const bands=levels.map(([x,y,z,rx,rz],j)=>Array.from({length:n},(_,i)=>{
      const a=phase+i/n*TAU,noise=1+variation*Math.sin(i*11.8+j*4.2);
      return [x+Math.cos(a)*rx*noise,y+variation*ry(rx,rz)*.23*Math.sin(i*3.1+j),z+Math.sin(a)*rz*noise];
    }));
    function ry(a,b){return Math.min(a,b);}
    const bounds=new T.Box3();
    for(const band of bands)for(const v of band)bounds.expandByPoint(new T.Vector3(...v));
    const size=bounds.getSize(new T.Vector3()),organic=['leaves','blossom','needles','rock','cap','gills'].includes(tile);
    function project(points,top=false){
      if(!top&&!organic)return null;
      const a=new T.Vector3(...points[0]),b=new T.Vector3(...points[1]),c=new T.Vector3(...points[2]);
      const normal=b.sub(a).cross(c.sub(a));
      const horizontal=top||Math.abs(normal.y)>Math.abs(normal.x)&&Math.abs(normal.y)>Math.abs(normal.z);
      const sideX=Math.abs(normal.x)>Math.abs(normal.z);
      return points.map(([x,y,z])=>{
        const u=(x-bounds.min.x)/Math.max(size.x,.0001),v=(y-bounds.min.y)/Math.max(size.y,.0001),w=(z-bounds.min.z)/Math.max(size.z,.0001);
        return horizontal?[u,1-w]:sideX?[w,v]:[u,v];
      });
    }
    for(let j=1;j<bands.length;j++)for(let i=0;i<n;i++){
      const n2=(i+1)%n,lo=bands[j-1],hi=bands[j];
      const wide=['leaves','blossom','needles','rock'].includes(tile);const u=wide?i/n:i%2*.5,du=wide?1/n:.5,v=(j-1)/(bands.length-1),v2=j/(bands.length-1);
      const points=[lo[n2],lo[i],hi[i],hi[n2]];
      surface(points,tile,tint,project(points)||[[u+du,v],[u,v],[u,v2],[u+du,v2]]);
    }
    // Closed flat ends are visible on foliage from the elevated camera.
    const first=bands[0],last=bands[bands.length-1];
    for(const [ring,j,dir] of [[first,0,1],[last,bands.length-1,-1]]){
      const [x,y,z]=levels[j];
      for(let i=0;i<n;i++){
        const next=(i+1)%n;
        const points=dir===1?[[x,y,z],ring[i],ring[next]]:[[x,y,z],ring[next],ring[i]];
        surface(points,tile,tint,project(points,true));
      }
    }
  }
  function beam(a,b,width,tile='wood',tint=0xffffff){
    const start=new T.Vector3(...a),end=new T.Vector3(...b),axis=end.clone().sub(start).normalize();
    const side=axis.clone().cross(Math.abs(axis.y)>.93?new T.Vector3(1,0,0):new T.Vector3(0,1,0)).normalize().multiplyScalar(width*.5);
    const cross=axis.clone().cross(side).normalize().multiplyScalar(width*.5);
    const corners=p=>[[-1,-1],[1,-1],[1,1],[-1,1]].map(([i,j])=>p.clone().addScaledVector(side,i).addScaledVector(cross,j).toArray());
    const l=corners(start),h=corners(end);
    for(let i=0;i<4;i++){const j=(i+1)%4;surface([l[i],l[j],h[j],h[i]],tile,tint);}
    surface([h[0],h[1],h[2],h[3]],tile,tint);surface([l[3],l[2],l[1],l[0]],tile,tint);
  }
  function finish(){
    const geom=new T.BufferGeometry();geom.setAttribute('position',new T.Float32BufferAttribute(positions,3));
    geom.setAttribute('color',new T.Float32BufferAttribute(colors,3));geom.setAttribute('uv',new T.Float32BufferAttribute(uv,2));geom.setIndex(indices);
    geom.computeBoundingBox();geom.computeBoundingSphere();
    return new T.Mesh(geom,new T.MeshBasicMaterial({map:texture,vertexColors:true,side:T.DoubleSide}));
  }
  return {box,surface,rings,beam,finish,set tint(v){layer.set(v);}};
}
const trim=0xb79985,slate=0x686c79,stone=0xc7c2b7,snow=0xeaf4ef;
function cottage(p,type,w,d,h){
  const W=w*.5,D=d*.5,e=h+.23,peak=e+w*.36,side=type+'-side',front=type+'-front',roof=type+'-roof';
  p.box(0,.14,0,w+.18,.30,d+.18,'stone-gable',stone);
  p.box(0,.23+h/2,0,w,h,d,[front,side,side,side,side,side]);
  for(const x of [-W,W])for(const z of [-D,D])p.box(x,h*.5+.21,z,.085,h+.13,.085,'wood',trim);
  p.box(0,e-.02,0,w+.10,.14,d+.08,'wood',trim);
  for(const sign of [-1,1]){
    const z=sign*D,points=[[-W,e,z],[W,e,z],[0,peak,z]];
    p.surface(sign>0?points:points.reverse(),'plaster',type==='bakery'?0xfae1c5:0xfff2dc);
    for(const xx of [-W*.68,0,W*.68]){
      const y=peak-Math.abs(xx)/W*(peak-e);
      p.box(xx,(e+y)/2,z+sign*.025,.095,y-e,.10,'wood',0xa2846a);
    }
    p.beam([-W,e,z+sign*.05],[0,peak,z+sign*.05],.14,'wood',trim);
    p.beam([0,peak,z+sign*.05],[W,e,z+sign*.05],.14,'wood',trim);
    const atticW=.58,atticH=.60;
    p.box(0,e+.36,z+sign*.06,atticW+.11,atticH+.12,.13,'wood',trim);
    p.box(0,e+.36,z+sign*.14,atticW,atticH,.035,'glass');
  }
  const X=W+.32,Z=D+.27,low=e-.14;
  for(const side of [-1,1]){
    for(let j=0;j<3;j++)for(let k=0;k<2;k++){
      const point=(q,r)=>[side*X*(1-q),low+(peak+.08-low)*q,Z-2*Z*r];
      const q=k/2,qn=(k+1)/2,r=j/3,rn=(j+1)/3;
      const points=[point(q,r),point(qn,r),point(qn,rn),point(q,rn)];
      p.surface(points,roof,side<0?0xfbf7ee:0xe2e7ed,[[0,0],[0,1],[1,1],[1,0]]);
    }
    p.box(side*(W+.10),low-.05,0,.38,.105,2*Z,'timber',0xc6b4a0);
    p.beam([side*X,low,Z],[side*X,low,-Z],.074,'timber',0xc0af9b);
    const eave=side*X,z=-Z;
    for(let k=0;k<4;k++){
      const start=z+k*Z*.5+.10;
      const band=(x,zz)=>[side*(X-x),low+.02+x*(peak+.08-low)/X,zz];
      p.surface([band(.02,start),band(.085,start+.08),band(.05,start+.30),band(.02,start+.48)],'white',snow);
    }
  }
  p.beam([0,peak+.10,Z],[0,peak+.10,-Z],.085,'white',snow);
  for(const z of [-Z,Z]){
    p.beam([-X,low-.025,z],[0,peak+.08,z],.092,'timber',slate);p.beam([0,peak+.08,z],[X,low-.025,z],.092,'timber',slate);
  }
  const cx=-W*.44,cz=-D*.52;
  p.box(cx,peak-.05,cz,.55,1.60,.53,'stone-gable',0xd2aa90);
  p.box(cx,peak+.77,cz,.71,.17,.69,'stone-gable',snow);p.box(cx,peak+.865,cz,.40,.04,.35,'white',0x463e3f);
  p.box(0,.105,D+.24,1.40,.21,.55,'stone-gable');
  p.box(0,.06,D+.55,1.73,.12,.32,'stone-gable');
  if(type==='bakery'){
    for(let i=0;i<8;i++){
      const a=-W*.85+i*w*1.70/16,b=a+w*1.70/16;
      const color=i%2?0xf2dcb1:0xd66661,topY=e-.48,bottomY=e-.82;
      p.surface([[a,bottomY,D+.82],[b,bottomY,D+.82],[b,topY,D+.04],[a,topY,D+.04]],'white',color);
      p.surface([[a,bottomY-.13,D+.82],[b,bottomY-.13,D+.82],[b,bottomY,D+.82],[a,bottomY,D+.82]],'white',color);
    }
    for(const x of [-W*.86,W*.86])p.beam([x,e-1.50,D+.02],[x,e-.84,D+.79],.07,'wood',trim);
  }
  if(type==='apothecary'){
    const cx=W-.25,cz=D-.32,y=h*.64;
    p.rings([[cx,0,cz,.67,.67],[cx,.23,cz,.72,.72],[cx,.31,cz,.58,.58],[cx,y+.60,cz,.58,.58]],8,'stone-gable',0xe8d4b0);
    p.rings([[cx,y+.62,cz,.80,.80],[cx,y+1.8,cz,.10,.10],[cx,y+1.96,cz,.03,.03]],8,roof,0xfdffff);
    p.box(cx,y-.05,cz+.54,.38,.58,.045,'glass');
    p.rings([[cx,y+1.91,cz,.11,.11],[cx,y+2.12,cz,.03,.03]],7,'metal');
  }
  return peak+.87;
}
function tower(p){
  p.box(0,.21,0,3.0,.43,2.85,'stone-gable',stone);
  p.box(0,1.92,0,2.65,3.05,2.42,'stone-gable',0xeddfc9);
  for(const x of [-1.28,1.28])for(const z of [-1.16,1.16]){
    p.box(x,1.96,z,.21,3,.21,'stone-gable',0xf2e1b6);
  }
  for(const sign of [-1,1]){
    p.box(0,1.32,sign*1.234,.90,1.58,.08,'wood',0x745843);p.box(0,1.89,sign*1.29,.57,.59,.035,'glass');
    p.box(sign*1.35,2.65,0,.08,.75,.51,'glass');
  }
  p.box(0,3.58,0,2.89,.36,2.67,'wood',0xb19a78);p.box(0,3.82,0,3.15,.13,2.91,'white',snow);
  for(const x of [-1.03,1.03])for(const z of [-.90,.90])p.box(x,4.71,z,.25,1.79,.25,'wood',trim);
  p.rings([[0,4.03,0,.65,.65],[0,4.16,0,.69,.69],[0,4.34,0,.47,.47],[0,4.85,0,.34,.34],[0,5.00,0,.15,.15]],14,'metal',0xffce75);
  p.rings([[0,3.96,0,.12,.12],[0,4.12,0,.13,.13]],8,'metal',0xbf9154);p.box(0,5.23,0,.09,.63,.09,'wood');
  p.box(0,5.60,0,2.77,.24,2.57,'wood',trim);
  const base=[[-1.65,5.61,1.49],[1.65,5.61,1.49],[1.65,5.61,-1.49],[-1.65,5.61,-1.49]],top=[0,7.63,0];
  for(let i=0;i<4;i++)p.surface([base[i],base[(i+1)%4],top],'apothecary-roof');
  p.beam([0,7.6,0],[0,8.17,0],.08,'metal');p.rings([[0,7.75,0,.14,.14],[0,8.08,0,.04,.04]],8,'metal',0xffde81);
}
function windmill(p){
  p.rings([[0,.05,0,1.5,1.5],[0,.32,0,1.53,1.53],[0,3.18,0,1.02,1.02],[0,3.39,0,1.1,1.1]],12,'stone-gable',0xe0d6b8);
  p.rings([[0,3.31,0,1.35,1.35],[0,4.54,0,.16,.16]],10,'cottage-roof',0xf4dfbe);
  p.box(0,1.06,1.24,.71,1.25,.12,'wood');p.box(-1.15,1.63,0,.10,.73,.54,'glass');
  p.box(0,2.98,1.15,.32,.32,.65,'wood');
}
function sails(p){
  for(let i=0;i<4;i++){
    const a=i*Math.PI/2+.18,basis=(along,across,z)=>[Math.sin(a)*along+Math.cos(a)*across,Math.cos(a)*along-Math.sin(a)*across,z];
    p.beam(basis(0,0,0),basis(2.13,0,0),.095,'wood',trim);
    p.surface([basis(.75,.05,.03),basis(2.06,.05,.03),basis(2.02,.51,.03),basis(.86,.45,.03)],'white',0xf0dfaf);
    for(const v of [.85,1.28,1.73,2.01])p.beam(basis(v,-.045,.045),basis(v,.49,.045),.044,'wood',0xb19868);
    p.beam(basis(.83,.45,.053),basis(2.03,.51,.053),.057,'wood',trim);
  }
}
function bridge(p){
  // Flat deck and low ramp boards meet the walk plane.
  for(let i=0;i<16;i++)p.box(-1.95+i*.26,.070,0,.255,.14,1.62,'wood',i%3?0xc09b74:0xd5aa78);
  for(const z of [-.87,.87]){
    for(const x of [-2.02,-.68,.68,2.02]){p.box(x,.47,z,.13,.95,.13,'wood',trim);p.box(x,.93,z,.19,.09,.19,'metal',0xbdb49a);}
    p.beam([-2.02,.80,z],[2.02,.80,z],.093,'wood',0xc6ae88);p.beam([-2.02,.48,z],[2.02,.48,z],.065,'wood',0xac916e);
  }
}
function fence(p,length){
  const n=Math.ceil(length/.95),d=length/n;
  for(let i=0;i<=n;i++)p.box(-length/2+i*d,.48,0,.115,.94,.14,'wood',0xbca790);
  for(const h of [.36,.70])p.box(0,h,0,length+.13,.11,.11,'wood',0xbcab86);
}
function sweep(p,points,radii,tex,tint,n=7){
  const vs=points.map(v=>new T.Vector3(...v)),rings=[];
  for(let k=0;k<vs.length;k++){
    const t=vs[Math.min(k+1,vs.length-1)].clone().sub(vs[Math.max(0,k-1)]).normalize();
    const a=t.clone().cross(new T.Vector3(0,0,1)).normalize(),b=t.clone().cross(a);
    rings.push(Array.from({length:n},(_,j)=>vs[k].clone().addScaledVector(a,Math.cos(j/n*TAU)*radii[k]).addScaledVector(b,Math.sin(j/n*TAU)*radii[k]).toArray()));
  }
  for(let k=1;k<rings.length;k++)for(let i=0;i<n;i++){
    const j=(i+1)%n;
    p.surface([rings[k-1][i],rings[k-1][j],rings[k][j],rings[k][i]],tex,tint);
  }
}
function tree(p,pine,blossom,r){
  const shade=pine?0x798771:0x927659;
  p.rings([[0,0,0,.095,.090],[.004,.09,0,.065,.075],[-.019,.33,.015,.046,.050],[.01,.70,0,.019,.016]],8,'timber',0xc6bca4,0,.08);
  if(pine){
    for(let i=0;i<4;i++){
      const y=.23+i*.147,rad=.29-i*.051,angle=i*.63,n=11;
      p.rings([[0,y,0,rad*.86,rad*.84],[0,y+.040,0,rad,rad*.93],[.01,y+.19,0,rad*.44,rad*.4],[0,y+.29,0,.012,.013]],n,'needles',i%2?0xe1e8dd:0xabcac5,angle,.14);
      for(let j=0;j<5;j++){
        const a=j/5*TAU+angle,s=rad*.57,x=Math.cos(a)*s,z=Math.sin(a)*s;
        p.rings([[x,y-.018,z,rad*.45,rad*.4],[x,y+.04,z,rad*.46,rad*.47],[x*.8,y+.13,z*.8,.016,.018]],6,'needles',0xe8ece5,angle,.19);
      }
    }
  }else{
    for(let k=0;k<7;k++){
      const a=k*2.4,rr=k===6?.035:.13+r()*.13,x=Math.cos(a)*rr,z=Math.sin(a)*rr,y=k===6?.82:.57+r()*.16;
      p.beam([0,.22+r()*.1,0],[x*.65,y*.75,z*.65],.049,'wood',shade);p.beam([x*.65,y*.75,z*.65],[x,y,z],.033,'wood',shade);
      const rad=.155+r()*.06,tint=blossom?(k%2?0xffb5c5:0xf7c9d4):0xffffff;
      const mat=blossom?'blossom':'leaves';
      p.rings([[x,y-rad*.55,z,rad*.56,rad*.54],[x,y-rad*.24,z,rad*.96,rad*.9],[x,y+rad*.28,z,rad,rad*.92],[x,y+rad*.75,z,rad*.71,rad*.70],[x,y+rad*.99,z,.018,.018]],9,mat,tint,k*.43,.13);
    }
  }
}
function rock(p,r){
  const x=.05+r()*.20,z=.09-r()*.22,h=.31+r()*.27;
  p.rings([[0,-.015,0,.58,.35],[-x*.43,h*.23,z*.35,.62,.40],[x*.46,h*.76,-z*.43,.43,.32],[x,h,z,.19,.16]],7,'rock',0xe4e3d3,.47,.30);
  p.rings([[-.38,.015,.06,.26,.23],[-.37,h*.20,.07,.30,.22],[-.42,h*.43,.09,.17,.13],[-.43,h*.49,.12,.08,.07]],6,'rock',0xcbccbd,1.05,.25);
}
function mushrooms(p){
  for(const [x,h,z] of [[-.19,.66,.045],[.12,.94,-.06],[.31,.49,.15]]){
    const y=.68*h;
    p.rings([[x,0,z,.036*h,.044*h],[x+.045*h,y,z,.083*h,.08*h]],7,'white',0xc3ddbd);
    p.rings([[x,y-.02*h,z,.09*h,.09*h],[x,y+.035*h,z,.36*h,.36*h]],12,'gills',0xc9fff7,.1,.026);
    p.rings([[x,y+.034*h,z,.36*h,.36*h],[x,y+.075*h,z,.38*h,.35*h],[x,y+.20*h,z,.27*h,.29*h],[x,y+.30*h,z,.05*h,.045*h]],12,'cap',0xf4eaff,.1,.04);
    for(let k=0;k<3;k++){
      const a=k*2.4,r=.20*h;const px=x+r*Math.cos(a),pz=z+r*Math.sin(a);
      p.rings([[px,y+.21*h,pz,.045*h,.04*h],[px,y+.23*h,pz,.034*h,.032*h]],5,'white',0xffe9e2);
    }
  }
}
function lantern(p){
  p.rings([[0,0,0,.22,.22],[0,.10,0,.24,.24],[0,.22,0,.12,.12],[0,1.62,0,.063,.063],[0,1.70,0,.19,.19]],8,'metal',0x7a7677);
  p.rings([[0,1.67,0,.17,.17],[0,2.10,0,.23,.23]],4,'glass',0xffe49c,Math.PI*.25);
  for(const x of [-.145,.145])for(const z of [-.145,.145])p.beam([x*.77,1.67,z*.77],[x,2.10,z],.033,'wood',trim);
  p.rings([[0,2.12,0,.32,.32],[0,2.28,0,.16,.16],[0,2.36,0,.062,.062]],6,'apothecary-roof',0xc3d3cf);
  p.rings([[0,2.32,0,.072,.072],[0,2.50,0,.02,.02]],6,'metal');
}
function dummy(p){
  p.box(0,.61,0,.14,1.17,.14,'wood',trim);p.box(0,.09,0,.8,.18,.47,'wood',trim);
  p.box(0,.95,0,1.05,.14,.15,'wood');
  p.rings([[0,.66,0,.16,.15],[0,.90,0,.25,.20],[0,1.14,0,.23,.21],[0,1.21,0,.17,.16]],9,'wood',0xf0cc94);
  p.rings([[0,1.23,0,.18,.14],[0,1.32,0,.23,.21],[0,1.52,0,.20,.18],[0,1.60,0,.11,.10]],9,'wood',0xffd9a0);
  p.rings([[0,1.12,0,.25,.22],[0,1.23,0,.20,.19]],9,'white',0xc97166);
  for(const x of [-.067,.067])p.box(x,1.41,.184,.033,.038,.014,'white',0x4f4541);
}
function arch(p){
  const spring=2.05,inner=1.85,outer=2.44,depth=1.12;
  for(const s of [-1,1]){
    const x=s*(inner+outer)/2;
    p.box(x,.13,0,.89,.26,1.34,'stone-gable',0xb9c6b5);
    p.box(x,1.03,0,.62,1.74,depth,'stone-gable',0xa2bcc0);
    p.box(x,1.94,0,.85,.24,depth+.18,'stone-gable',0xc1cbb8);
  }
  for(let i=0;i<12;i++){
    const a=i*Math.PI/12+.006,b=(i+1)*Math.PI/12-.006;
    const pos=(r,angle,z)=>[r*Math.cos(angle),spring+r*Math.sin(angle),z];
    const f=depth/2,k=-f;
    p.surface([pos(inner,a,f),pos(outer,a,f),pos(outer,b,f),pos(inner,b,f)],'stone-gable',i%2?0xb7c9c0:0xcbd0be);
    p.surface([pos(inner,b,k),pos(outer,b,k),pos(outer,a,k),pos(inner,a,k)],'stone-gable',0xa6b9be);
    p.surface([pos(outer,b,f),pos(outer,a,f),pos(outer,a,k),pos(outer,b,k)],'stone-gable',0xbcc6b0);
    p.surface([pos(inner,a,f),pos(inner,b,f),pos(inner,b,k),pos(inner,a,k)],'stone-gable',0x93a6b0);
    p.surface([pos(inner,a,k),pos(outer,a,k),pos(outer,a,f),pos(inner,a,f)],'stone-gable');
  }
  for(const sign of [-1,1]){
    sweep(p,[[sign*2.66,.04,.93],[sign*2.17,.63,.68],[sign*2.35,1.64,.55],[sign*1.90,2.86,.61],[sign*.92,3.81,.65],[sign*.12,4.29,.38]], [.22,.25,.20,.17,.11,.027],'wood',0xa38d68);
    sweep(p,[[sign*2.83,0,-.91],[sign*2.20,.83,-.68],[sign*2.28,2.03,-.64],[sign*1.54,3.61,-.55]],[.20,.16,.14,.041],'wood',0x907458);
  }
}
function footpath(p,length){
  const d=1.16;
  for(let i=0;i<Math.ceil(length/d);i++){
    const z=-length/2+i*d;
    p.box(0,.035,z,1.20,.07,d-.012,'stone-gable',i%2?0xd7d8cb:0xe5e3d5);
    p.box(-.62,.052,z,.13,.105,d-.015,'stone-gable',0xb5b6b4);
    p.box(.62,.052,z,.13,.105,d-.015,'stone-gable',0xb5b6b4);
  }
}
export function createArchitecture(renderer){
  const atlas=makeAtlas(renderer),prefabs=new Map();
  function prefab(type,variant=0,tint=0xffffff){
    const key=type+':'+variant+':'+tint;
    if(prefabs.has(key))return prefabs.get(key);
    const p=brush(atlas.texture),r=seed(944+variant*846+type.length*51);
    p.tint=tint;
    if(['cottage','bakery','apothecary'].includes(type))cottage(p,type,4.85,3.38,2.83);
    else if(type==='bell-tower')tower(p);
    else if(type==='windmill')windmill(p);
    else if(type==='sails')sails(p);
    else if(type==='bridge')bridge(p);
    else if(type==='fence')fence(p,2.4);
    else if(type==='sidewalk')footpath(p,24);
    else if(type==='oak'||type==='pine'||type==='blossom')tree(p,type==='pine',type==='blossom',r);
    else if(type==='moss-rock')rock(p,r);
    else if(type==='root-arch')arch(p);
    else if(type==='glowshrooms')mushrooms(p);
    else if(type==='lantern')lantern(p);
    else if(type==='dummy')dummy(p);
    else if(Object.hasOwn(townFixtures,type))townFixtures[type](p);
    else if(Object.hasOwn(wallPrefabs,type))wallPrefabs[type](p);
    else throw Error('Unknown world structure '+type);
    const mesh=p.finish();
    if(['pine','oak','blossom','plazaFountain'].includes(type)){
      // Read the modeled trunk flare or basin footing, excluding overhead parts.
      const vertices=mesh.geometry.attributes.position;
      let radius=0;
      for(let i=0;i<vertices.count;i++)if(vertices.getY(i)<=.20){
        radius=Math.max(radius,Math.hypot(vertices.getX(i),vertices.getZ(i)));
      }
      mesh.userData.footRadius=radius;
    }
    prefabs.set(key,mesh);return mesh;
  }
  function zone(group,blocks,shadow){
    const districts=new Map();
    function district(x,z){
      const i=Math.floor(x/56),j=Math.floor(z/56),key=i+','+j;
      if(!districts.has(key)){const root=new T.Group();group.add(root);districts.set(key,{root,x:(i+.5)*56,z:(j+.5)*56});}
      return districts.get(key).root;
    }
    const occluders=[],turning=[],small=new Map(),delta=new T.Vector3(),hero=new T.Vector3(),cameraRight=new T.Vector3();
    const samples=[[0,.86],[0,1.86],[-.31,1.38],[.31,1.38]];
    const sight=samples.map(()=>new T.Raycaster());
    // Project every fixed prop onto one baked ground-shadow layer per zone.
    const shadowCanvas=document.createElement('canvas');shadowCanvas.width=shadowCanvas.height=1024;
    const ink=shadowCanvas.getContext('2d'),extent=78,pixels=1024/extent;
    ink.fillStyle='#ffffff';ink.setTransform(pixels,0,0,pixels,512,512);
    const axes=Array.from({length:16},(_,i)=>[Math.cos(i/16*TAU),Math.sin(i/16*TAU)]);
    function castSilhouette(mesh){
      const a=mesh.geometry.attributes.position.array,m=mesh.matrix.elements;
      const maxima=Array(axes.length).fill(-Infinity),points=Array(axes.length);
      for(let k=0;k<a.length;k+=6){
        const x=a[k],y=a[k+1],z=a[k+2],h=m[1]*x+m[5]*y+m[9]*z+m[13];
        const xx=m[0]*x+m[4]*y+m[8]*z+m[12]+h*.52,zz=m[2]*x+m[6]*y+m[10]*z+m[14]-h*.38;
        for(let i=0;i<axes.length;i++){
          const d=xx*axes[i][0]+zz*axes[i][1];
          if(d>maxima[i]){maxima[i]=d;points[i]=[xx,zz];}
        }
      }
      ink.beginPath();points.forEach(([x,z],i)=>i?ink.lineTo(x,z):ink.moveTo(x,z));ink.closePath();ink.fill();
    }
    function add(type,x,z,size,opts={}){
      const vegetation=['pine','oak','blossom','moss-rock'].includes(type);
      const v=vegetation?Math.abs(Math.floor(x*7+z*3))%4:0,src=prefab(type,v,opts.tint),obj=new T.Mesh(src.geometry,src.material);
      const nominal=({'bell-tower':8.25,bakery:6.5,cottage:6.5,apothecary:6.5,windmill:6.5,'root-arch':5.7,lantern:2.5,dummy:1.87})[type]||1;
      const f=size/nominal;
      const ang=opts.angle??(vegetation?Math.sin(x*2+z)*2.6:['cottage','bakery','apothecary'].includes(type)?-Math.sign(x)*.30:0);
      obj.scale.setScalar(f);
      if(type==='curtainWall')obj.scale.x=opts.span/wallBayWidth;
      if(['pine','oak','blossom'].includes(type))obj.userData.occludingTree=true;
      if(type==='dummy')obj.userData.trainingDummy=true;
      obj.position.set(x,0,z);obj.rotation.y=ang;obj.updateMatrixWorld();
      const box=new T.Box3().copy(src.geometry.boundingBox).applyMatrix4(obj.matrixWorld);
      const dim=box.getSize(new T.Vector3());
      const outer=Math.max(Math.abs(x),Math.abs(z))>38;
      if(!outer&&!['sidewalk','bridge'].includes(type))castSilhouette(obj);
      const solid=opts.solid;
      const addBlock=(cx,cz,w,d,margin=.07)=>blocks.push({x:cx,z:cz,w:w+2*margin,d:d+2*margin});
      if(['cottage','bakery','apothecary','bell-tower','windmill'].includes(type)){
        const w=({'bell-tower':2.8,windmill:2.6})[type]||4.85,d=({'bell-tower':2.7,windmill:2.6})[type]||3.38;
        const c=Math.abs(Math.cos(ang)),s=Math.abs(Math.sin(ang));
        addBlock(x,z,(c*w+s*d)*f,(c*d+s*w)*f);
      }else if(type==='fieldGate'){
        for(const sign of [-1,1])addBlock(x+sign*2.42*f,z,1.22*f,1.16*f,.34);
      }else if(type==='curtainWall'){
        addBlock(x,z,dim.x,dim.z,.34);
      }else if(type==='watchTurret'){
        addBlock(x,z,2.02*f,2.02*f,.34);
      }else if(src.userData.footRadius!==undefined){
        const radius=src.userData.footRadius*f+.48;
        blocks.push({x,z,radius,w:radius*2,d:radius*2});
      }else if(type==='outfitterStall'||type==='produceStall'){
        const c=Math.abs(Math.cos(ang)),s=Math.abs(Math.sin(ang));
        addBlock(x,z,(c*2.40+s*1.28)*f,(c*1.28+s*2.40)*f);
      }else if(type==='weaponRack'||type==='bench'){
        const c=Math.abs(Math.cos(ang)),s=Math.abs(Math.sin(ang));
        addBlock(x,z,(c*1.85+s*.55)*f,(c*.55+s*1.85)*f);
      }else if(type==='root-arch'){
        for(const sign of [-1,1])addBlock(x+sign*2.13*f*Math.cos(ang),z-sign*2.13*f*Math.sin(ang),.78*f,1.04*f);
      }else if(type==='bridge'){
        for(const sign of [-1,1])addBlock(x,z+sign*.87*f,4.04*f,.105*f);
      }else if(type==='fence')addBlock(x,z,2.46*Math.abs(Math.cos(ang))+.12,2.46*Math.abs(Math.sin(ang))+.12);
      else if(solid)addBlock(x,z,solid,solid);
      if(!outer&&!['sidewalk','fence','bridge','curtainWall','watchTurret'].includes(type))shadow(x-.05*f,z+.13*f,dim.x*.90,Math.max(.30,dim.z*.83));
      if(type==='windmill'){
        const fan=prefab('sails'),rotor=new T.Mesh(fan.geometry,fan.material);rotor.position.set(0,2.98,1.48);obj.add(rotor);turning.push(rotor);
      }
      if(!outer&&(obj.userData.occludingTree||(dim.y>2.25&&type!=='lantern'))){
        group.add(obj);occluders.push({obj,box,alpha:1,base:src.material,ghost:null});
      }else if(obj.children.length||obj.userData.trainingDummy){group.add(obj);}
      else{
        const key=[type,v,opts.tint||0xffffff,Math.floor(x/56),Math.floor(z/56)].join(':');
        if(!small.has(key))small.set(key,{src,list:[]});
        small.get(key).list.push(obj.matrix.clone());
      }
      return obj;
    }
    function bake(){
      const soft=document.createElement('canvas');soft.width=soft.height=1024;
      const c=soft.getContext('2d');c.filter='blur(2px)';c.drawImage(shadowCanvas,0,0);
      const map=new T.CanvasTexture(soft);map.colorSpace=T.SRGBColorSpace;
      const groundShadow=new T.Mesh(new T.PlaneGeometry(extent,extent),new T.MeshBasicMaterial({map,color:0x45536d,transparent:true,opacity:.41,depthWrite:false}));
      groundShadow.rotation.x=-Math.PI/2;groundShadow.position.y=.102;groundShadow.renderOrder=2;group.add(groundShadow);
      for(const {src,list} of small.values()){
        const mesh=new T.InstancedMesh(src.geometry,src.material,list.length);
        list.forEach((m,i)=>mesh.setMatrixAt(i,m));mesh.computeBoundingSphere();district(list[0].elements[12],list[0].elements[14]).add(mesh);
      }
      small.clear();
    }
    function tick(dt,camera,player){
      for(const d of districts.values())d.root.visible=Math.abs(player.x-d.x)<105&&Math.abs(player.z-d.z)<105;
      for(const fan of turning)fan.rotation.z-=dt*.24;
      cameraRight.setFromMatrixColumn(camera.matrixWorld,0);
      for(let i=0;i<samples.length;i++){
        const [side,height]=samples[i],ray=sight[i];
        hero.copy(player).addScaledVector(cameraRight,side);hero.y+=height;
        delta.copy(hero).sub(camera.position);ray.far=delta.length()-.04;
        ray.set(camera.position,delta.normalize());
      }
      for(const o of occluders){
        const covered=sight.some((ray,i)=>(i===0||o.obj.userData.occludingTree)
          &&ray.ray.intersectsBox(o.box)&&ray.intersectObject(o.obj,false).length>0);
        const alpha=covered ? .20 : 1;o.alpha+=(alpha-o.alpha)*(1-Math.exp(-12*dt));
        if(o.alpha<.975){
          if(!o.ghost){o.ghost=o.base.clone();o.ghost.transparent=true;o.ghost.depthWrite=false;o.ghost.forceSinglePass=true;}
          o.obj.material=o.ghost;o.ghost.opacity=o.alpha;
        }else o.obj.material=o.base;
      }
    }
    return {add,bake,tick};
  }
  return {ready:atlas.ready,zone};
}
