import {maps} from './map-scale.js';
import {streets} from './town-layout.js';
import {setting} from './journey-rules.js';

const $=id=>document.getElementById(id);
const hint='แตะจุดหมายเพื่อเดิน · ลากเพื่อเลื่อนแผนที่';
export function bindZoneChart(getGame,clearInput){
  const dialog=$('zoneMap'),canvas=$('zoneChart'),status=$('chartStatus');
  const ctx=canvas.getContext('2d'),minus=$('chartMinus'),plus=$('chartPlus');
  let zoom=1,cx=0,cz=0,scale=1,width=1,height=1,drag=null,cursor=null;
  const sx=x=>width/2+(x-cx)*scale,sz=z=>height/2+(z-cz)*scale;
  function dot(x,z,r,fill){
    ctx.beginPath();ctx.arc(sx(x),sz(z),r,0,Math.PI*2);ctx.fillStyle=fill;ctx.fill();
  }
  function paint(){
    if(!dialog.open)return;
    const {town,expedition}=getGame(),zone=expedition.zone,{halfX,halfZ}=maps[zone];
    width=canvas.clientWidth;height=canvas.clientHeight;
    const dpr=Math.min(devicePixelRatio||1,2);
    const w=Math.round(width*dpr),h=Math.round(height*dpr);
    if(canvas.width!==w||canvas.height!==h){canvas.width=w;canvas.height=h;}
    ctx.setTransform(dpr,0,0,dpr,0,0);ctx.clearRect(0,0,width,height);
    scale=Math.min((width-20)/(2*halfX),(height-20)/(2*halfZ))*zoom;
    const limitX=Math.max(0,halfX-(width-20)/(2*scale)),limitZ=Math.max(0,halfZ-(height-20)/(2*scale));
    cx=Math.max(-limitX,Math.min(limitX,cx));cz=Math.max(-limitZ,Math.min(limitZ,cz));
    ctx.save();ctx.beginPath();ctx.rect(sx(-halfX),sz(-halfZ),2*halfX*scale,2*halfZ*scale);ctx.clip();
    ctx.fillStyle=zone==='town'?'#85967a':zone==='field'?'#738e68':'#566775';ctx.fillRect(0,0,width,height);
    function line(points,color,weight){
      ctx.strokeStyle=color;ctx.lineWidth=weight;ctx.beginPath();
      points.forEach(([x,z],i)=>i?ctx.lineTo(sx(x),sz(z)):ctx.moveTo(sx(x),sz(z)));ctx.stroke();
    }
    if(zone==='town'){
      ctx.fillStyle='#d5c49b';
      for(const [l,r,b,f] of streets)ctx.fillRect(sx(l),sz(b),(r-l)*scale,(f-b)*scale);
      dot(0,2.75,3.93*scale,'#eadcc0');
    }else if(zone==='field'){
      const river=[],trail=[];
      for(let z=-halfZ;z<=halfZ;z+=2){
        river.push([7.7+1.15*Math.sin(z*.23)+.55*Math.cos(z*.37),z]);
        trail.push([.9*Math.sin(z*.15)+.42*Math.cos(z*.34),z]);
      }
      line(river,'#78adaa',Math.max(1,2.5*scale));line(trail,'#d3c498',Math.max(1,3*scale));
    }else{
      for(let x=-112;x<=112;x+=56)line([[x,-halfZ+2],[x,halfZ-2]],'#929495',Math.max(1,4*scale));
      for(let z=-120;z<=120;z+=60)line([[-halfX+2,z],[halfX-2,z]],'#929495',Math.max(1,3.5*scale));
    }
    for(const b of town.buildings){
      if(sx(b.x+b.w/2)<0||sx(b.x-b.w/2)>width||sz(b.z+b.d/2)<0||sz(b.z-b.d/2)>height)continue;
      if(b.radius)dot(b.x,b.z,Math.max(.8,b.radius*scale),'#435f52');
      else{ctx.fillStyle=zone==='town'?'#745e49':'#536054';ctx.fillRect(sx(b.x-b.w/2),sz(b.z-b.d/2),Math.max(1,b.w*scale),Math.max(1,b.d*scale));}
    }
    for(const e of expedition.enemies)if(e.hp>0)dot(e.x,e.z,2.4,'#ee927e');
    for(const l of town.landmarks){
      dot(l.x,l.z,l.to?5:3.2,'#283c40');dot(l.x,l.z,l.to?3.6:2.4,l.to?'#c7a4ff':'#f8ce72');
    }
    const route=expedition.routePoints;
    if(route.length){
      ctx.setLineDash([5,4]);line([town.player,...route].map(p=>[p.x,p.z]),'#ffe598',2);ctx.setLineDash([]);
      const end=route[route.length-1];dot(end.x,end.z,4.5,'#ffe598');
    }
    dot(town.player.x,town.player.z,5.5,'#123e41');dot(town.player.x,town.player.z,3.7,'#70f2e0');
    if(cursor){ctx.strokeStyle='#fff';ctx.lineWidth=1.5;ctx.beginPath();ctx.arc(sx(cursor.x),sz(cursor.z),8,0,Math.PI*2);ctx.stroke();}
    ctx.restore();minus.disabled=zoom===1;plus.disabled=zoom===16;
  }
  $('openZoneMap').onclick=()=>{
    const {town,expedition}=getGame();if(!town||!expedition)return;
    clearInput();zoom=1;cx=cz=0;drag=cursor=null;
    $('zoneMapTitle').textContent=setting[expedition.zone].name;
    const {columns,rows}=maps[expedition.zone];$('zoneMapSize').textContent=columns+' × '+rows+' ช่อง';
    const gates=$('chartGates');gates.replaceChildren();
    const nearest=new Map(),distance=g=>Math.hypot(g.x-town.player.x,g.z-town.player.z);
    for(const g of town.landmarks)if(g.to&&(!nearest.has(g.to)||distance(g)<distance(nearest.get(g.to))))nearest.set(g.to,g);
    for(const g of nearest.values()){
      const b=document.createElement('button');b.type='button';b.textContent='✦ เดินไปวาร์ปสู่'+setting[g.to].name;
      b.onclick=()=>{if(expedition.walkToGate(g.id))dialog.close();else status.textContent='หาทางไปประตูวาร์ปไม่ได้';};gates.append(b);
    }
    status.textContent=hint;dialog.showModal();paint();
  };
  $('closeZoneMap').onclick=()=>dialog.close();
  dialog.onclose=()=>{drag=cursor=null;};
  function magnify(multiplier){
    if(zoom===1){const {town}=getGame();cx=town.player.x;cz=town.player.z;}
    zoom=Math.min(16,Math.max(1,zoom*multiplier));paint();
  }
  plus.onclick=()=>magnify(2);minus.onclick=()=>magnify(.5);
  function choose(point){
    const {expedition}=getGame();
    if(expedition.walkTo(point)){dialog.close();return;}
    status.textContent='เดินไปจุดนี้ไม่ได้ ลองเลือกพื้นว่างหรือถนน';cursor=point;paint();
  }
  canvas.onpointerdown=e=>{
    if(drag||e.button!==0)return;
    canvas.setPointerCapture(e.pointerId);drag={id:e.pointerId,x:e.clientX,y:e.clientY,cx,cz,moved:false};
  };
  canvas.onpointermove=e=>{
    if(drag?.id!==e.pointerId)return;
    const dx=e.clientX-drag.x,dy=e.clientY-drag.y;
    if(!drag.moved&&Math.hypot(dx,dy)<6)return;
    drag.moved=true;cx=drag.cx-dx/scale;cz=drag.cz-dy/scale;cursor=null;paint();
  };
  canvas.onpointerup=e=>{
    if(drag?.id!==e.pointerId)return;
    const tap=!drag.moved;drag=null;
    if(tap){
      const r=canvas.getBoundingClientRect();
      choose({x:cx+(e.clientX-r.left-width/2)/scale,z:cz+(e.clientY-r.top-height/2)/scale});
    }
  };
  canvas.onlostpointercapture=canvas.onpointercancel=()=>{drag=null;};
  canvas.onkeydown=e=>{
    const directions={ArrowUp:[0,-1],ArrowDown:[0,1],ArrowLeft:[-1,0],ArrowRight:[1,0]};
    if(!directions[e.key]&&e.key!=='Enter')return;
    e.preventDefault();cursor??={x:getGame().town.player.x,z:getGame().town.player.z};
    if(e.key==='Enter'){choose(cursor);return;}
    const [x,z]=directions[e.key],m=maps[getGame().expedition.zone],step=(e.shiftKey?12:3)/scale;
    cursor.x=Math.max(.5-m.halfX,Math.min(m.halfX-.5,cursor.x+x*step));
    cursor.z=Math.max(.5-m.halfZ,Math.min(m.halfZ-.5,cursor.z+z*step));
    if(sx(cursor.x)<10||sx(cursor.x)>width-10)cx=cursor.x;
    if(sz(cursor.z)<10||sz(cursor.z)>height-10)cz=cursor.z;
    paint();
  };
  new ResizeObserver(paint).observe(canvas);
}
