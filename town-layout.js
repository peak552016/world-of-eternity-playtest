import * as T from './vendor/three.module.min.js';
import {northWarp,placeTownWalls} from './town-perimeter.js';
export {northWarp};
import {maps} from './map-scale.js';

// An orthogonal street union keeps junctions flat and the outside curb continuous.
export const streets=[
  [-2.65,2.65,northWarp.z-1.0,25],[-18,18,2.35,5.55],[-18,18,-10.60,-7.90],[-18,18,10.35,12.90],
  [-14.7,-12.25,-20.5,20.5],[12.35,14.8,-20.5,20.5],[-6.65,-2,-.35,1.16],
  [2,8.80,-.24,2.55],[-9,-2,5.3,7.80],[-14.4,14.3,-21.50,-19.4]
];
const {halfX,halfZ}=maps.town;
streets[0][3]=halfZ-4;
for(let x=-210;x<=210;x+=42)if(x)streets.push([x-1.9,x+1.9,4-halfZ,halfZ-4]);
for(let z=-288;z<=288;z+=48)streets.push([4-halfX,halfX-4,z===0?2.35:z-2,z===0?5.55:z+2]);
export function townFloorHeight(x,z){
  if(Math.hypot(x,z-2.75)<3.93)return .072;
  let edge=false;
  for(const [left,right,back,front] of streets){
    if(x>=left&&x<=right&&z>=back&&z<=front)return .022;
    if(x>=left-.13&&x<=right+.13&&z>=back-.13&&z<=front+.13)edge=true;
  }
  return edge ? .048 : 0;
}
function makeStreets(group,road){
  const xs=[...new Set(streets.flatMap(([a,b])=>[a,b]))].sort((a,b)=>a-b);
  const zs=[...new Set(streets.flatMap(([a,b,c,d])=>[c,d]))].sort((a,b)=>a-b);
  const inside=(x,z)=>streets.some(([a,b,c,d])=>x>a&&x<b&&z>c&&z<d);
  const roadV=[],roadUV=[],curbV=[],curbUV=[];
  function face(v,u,a,b,c,d,tile){
    for(const [x,y,z] of [a,b,c,a,c,d]){
      v.push(x,y,z);u.push(x/tile,z/tile);
    }
  }
  for(let i=0;i<xs.length-1;i++)for(let j=0;j<zs.length-1;j++){
    const l=xs[i],r=xs[i+1],k=zs[j],f=zs[j+1],x=(l+r)/2,z=(k+f)/2;
    if(!inside(x,z))continue;
    face(roadV,roadUV,[l,.022,f],[r,.022,f],[r,.022,k],[l,.022,k],4.9);
    for(const [needed,cl,cr,ck,cf] of [
      [!inside(l-.01,z),l-.13,l,k,f],[!inside(r+.01,z),r,r+.13,k,f],
      [!inside(x,k-.01),l,r,k-.13,k],[!inside(x,f+.01),l,r,f,f+.13]
    ]){
      if(needed)face(curbV,curbUV,[cl,.048,cf],[cr,.048,cf],[cr,.048,ck],[cl,.048,ck],2.05);
    }
  }
  function append(v,u,color){
    const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(v,3));g.setAttribute('uv',new T.Float32BufferAttribute(u,2));
    group.add(new T.Mesh(g,new T.MeshBasicMaterial({map:road,color})));
  }
  append(roadV,roadUV,0xd5d9e0);append(curbV,curbUV,0xffe2a3);
}
function plaza(group){
  const canvas=document.createElement('canvas');canvas.width=canvas.height=640;const c=canvas.getContext('2d');c.translate(320,320);
  const colors=['#c6b7a2','#c0b9ac','#b2aea7','#cbc4b0','#a9a6a2','#c9bdae','#b8b7aa'];
  let state=5513;const random=()=>{state=(Math.imul(state,1664525)+1013904223)>>>0;return state/4294967296;};
  for(let k=0;k<13;k++){
    const lo=k*23,hi=lo+24,count=5+k*3,angle=Math.PI*2/count,shift=k%2*angle*.56;
    for(let i=0;i<count;i++){
      const a=i*angle+shift,b=(i+1)*angle+shift;
      c.beginPath();c.arc(0,0,hi,a,b);c.arc(0,0,lo,b,a,true);c.closePath();c.fillStyle=colors[Math.floor(random()*colors.length)];c.fill();c.strokeStyle='#847d7666';c.lineWidth=1.7;c.stroke();
    }
  }
  for(const [r,w,col] of [[294,8,'#927963'],[280,4,'#e6d4a5'],[220,4,'#b7a58d'],[195,5,'#e3d5b7'],[115,4,'#a9977c']]){
    c.lineWidth=w;c.strokeStyle=col;c.beginPath();c.arc(0,0,r,0,2*Math.PI);c.stroke();
  }
  for(let i=0;i<8;i++){
    c.save();c.rotate(i*Math.PI/4);c.fillStyle=i%2?'#c9b590':'#a28b76';c.beginPath();c.moveTo(0,-177);c.lineTo(8,-149);c.lineTo(0,-133);c.lineTo(-8,-149);c.closePath();c.fill();c.restore();
  }
  c.fillStyle='#b59364';c.strokeStyle='#937d6c';c.lineWidth=5;c.beginPath();c.moveTo(-64,45);c.quadraticCurveTo(-49,28,-46,-6);c.quadraticCurveTo(-44,-65,0,-68);c.quadraticCurveTo(44,-65,46,-6);c.quadraticCurveTo(49,28,64,45);c.closePath();c.fill();c.stroke();c.beginPath();c.ellipse(0,54,14,9,0,0,2*Math.PI);c.fill();
  const t=new T.CanvasTexture(canvas);t.colorSpace=T.SRGBColorSpace;t.anisotropy=4;
  const obj=new T.Mesh(new T.PlaneGeometry(8.45,8.45),new T.MeshBasicMaterial({map:t,alphaTest:.14}));obj.rotation.x=-Math.PI/2;obj.position.set(0,.072,2.75);group.add(obj);
}
function signpost(group,x,z){
  const post=new T.Group();post.position.set(x,0,z);
  const timber=new T.MeshBasicMaterial({color:0x81664c}),brass=new T.MeshBasicMaterial({color:0xe2be71});
  function block(x,y,w,h,d,mat){const piece=new T.Mesh(new T.BoxGeometry(w,h,d),mat);piece.position.set(x,y,0);post.add(piece);}
  block(0,1.01,.12,2.02,.12,timber);block(0,.18,.22,.36,.21,brass);block(0,2.03,.16,.10,.16,brass);
  for(const [dir,y,text,color] of [[-1,1.81,'ลานฝึก','#774a3c'],[1,1.44,'ตลาด','#346865']]){
    const c=document.createElement('canvas');c.width=256;c.height=80;
    const g=c.getContext('2d');g.fillStyle=color;g.strokeStyle='#efce92';g.lineWidth=4;
    g.beginPath();g.moveTo(dir<0?22:3,4);g.lineTo(dir>0?231:252,4);if(dir>0)g.lineTo(254,40);g.lineTo(dir>0?231:252,76);
    g.lineTo(dir<0?22:3,76);if(dir<0)g.lineTo(2,40);g.closePath();g.fill();g.stroke();
    g.fillStyle='#fff0d0';g.textAlign='center';g.textBaseline='middle';g.font='bold 49px "Leelawadee UI",Tahoma,sans-serif';g.fillText(text,127,40);
    const texture=new T.CanvasTexture(c);texture.colorSpace=T.SRGBColorSpace;
    for(const reverse of [false,true]){
      const label=new T.Mesh(new T.PlaneGeometry(1.28,.40),new T.MeshBasicMaterial({map:texture,transparent:true,alphaTest:.20}));
      label.position.set(dir*.42,y,reverse?-.078:.078);if(reverse)label.rotation.y=Math.PI;post.add(label);
    }
  }
  group.add(post);
}
export function buildTownSquare(group,put,use){
  makeStreets(group,use('street-paving',true));plaza(group);signpost(group,2.91,3.93);
  placeTownWalls(put);
  // Houses face their ward's cross street. Alternating blocks open onto orchards.
  const styles=['cottage','bakery','apothecary'];
  for(let i=-5;i<=5;i++)for(let j=-6;j<=6;j++){
    if(i===0&&j===0)continue;
    const x=i*42,z=j*48,k=Math.abs(i*7+j*11);
    for(const side of [-1,1]){
      put(styles[(k+(side+1))%3],x+side*9,z+9,6.6,{angle:0});
      put(k%3?'cottage':'blossom',x+side*12,z-9,k%3?6.8:5.2,{angle:Math.PI});
      put(k%2?'oak':'blossom',x+side*17,z+16,5.3);
    }
  }
  put('bell-tower',3.8,-16.5,8.1);
  const homes=[
    ['cottage',-5.7,-3.7,6.7,.04],['bakery',6,-4.7,6.9,-.06],['apothecary',-8.4,-14.0,7.3,.08],
    ['cottage',8.80,-14.5,6.8,-.10],['cottage',-9.2,1.3,5.8,1.52],['bakery',-9.7,-4.7,5.6,1.62],
    ['apothecary',10.0,6.7,6.0,-1.56],['cottage',8.3,16.7,6.8,3.12],['bakery',-5.8,16.6,6.5,3.08],
    ['cottage',-10.2,16.8,5.5,3.16],['apothecary',-17.7,-2.0,6.5,1.55],['cottage',17.8,-3.2,6.5,-1.57],
    ['bakery',-18,8,6.0,1.52],['apothecary',19,8.3,6.0,-1.52],['cottage',17.9,-14,6.7,-1.56],
    ['cottage',-18.6,-15,7.0,1.57],['bakery',6.5,-25,6.2,.02],['cottage',-5.9,-25,6.4,.02],
    ['apothecary',-23,-14.2,6.4,1.61],['bakery',22.7,-14.2,6.1,-1.55]
  ];
  for(const [id,x,z,size,angle] of homes)put(id,x,z,size,{angle});
  // Stalls face the east plaza. NPC footprints and the through-street stay clear.
  put('outfitterStall',7.38,.68,1.14,{angle:-.72});
  put('produceStall',9.56,-1.35,1.02,{angle:-.42});
  put('plazaFountain',0,-5.30,1.37);
  put('weaponRack',-6.47,5.42,1.06,{angle:.61});
  put('dummy',-7.51,7.13,1.97);put('dummy',2,-.8,1.87);
  put('bench',2.72,5.95,.95,{angle:-.7});put('bench',-2.86,-1.00,.93,{angle:.68});
  for(const [x,z,angle] of [[-6.7,8.26,0],[-8.9,8.26,0],[-9.76,7.11,1.57],[6.9,-2.21,0],[9.25,-2.21,0],[-5.78,-.95,0],[-8.07,-.95,0]]){
    put('fence',x,z,.93,{angle});
  }
  put('blossom',-8.2,3.26,4.9,{solid:.75});put('blossom',10.36,1.47,5.25,{solid:.8});
  for(const [x,z,s] of [[-3.65,-6.68,3.70],[3.85,-7,4],[-10.7,8.7,5.6],[10.7,9,5.4],[4.4,-11.6,4.8],[-10.75,-11.85,5.25],[-6.5,13.7,3.9],[6.4,13.8,4.52]]){
    put('oak',x,z,s*1.18,{solid:.71});
  }
  for(const side of [-1,1]){
    for(const z of [-8,-2.75,5.9,8.1]){
      const x=side*(z<0?3.35:4.18);
      put('flowerUrn',x,z,.95,{solid:1.0});
      for(let i=0;i<5;i++){
        const angle=i*Math.PI*.4;
        put('wildflowers',x+.22*Math.cos(angle),z+.22*Math.sin(angle),.85+i%3*.11);
      }
    }
    for(let i=0;i<19;i++){
      const z=-10+i*.98,x=side*(z<0?2.93:5.3);
      if(Math.abs(z-1.15)<1.6||Math.abs(z-4.9)<1.0)continue;
      put('wildflowers',x+.18*Math.cos(i*4.7),z,.55+(i%3)*.10);
    }
    put('townStandard',side*3.2,-9.4,1.05,{angle:side*.14,solid:.26});
  }
  for(const [x,z] of [[-3.46,-2.53],[3.38,-2.50],[-2.63,6.08],[3.70,5.74],[-2.7,-10.9],[2.8,-10.9],[7.8,2.39],[-6.2,3.4]]){
    put('lantern',x,z,2.23,{solid:.18});
  }
}
