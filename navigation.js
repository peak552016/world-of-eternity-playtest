const gap=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
function clear(a,b,walk){
  if(walk.segment)return walk.segment(a,b);
  const steps=Math.ceil(gap(a,b)/.22);
  for(let i=1;i<=steps;i++){
    const t=i/steps;
    if(!walk(a.x+(b.x-a.x)*t,a.z+(b.z-a.z)*t))return false;
  }
  return true;
}
// Find a walkable approach within interaction range; the target itself may be solid.
export function findRoute(start,target,reach,walk){
  const distance=gap(start,target);
  if(distance<=reach)return [];
  const approach={x:target.x+(start.x-target.x)*reach*.88/distance,z:target.z+(start.z-target.z)*reach*.88/distance};
  if(clear(start,approach,walk))return [approach];
  // Goal-directed search also handles a quest on the far side of a full field.
  const first={x:start.x,z:start.z,parent:null,cost:0,score:distance};
  const heap=[],best=new Map([['0,0',0]]);
  function push(node){
    let i=heap.length;heap.push(node);
    while(i){const parent=(i-1)>>1;if(heap[parent].score<=node.score)break;heap[i]=heap[parent];i=parent;}
    heap[i]=node;
  }
  function pop(){
    const top=heap[0],tail=heap.pop();
    if(heap.length){
      let i=0;
      while(i*2+1<heap.length){
        let child=i*2+1;if(child+1<heap.length&&heap[child+1].score<heap[child].score)child++;
        if(heap[child].score>=tail.score)break;heap[i]=heap[child];i=child;
      }
      heap[i]=tail;
    }
    return top;
  }
  push(first);let last;
  const steps=[[0,-1],[0,1],[-1,0],[1,0],[1,-1],[-1,-1],[1,1],[-1,1]];
  for(let searched=0;heap.length&&searched<24000;searched++){
    const from=pop(),ix=Math.round(from.x-start.x),iz=Math.round(from.z-start.z);
    if(from.cost>best.get(ix+','+iz))continue;
    const left=gap(from,target);
    if(left<=reach){last=from;break;}
    if(left<1.5&&walk(target.x,target.z)&&clear(from,target,walk)){
      last={...target,parent:from};break;
    }
    if(searched%24===0&&clear(from,approach,walk)){last={...approach,parent:from};break;}
    for(const [dx,dz] of steps){
      const x=start.x+ix+dx,z=start.z+iz+dz,key=(ix+dx)+','+(iz+dz);
      const cost=from.cost+(dx&&dz?Math.SQRT2:1);
      if(cost>=(best.get(key)??Infinity)-1e-8||!walk(x,z))continue;
      if(dx&&dz&&(!walk(x,from.z)||!walk(from.x,z)))continue;
      const node={x,z,cost,score:cost+1.12*Math.hypot(x-target.x,z-target.z),parent:from};
      if(!clear(from,node,walk))continue;
      best.set(key,cost);push(node);
    }
  }
  if(!last)return null;
  const raw=[];
  for(let cell=last;cell.parent;cell=cell.parent)raw.push({x:cell.x,z:cell.z});
  raw.reverse();
  const result=[];let anchor=start;
  for(let i=0;i<raw.length;){
    let j=i;
    // Try the far endpoint first to avoid repeatedly tracing the same long road.
    if(clear(anchor,raw[raw.length-1],walk))j=raw.length-1;
    else while(j+1<raw.length&&clear(anchor,raw[j+1],walk))j++;
    anchor=raw[j];result.push(anchor);i=j+1;
  }
  return result;
}
