import * as T from './vendor/three.module.min.js';
let texture;
export function makeContactShadow(width=1.15,depth=.8){
  if(!texture){
    const canvas=document.createElement('canvas');canvas.width=canvas.height=96;
    const ctx=canvas.getContext('2d'),shade=ctx.createRadialGradient(48,48,0,48,48,47);
    shade.addColorStop(0,'rgba(26,20,38,.79)');shade.addColorStop(.34,'rgba(32,27,48,.58)');shade.addColorStop(.7,'rgba(40,39,52,.22)');shade.addColorStop(1,'rgba(45,42,57,0)');
    ctx.fillStyle=shade;ctx.fillRect(0,0,96,96);texture=new T.CanvasTexture(canvas);texture.colorSpace=T.SRGBColorSpace;
  }
  const m=new T.Mesh(new T.PlaneGeometry(width,depth),new T.MeshBasicMaterial({map:texture,transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-2}));
  m.rotation.x=-Math.PI/2;m.position.y=.13;m.renderOrder=3;m.userData.actorShadow=true;return m;
}

// Read the current art once, including customized and mirrored walking/attack frames.
// Canvas rows run top down; sprite pivots and shadow coordinates run bottom up.
export function measureFooting(sheet){
  const pixels=sheet.getContext('2d').getImageData(0,0,sheet.width,sheet.height).data;
  const w=sheet.width/5,h=sheet.height/5;
  function frame(column,row){
    const x0=column*w,y0=row*h,bottom=new Int16Array(w).fill(-1);
    for(let x=Math.floor(w*.14);x<Math.ceil(w*.86);x++){
      for(let y=h-1;y>h*.72;y--){
        if(pixels[4*((y0+y)*sheet.width+x0+x)+3]<155)continue;
        bottom[x]=y;break;
      }
    }
    const bands=[];let first=-1;
    for(let x=0;x<=w;x++){
      if(x<w&&bottom[x]>=0){if(first<0)first=x;continue;}
      if(first>=0&&x-first>w*.045)bands.push([first,x]);
      first=-1;
    }
    const lowest=range=>Math.max(...bottom.subarray(...range));
    // Overlapping boots in profile give a single contact. Where soles touch,
    // a notch in the bottom outline separates the two points of support.
    if(bands.length===1){
      const [l,r]=bands[0],length=r-l;
      if(length>w*.20){
        let split=Math.round((l+r)/2);
        for(let x=l+Math.floor(length*.26);x<r-length*.26;x++)if(bottom[x]<bottom[split])split=x;
        if(bottom[split]+2<Math.min(lowest([l,split]),lowest([split,r])))bands.splice(0,1,[l,split],[split,r]);
      }
    }
    bands.sort((a,b)=>lowest(b)-lowest(a));
    const soles=bands.slice(0,2).map(range=>{
      const y=lowest(range);let sum=0,n=0;
      for(let x=range[0];x<range[1];x++)if(bottom[x]>=y-3){sum+=x+.5;n++;}
      const average=sum/n;let contactX=range[0],nearest=Infinity;
      for(let x=range[0];x<range[1];x++){
        const gap=Math.abs(x+.5-average);
        if(bottom[x]>=y-1&&gap<nearest){nearest=gap;contactX=x;}
      }
      return {u:(contactX+.5)/w,v:1-(y+1)/h};
    });
    if(!soles.length)soles.push({u:.5,v:0});
    return {anchor:soles[0].v,soles};
  }
  return Array.from({length:5},(_,r)=>Array.from({length:5},(_,c)=>frame(c,r)));
}
