// Fortification dimensions are shared by the road, masonry meshes, and field transfer.
import {maps} from './map-scale.js';
const east=maps.town.halfX-3,west=-east,south=maps.town.halfZ-3,north=-south;
export const northWarp=Object.freeze({x:0,z:north-1.20});
export const wallBayWidth=4.5;

export function placeTownWalls(put){
  const gateScale=1.12,gatePierX=2.42*gateScale;
  function run(x0,z0,x1,z1){
    const dx=x1-x0,dz=z1-z0,length=Math.hypot(dx,dz);
    const count=Math.ceil(length/wallBayWidth),span=length/count;
    for(let i=0;i<count;i++){
      const t=(i+.5)/count;
      put('curtainWall',x0+t*dx,z0+t*dz,1,{angle:Math.atan2(-dz,dx),span});
    }
  }
  run(west,north,-gatePierX,north);
  run(gatePierX,north,east,north);
  run(west,south,east,south);
  run(west,north,west,south);
  run(east,north,east,south);
  for(const x of [west,east])for(const z of [north,south])put('watchTurret',x,z,1);
  put('fieldGate',0,north,gateScale);
}

function curtain(p){
  const stone='stone-gable',w=wallBayWidth;
  p.box(0,.16,0,w,.32,1.02,stone,0xc2b4a0);
  p.box(0,1.13,0,w,1.72,.82,stone,0xe2d7bd);
  p.box(0,.52,0,w,.105,.91,stone,0xd4bd99);
  p.box(0,1.98,0,w,.15,.96,stone,0xd0bea0);
  for(const x of [-1.70,-.57,.57,1.70]){
    p.box(x,2.25,0,.59,.48,.77,stone,0xe7d9bc);
    p.box(x,2.51,0,.63,.08,.83,stone,0xcbb998);
  }
  // The broader central pier and its dressed cap break up the long masonry run.
  p.box(0,1.12,0,.33,1.72,.99,stone,0xdaceb1);
  p.box(0,2.02,0,.44,.13,1.04,stone,0xc6b391);
}

function turret(p){
  const stone='stone-gable',roof='apothecary-roof';
  p.box(0,.20,0,2.02,.40,2.02,stone,0xc3b49b);
  p.box(0,1.65,0,1.73,2.58,1.73,stone,0xe0d5bc);
  p.box(0,2.83,0,1.91,.15,1.91,stone,0xc9bda3);
  for(const side of [-1,1]){
    p.box(0,2.14,.871*side,.12,.55,.016,'wood',0x645948);
    p.box(.871*side,2.14,0,.016,.55,.12,'wood',0x645948);
  }
  p.box(0,3.04,0,2.02,.24,2.02,'timber',0xab9675);
  const e=1.18,y=3.15,tip=[0,4.47,0];
  const rim=[[-e,y,e],[e,y,e],[e,y,-e],[-e,y,-e]];
  for(let i=0;i<4;i++){
    const a=rim[i],b=rim[(i+1)%4];
    p.surface([a,b,tip],roof,0xc7d7dc);
    p.beam(a,tip,.055,'metal',0xd0b47e);
  }
  p.rings([[0,4.37,0,.09,.09],[0,4.53,0,.085,.085],[0,4.76,0,.009,.009]],8,'metal',0xe6cb8e);
}
export const wallPrefabs={curtainWall:curtain,watchTurret:turret};
