// Header dimensions from ReferenceData's world and world/re map_cache.dat.
export const cellSize=1.7;
const grids={town:[312,392,'prontera'],field:[400,400,'prt_fild08'],dungeon:[200,200,'prt_maze01']};
export const maps=Object.fromEntries(Object.entries(grids).map(([name,[columns,rows,source]])=>{
  const halfX=columns*cellSize/2,halfZ=rows*cellSize/2;
  return [name,Object.freeze({columns,rows,source,halfX,halfZ})];
}));
export const fieldGates={south:maps.field.halfZ-6,north:6-maps.field.halfZ};
export const plazaWarp=Object.freeze({x:3.8,z:-1.25});
export const meadowWarp=Object.freeze({x:0,z:fieldGates.south-36});
export const dungeonGate=maps.dungeon.halfZ-6;
export function withinMap(name,x,z){
  const {halfX,halfZ}=maps[name];
  return Math.abs(x)<halfX-.45&&Math.abs(z)<halfZ-.45;
}
// Each shape is inserted in every bucket it overlaps, including long wall runs.
export function obstacleIndex(blocks){
  const buckets=new Map(),span=12;
  const key=(x,z)=>x+','+z;
  for(const b of blocks){
    const w=b.radius||b.w/2,d=b.radius||b.d/2;
    for(let i=Math.floor((b.x-w)/span);i<=Math.floor((b.x+w)/span);i++){
      for(let j=Math.floor((b.z-d)/span);j<=Math.floor((b.z+d)/span);j++){
        const k=key(i,j);if(!buckets.has(k))buckets.set(k,[]);
        buckets.get(k).push(b);
      }
    }
  }
  const blocked=(x,z)=>buckets.get(key(Math.floor(x/span),Math.floor(z/span)))?.some(b=>
    b.radius?(x-b.x)**2+(z-b.z)**2<b.radius**2:Math.abs(x-b.x)<b.w/2&&Math.abs(z-b.z)<b.d/2)??false;
  function intersects(a,dx,dz,b){
    if(b.radius){
      const len=dx*dx+dz*dz,t=Math.max(0,Math.min(1,((b.x-a.x)*dx+(b.z-a.z)*dz)/(len||1)));
      return (a.x+dx*t-b.x)**2+(a.z+dz*t-b.z)**2<b.radius**2;
    }
    let near=0,far=1;
    for(const [start,delta,center,half] of [[a.x,dx,b.x,b.w/2],[a.z,dz,b.z,b.d/2]]){
      if(!delta){if(Math.abs(start-center)>=half)return false;continue;}
      const t1=(center-half-start)/delta,t2=(center+half-start)/delta;
      near=Math.max(near,Math.min(t1,t2));far=Math.min(far,Math.max(t1,t2));
      if(near>=far)return false;
    }
    return true;
  }
  blocked.segment=(a,b)=>{
    const dx=b.x-a.x,dz=b.z-a.z,steps=Math.max(1,Math.ceil(Math.max(Math.abs(dx),Math.abs(dz))/span));
    const seen=new Set();let x=a.x,z=a.z;
    for(let i=1;i<=steps;i++){
      const endX=a.x+dx*i/steps,endZ=a.z+dz*i/steps;
      for(let u=Math.floor(Math.min(x,endX)/span);u<=Math.floor(Math.max(x,endX)/span);u++){
        for(let v=Math.floor(Math.min(z,endZ)/span);v<=Math.floor(Math.max(z,endZ)/span);v++){
          for(const shape of buckets.get(key(u,v))||[]){
            if(seen.has(shape))continue;
            if(intersects(a,dx,dz,shape))return true;
            seen.add(shape);
          }
        }
      }
      x=endX;z=endZ;
    }
    return false;
  };
  return blocked;
}
