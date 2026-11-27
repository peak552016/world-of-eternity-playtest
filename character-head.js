import * as T from './vendor/three.module.min.js';
import {paintFace} from './avatar-head.js';
import {palettes} from './appearance.js';

// Chin rows in the original 384 x 504 registered turnarounds, male then female.
const chins={Swordman:[171,152],Archer:[161,154],Thief:[169,163],Novice:[181,173],Merchant:[181,165],Acolyte:[183,176],Mage:[186,186]};
const capJobs=new Set(['Novice','Merchant','Acolyte','Mage']);
export const wearsHeadwear=job=>capJobs.has(job);
export const chinRow=profile=>chins[profile.job][Number(profile.gender==='female')];
const TAU=Math.PI*2, clamp=T.MathUtils.clamp, ease=T.MathUtils.smoothstep;

// Keep the original brim, badges and feathers. Give the central fabric a single
// top projection sampled from the back panel; the projection travels with the bone.
export function paintHeadwear(material){
  material.onBeforeCompile=shader=>{
    shader.vertexShader='varying vec3 capBind;\n'+shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\ncapBind=position;');
    shader.fragmentShader='varying vec3 capBind;\n'+shader.fragmentShader.replace('#include <map_fragment>',`
      #include <map_fragment>
      vec2 radial=vec2(capBind.x,capBind.z+.035)/vec2(.16,.19);
      float amount=smoothstep(.855,.95,capBind.y)*(1.-smoothstep(.65,1.,length(radial)));
      vec2 panel=vec2(.9-radial.x*.019,1.-(.097+radial.y*.042));
      vec3 fabric=texture2D(map,panel).rgb;
      float difference=length(diffuseColor.rgb-fabric);
      diffuseColor.rgb=mix(diffuseColor.rgb,fabric,amount*(1.-smoothstep(.24,.52,difference)));
    `);
  };
}
export function createHead(profile,paint,regions,box,bone){
  const W=384,H=504,chin=chinRow(profile);
  const rgb=paint.getContext('2d').getImageData(0,0,5*W,H).data;
  const at=(view,x,y)=>4*(Math.round(y)*5*W+view*W+Math.round(x));
  // Follow the head component from the cheeks upward, excluding bows and staves.
  const views=Array.from({length:5},(_,v)=>{
    let last=192;const rows=[];
    for(let y=chin;y>=0;y--){
      const runs=[];let left=-1;
      for(let x=38;x<=347;x++){
        const solid=x<347&&rgb[at(v,x,y)+3]>140;
        if(solid&&left<0)left=x;
        if(!solid&&left>=0){runs.push([left,x-1]);left=-1;}
      }
      const score=([a,b])=>Math.max(0,a-last,last-b)*2.9+Math.abs((a+b)/2-last)*.35-Math.min(75,b-a)*.18;
      runs.sort((a,b)=>score(a)-score(b));
      const hit=runs[0];if(!hit||Math.max(0,hit[0]-last,last-hit[1])>27)break;
      const [l,r]=hit;last=(l+r)*.5;rows[y]={x:last,r:Math.max(1,(r-l)*.5)};
    }
    return {rows,top:rows.findIndex(Boolean)};
  });
  const top=views[0].top, span=chin-top;
  const row=(v,t)=>views[v].rows[Math.round(views[v].top+(chin-views[v].top)*clamp(t,0,1))];
  const norm=1/(box.max.y-box.min.y);
  const front=row(0,.52),sideView=row(2,.52);
  const averaged=(v,t,key)=>[-.05,-.025,0,.025,.05].reduce((sum,d)=>sum+row(v,t+d)[key],0)/5;
  function shell(a,t){
    const f=averaged(0,t,'r'),s=averaged(2,t,'r');
    const oval=Math.sqrt(Math.max(0,1-((t-.51)/.51)**2));
    const width=.90*front.r*oval+.10*f;
    const depth=.90*sideView.r*oval+.10*s;
    const cx=front.x;
    const ear=Math.exp(-((Math.abs(a)-1.42)**2)/.028-((t-.75)**2)/.006);
    const rim=6*ear;
    const nose=5.5*Math.exp(-((t-.77)**2)/.003)*Math.max(0,Math.cos(a))**19;
    const lean=1-ease(t,0,.65);
    return [(cx-W/2+(width+rim)*Math.sin(a)-18*lean)*norm,(493-top-span*t-box.min.y)*norm,
      ((sideView.x-W/2)*.45+depth*.84*Math.cos(a)+nose-16*lean)*norm];
  }
  // Median painted midtone supplies the selected hair colour, including custom tints.
  const mid=[[],[],[]];for(let y=.26;y<.55;y+=.025)for(let x=-.5;x<=.5;x+=.06){
    const line=row(4,y),p=at(4,line.x+x*line.r,views[4].top+y*(chin-views[4].top));
    for(let k=0;k<3;k++)mid[k].push(rgb[p+k]);
  }
  const base=mid.map(values=>values.sort((a,b)=>a-b)[Math.floor(values.length*.54)]);
  const female=profile.gender==='female';
  function hairline(a){return .86-(.43+.04*Math.cos(3*a))*(.5+.5*Math.cos(a))**2;}
  // Sample skin tone only. Hair and collar ink are never sampled onto the cheek.
  const cheeks=[[],[],[]];
  for(let sy=top+Math.round(span*.57);sy<chin-2;sy++){
    for(let sx=128;sx<255;sx++){
      const i=at(0,sx,sy);
      if(regions.data[i]!==100||rgb[i+3]<250)continue;
      for(let c=0;c<3;c++)cheeks[c].push(rgb[i+c]);
    }
  }
  const skin=cheeks.map(samples=>samples.sort((a,b)=>a-b)[Math.floor(samples.length*.60)]);
  const hex=channels=>'#'+channels.map(c=>Math.round(c).toString(16).padStart(2,'0')).join('');
  const features=document.createElement('canvas');
  paintFace({skin:hex(skin),hair:hex(base),eyes:palettes.eyes[profile.eyes]||palettes.eyes[0],
    lips:palettes.lips[profile.lips]||palettes.lips[0]},female,0,features);
  const cw=features.width,ch=512,canvas=document.createElement('canvas');canvas.width=cw;canvas.height=ch;
  const ctx=canvas.getContext('2d');ctx.fillStyle=hex(skin);ctx.fillRect(0,0,cw,ch);
  // Register the painted eyes below the fringe and the mouth above the chin.
  ctx.drawImage(features,0,ch*.205,cw,ch*.86);
  const out=ctx.getImageData(0,0,cw,ch);
  for(let y=0;y<ch;y++){
    const t=y/(ch-1);
    for(let x=0;x<cw;x++){
      const a=(x/(cw-1)-.5)*TAU,side=Math.abs(a);
      const d=((side-1.42)/.17)**2+((t-.75)/.082)**2;
      const ear=Math.exp(-2.4*d);
      const rim=Math.exp(-((Math.sqrt(d)-.83)**2)/.055);
      const light=1-.07*(1-Math.cos(a))*.5-.045*ease(t,.82,1);
      const scalp=1-ease(t,hairline(a)-.13,hairline(a)-.055);
      const flow=a*9+3.8*Math.sqrt(t+.03)+.65*Math.sin(2*a-3*t);
      const under=.93+.10*Math.cos(flow)+.045*Math.cos(4*flow)+.045*Math.cos(a+1);
      const i=4*(y*cw+x);
      // The archer illustrations use a shorter face and differently spaced eyes.
      // Keep their frontal expression, fading it out before either cheek turns away.
      const archerFront=profile.job==='Archer'?(1-ease(side,.62,.90))*ease(t,.34,.47)*(1-ease(t,.91,.98)):0;
      const line=row(0,t);
      const source=at(0,line.x+Math.sin(a)*(line.r-1),top+t*span);
      for(let k=0;k<3;k++){
        const colour=out.data[i+k]+(rgb[source+k]-out.data[i+k])*archerFront;
        const face=colour*(light+.035*rim)+ear*(k===0?-8:-23);
        out.data[i+k]=face+(base[k]*under-face)*scalp;
      }
    }
  }
  ctx.putImageData(out,0,0);const map=new T.CanvasTexture(canvas);map.colorSpace=T.SRGBColorSpace;map.wrapS=T.RepeatWrapping;map.anisotropy=4;
  const pos=[],uv=[],indices=[],colors=[];
  function point(a,t,offset=0,shade=1){
    const p=shell(a,t);
    const lift=1-ease(t,0,.49),side=Math.sqrt(1-lift*lift);
    pos.push(p[0]+Math.sin(a)*side*offset,p[1]+lift*offset,p[2]+Math.cos(a)*side*offset);
    uv.push(.5+a/TAU,1-t);colors.push(shade,shade,shade);
  }
  function grid(w,h,draw){
    const start=pos.length/3;
    for(let j=0;j<=h;j++)for(let i=0;i<=w;i++)draw(i/w,j/h);
    for(let j=0;j<h;j++)for(let i=0;i<w;i++){
      const k=start+j*(w+1)+i;indices.push(k,k+w+1,k+1,k+1,k+w+1,k+w+2);
    }
  }
  grid(54,38,(x,t)=>point((x-.5)*TAU,t));
  // Close the polar ring and tuck the chin under the collar.
  for(const t of [0,1]){
    const start=pos.length/3;
    for(let i=0;i<=80;i++)point((i/80-.5)*TAU,t);
    const poles=Array.from({length:3},(_,k)=>(shell(0,t)[k]+shell(Math.PI,t)[k])*.5);
    pos.push(...poles);uv.push(.5,1-t);colors.push(1,1,1);
    for(let i=0;i<80;i++)indices.push(start+i,start+i+1,start+81);
  }
  const bodyCount=indices.length;
  {
    // Tapered, overlapping locks follow a swept part. Raised center ridges and
    // free tips give the temples and nape relief even in strict profile.
    for(let layer=0;layer<2;layer++){
      const n=layer?15:11;
      for(let i=0;i<n;i++){
        const angle=(i+.47*layer+.18*Math.sin(i*3.7))/n*TAU-Math.PI;
        const twist=(female?.80:.95)*Math.sin(angle-.54)+.21*Math.sin(i*2.3);
        const end=(layer?hairline(angle)+.015:.45)+.055*Math.sin(i*4.1);
        grid(10,15,(u,v)=>{
          const root=layer?.14+.04*Math.sin(i):.003;
          const t=root+(end-root)*v;
          const taper=Math.min(1,(1-v)*3.3)**.85;
          const width=(Math.PI/n)*(1.18+.31*Math.cos(i*2))*taper;
          const a=angle+twist*(1-v)**1.35+(u-.5)*2*width+.22*v**3*Math.sin(i*5.2);
          const ridge=Math.sin(Math.PI*u)**.72;
          const tip=(female?.029:.039)*v**3*(.75+.3*Math.cos(i*.9));
          point(a,t,.001+.009*layer+.016*ridge*Math.sin(Math.PI*v)+tip);
          // Use each lock's longitudinal coordinate for highlights and fine ink.
          uv[uv.length-2]=u;uv[uv.length-1]=v;
          const glow=.91+.17*Math.cos(a+.9)-.08*v+.065*Math.sin(i*1.4);
          colors.splice(-3,3,glow,glow,glow);
        });
      }
    }
  }
  const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(pos,3));g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));g.setAttribute('color',new T.Float32BufferAttribute(colors,3));g.setIndex(indices);
  const mat=new T.MeshBasicMaterial({map,vertexColors:true,side:T.DoubleSide});
  const lockCanvas=document.createElement('canvas');lockCanvas.width=128;lockCanvas.height=256;
  const brush=lockCanvas.getContext('2d'),pixels=brush.createImageData(128,256);
  for(let y=0;y<256;y++)for(let x=0;x<128;x++){
    const u=x/127,v=1-y/255,curve=u+.045*Math.sin(v*5+u*3);
    const crest=Math.sin(u*Math.PI)**.72;
    const gleam=Math.exp(-((v-.46-.14*u)**2)/.010)*Math.exp(-((u-.38)**2)/.055);
    let value=.55+.56*crest+.20*gleam+.055*Math.sin(curve*30+.4*v);
    for(const f of [.10,.25,.57,.84])value-=.18*Math.exp(-((curve-f)**2)/.000055)*Math.sin(Math.PI*v);
    for(let k=0;k<3;k++)pixels.data[4*(y*128+x)+k]=base[k]*value+gleam*(k===0?12:5);
    pixels.data[4*(y*128+x)+3]=255;
  }
  brush.putImageData(pixels,0,0);const lockMap=new T.CanvasTexture(lockCanvas);lockMap.colorSpace=T.SRGBColorSpace;
  const locks=new T.MeshBasicMaterial({map:lockMap,vertexColors:true,side:T.DoubleSide});
  g.addGroup(0,bodyCount,0);g.addGroup(bodyCount,indices.length-bodyCount,1);
  const mesh=new T.Mesh(g,[mat,locks]);mesh.name='Layered hair and face';
  mesh.position.y=-.665;bone.add(mesh);
  return {tint(color){mat.color.copy(color);locks.color.copy(color);},dispose(){map.dispose();lockMap.dispose();g.dispose();mat.dispose();locks.dispose();}};
}
