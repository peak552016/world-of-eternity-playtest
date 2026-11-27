import {createModelPreview} from './model-preview.js';
import {preferences,resourceMeter} from './presentation.js';
import {createTownLife} from './town-life.js';
import {startJourney} from './journey.js';
import {palettes} from './appearance.js';
import {attachTownPainting} from './town-painting.js';
import {createWorldActor} from './world-actors.js';
import {playCombatSound,unlockSound,soundEnabled,setSound} from './combat-sound.js';
import {bindZoneChart} from './zone-chart.js';
import {buildTown} from './world.js';

import {looks,boundedLevel,statusAt,firstLevel,showBook} from './jobs.js';
const $=id=>document.getElementById(id);
const base={name:'นักเดินทาง',gender:'male',job:'Novice',baseLevel:1,jobLevel:1,hair:0,skin:0,eyes:0,lips:0};
let profile={...base};
try{const saved=JSON.parse(localStorage.getItem('row-character-v1'));if(saved&&typeof saved==='object') profile={...base,...saved};}catch{}
if(!['male','female'].includes(profile.gender))profile.gender='male';
for(const key of ['hair','skin','eyes','lips'])if(![0,1,2].includes(profile[key]))profile[key]=0;
if(typeof profile.name!=='string'||!profile.name.trim())profile.name=base.name;
const labels={hair:'สีผม',skin:'สีผิว',eyes:'สีตา',lips:'สีปาก'}; 
let life;const modelPreview=createModelPreview();
const controls=preferences(()=>profile.job,()=>looks[profile.job].slots.map(id=>data?.skills[id]?.Description),()=>{if(town){renderActions();updateHUD();}});
let data, routeData, expedition, status, mana=0, tap=null;
const paused=()=>$('townWindow').open || $('settings').open || $('jobBook').open || $('journal').open || $('zoneMap').open;
let town,state='entry',last=0,health=0,potions=3,postCount=0,now=0,noticeUntil=0;
const practiceStations=new Map();
let lockedDummy=null,queuedDummy=null;
function stationAt(at){
  const key=Math.round(at.x*100)+','+Math.round(at.z*100);
  if(!practiceStations.has(key))practiceStations.set(key,{point:at.clone(),hp:100,respawnAt:0});
  return practiceStations.get(key);
}
function selectDummy(at,attack){
  lockedDummy=stationAt(at);
  if(attack)action(0);
}
const readyAt=Array(6).fill(0),keys=new Set(),fingers=new Map();
let stick={x:0,y:0},joyId=null,follow=null,orbit=null,pinch=0;
function error(e){console.error(e);$('problem').hidden=false;$('problem').querySelector('p').textContent='เปิดฉากเกมไม่ได้ โปรดลองเปิดด้วย Safari หรือ Chrome ที่รองรับ WebGL แล้วโหลดใหม่';}
function screen(s){clearInput();state=s;for(const id of ['entry','login','creator','play'])$(id).hidden=id!==s;if(s==='creator')modelPreview.show(profile);else modelPreview.hide();}
function clearInput(){queuedDummy=null;tap=null;keys.clear();fingers.clear();stick={x:0,y:0};joyId=null;follow=null;orbit=null;pinch=0;$('knob').style.transform='';}
function button(text,fn){const b=document.createElement('button');b.type='button';b.textContent=text;b.onclick=fn;return b;}
function swatches(){
  $('gender').replaceChildren(...[['male','ชาย'],['female','หญิง']].map(([v,n])=>{const b=button(n,()=>change('gender',v));b.setAttribute('aria-pressed',profile.gender===v);return b;}));
  $('colors').replaceChildren(...Object.entries(labels).map(([key,name])=>{
    const row=document.createElement('div');row.className='color-row';const label=document.createElement('span');label.textContent=name;row.append(label);
    palettes[key].forEach((color,i)=>{const b=button('',()=>change(key,i));b.style.background=color;b.setAttribute('aria-label',name+' '+(i+1));b.setAttribute('aria-pressed',profile[key]===i);row.append(b);});return row;
  }));
}
function refresh(){return modelPreview.update(profile);}
function change(key,value){profile[key]=value;swatches();refresh().catch(error);}
async function init(){
  const mark=resourceMeter(7);
  const json=async file=>{const r=await fetch('./'+file);if(!r.ok)throw Error(file);const result=await r.json();mark();return result;};
  const painting=async src=>{const img=new Image();img.src=src;await img.decode();mark();};
  const [ids,db,route,catalog]=await Promise.all([json('classes.json'),json('job-data.json'),json('route-data.json'),json('card-data.json'),painting('./art/eternity-battle.webp'),painting('./art/frostbell.webp'),document.fonts.load('16px '+getComputedStyle(document.body).fontFamily.split(',')[0],'เมือง World').then(mark)]);data=db;routeData={...route,cardCatalog:catalog};
  for(const id of ids)$('job').add(new Option(looks[id].name+' · '+id,id));
  if(!ids.includes(profile.job))profile.job=base.job;
  $('nickname').value=profile.name;$('job').value=profile.job;
  for(const [i,id] of ids.entries()){
    const b=button(looks[id].name,()=>{$('job').value=id;$('job').dispatchEvent(new Event('change'));});
    b.dataset.job=id;b.title=id;const sigil=document.createElement('i');sigil.textContent=['✧','⚔','✶','➶','✙','⚖','♢'][i];b.prepend(sigil);$('jobRoster').append(b);
  }
  function syncLevels(){
    for(const b of $('jobRoster').children)b.setAttribute('aria-pressed',String(b.dataset.job===profile.job));
    const job=data.jobs[profile.job];
    for(const [key,max] of [['baseLevel',job.maxBaseLevel],['jobLevel',job.maxJobLevel]]){
      profile[key]=boundedLevel(profile[key],max);$(key).max=max;$(key).value=profile[key];
    }
    status=statusAt(job,profile.baseLevel,profile.jobLevel);
    $('heroClass').textContent=looks[profile.job].name+' · '+profile.job;
    $('inspect').textContent='HP '+status.hp+'   ·   SP '+status.sp+'   |   ดูสเตตัสและสกิล ›';
  }
  for(const key of ['baseLevel','jobLevel'])$(key).onchange=()=>{profile[key]=$(key).value;syncLevels();};
  $('job').onchange=()=>{profile.job=$('job').value;syncLevels();refresh().catch(error);};
  syncLevels();
  swatches();$('start').hidden=false;
}
$('start').onclick=()=>{unlockSound();screen('login');};
$('combatAudio').checked=soundEnabled();
$('combatAudio').onchange=e=>setSound(e.currentTarget.checked);
$('loginBack').onclick=()=>screen('entry');
for(const id of ['google','guest','register'])$(id).onclick=()=>screen('creator');
$('back').onclick=()=>screen('login');
$('profile').onsubmit=async e=>{
  e.preventDefault();if($('enter').disabled)return;profile.name=$('nickname').value.trim()||base.name;
  $('enter').disabled=true;$('enter').textContent='กำลังเข้าเมือง…';
  try{
    $('profile').inert=true;
    unlockSound();
    const actor=await attachTownPainting(await createWorldActor(profile),profile);
    if(!town)town=await buildTown($('world'),actor);
    else town.setActor(actor);
    try{localStorage.setItem('row-character-v1',JSON.stringify(profile));}catch{}
    $('overheadName').textContent=profile.name;$('playername').textContent=profile.name;$('playerjob').textContent=profile.job+' · '+profile.baseLevel;
    expedition?.close();
    status=statusAt(data.jobs[profile.job],profile.baseLevel,profile.jobLevel);
    resetPractice();renderActions();
    life=createTownLife(profile,routeData,{
      zone:()=>expedition?.zone, travel:id=>{expedition?.cancel();expedition?.travel(id);}, quake:(kind,at,r,d)=>{town.areaFX(kind,at,r,d);if(kind==='NPC_EARTHQUAKE')playCombatSound(kind,'earth',true);},
      player:()=>town.player,target:()=>town.target,stop:()=>expedition?.cancel(),
      heal:n=>{health=Math.min(status.hp,health+n);updateHUD();},toast,book:pane=>expedition?.openBook(pane),
      toDummy:()=>expedition?.toDummy(),supplies:()=>potions,cardCount:()=>expedition?.cardCount||0,refresh:updateHUD
    });
    let previousBaseHp=null;
    expedition=startJourney(town,routeData,data,profile,{
      toast,npc:id=>life.meet(id),selectDummy,clear:clearInput,vitals:()=>({max:status.hp,hp:health,potions:potions+life.reserves(),mana}),potion:()=>action(5),
      zoneTitle(id,s){lockedDummy=queuedDummy=null;logEvent('เดินทางถึง'+s.name);const n=$('arrival');n.children[0].textContent=({town:'เมือง',field:'ทุ่ง',dungeon:'ดันเจี้ยน'})[id];n.children[1].textContent=s.name;n.children[2].textContent=s.short;n.hidden=false;n.getAnimations().forEach(a=>a.cancel());n.animate([{opacity:0},{opacity:1,offset:.2},{opacity:1,offset:.65},{opacity:0}],{duration:2100,fill:'forwards'});},
      levels(baseLevel,jobLevel,gear){
        const old=status;status=statusAt(data.jobs[profile.job],baseLevel,jobLevel);
        const baseHp=status.hp;status.hp+=gear.maxHp;
        health=previousBaseHp===null?status.hp:Math.min(status.hp,health+Math.max(0,baseHp-previousBaseHp));
        previousBaseHp=baseHp;mana=Math.min(status.sp,mana+Math.max(0,status.sp-old.sp));
        $('playerjob').textContent=profile.job+' · '+baseLevel;updateHUD();
      },
      heal(amount){health=Math.min(status.hp,health+amount);updateHUD();},
      hurt(amount){town.hit();health=Math.max(0,health-amount);updateHUD();return health===0;},
      spend(cost){mana-=cost;updateHUD();},
      rest(){health=status.hp;mana=status.sp;potions=3;updateHUD();}
    });
    const ctx=$('portrait').getContext('2d'),source=actor.portraitSource,unit=source.width/(5*192);
    ctx.clearRect(0,0,76,76);ctx.drawImage(source,41*unit,9*unit,108*unit,108*unit,0,0,76,76);
    screen('play');updateHUD();last=performance.now();
    if(!loopStarted){loopStarted=true;requestAnimationFrame(loop);}
  }catch(err){error(err);}finally{$('profile').inert=false;$('enter').disabled=false;$('enter').textContent='เข้าเมือง →';}
};
function updateHUD(){
  $('health').style.width=(100*health/status.hp)+'%';$('hpText').textContent='HP '+health+' / '+status.hp;
  $('mana').style.width=(100*mana/status.sp)+'%';$('spText').textContent='SP '+mana+' / '+status.sp;
  document.querySelector('.a5 span').textContent='×'+(potions+(life?.reserves()||0));
  $('quest').textContent=postCount?'โจมตีหุ่นสำเร็จ '+postCount+' ครั้ง':'เดินไปหาหุ่นฝึก แล้วโจมตี';
}
const eventFeed=$('eventFeed');
function logEvent(message){
  const list=eventFeed.querySelector('ol');
  if(message===$('eventLatest').textContent)return;
  $('eventLatest').textContent=message;
  const item=document.createElement('li');item.textContent=message;list.prepend(item);
  if(list.children.length>8)list.lastElementChild.remove();
}
function toast(msg){logEvent(msg);$('toast').textContent=msg;noticeUntil=now+1.65;$('toast').style.opacity='1';}
function resetPractice(){
  health=status.hp;mana=status.sp;potions=3;practiceStations.clear();lockedDummy=queuedDummy=null;postCount=0;readyAt.fill(0);
}
const skillIcon={
  NV_FIRSTAID:3,NV_TRICKDEAD:15,SM_BASH:0,SM_MAGNUM:1,SM_PROVOKE:0,SM_ENDURE:2,
  MG_FIREBOLT:4,MG_COLDBOLT:5,MG_LIGHTNINGBOLT:6,MG_NAPALMBEAT:7,AC_DOUBLE:8,AC_SHOWER:9,AC_CHARGEARROW:8,AC_CONCENTRATION:10,
  AL_HOLYLIGHT:11,AL_HEAL:3,AL_BLESSING:11,AL_INCAGI:10,MC_CARTREVOLUTION:12,MC_MAMMONITE:13,MC_LOUD:10,
  TF_POISON:14,TF_SPRINKLESAND:12,TF_THROWSTONE:0,TF_HIDING:15
};
function renderActions(){
  const look=looks[profile.job];
  $('actions').replaceChildren(...Array.from({length:6},(_,i)=>{
    const id=look.slots[controls.slot(i)-1], skill=data.skills[id];
    const name=i===0?look.attack:i===5?'ยาฟื้นพลัง':skill?.Description||'ช่องว่าง';
    const b=button('',()=>action(controls.slot(i)));b.className='action a'+i;b.dataset.slot=String(controls.slot(i));b.disabled=i>0&&i<5&&!skill;
    b.title=b.ariaLabel=name+(skill?' · Lv.1 · '+firstLevel(skill.Requires?.SpCost,'Amount')+' SP':'');
    if(i===5)b.style.backgroundPosition='100% 100%';
    else{
      b.classList.add('jobAction');b.style.setProperty('--job-color',look.color);
      if(i===0){
        const icon=document.createElement('i');icon.className='skillArt';
        const index=({Mage:7,Archer:8,Acolyte:11,Merchant:12,Thief:14})[profile.job]??0;
        icon.style.backgroundPosition=(index%4)*100/3+'% '+Math.floor(index/4)*100/3+'%';b.append(icon);
      }else{
        if(skill){
          const index=skillIcon[id];const face=document.createElement('i');face.className='skillArt';
          face.style.backgroundPosition=(index%4)*100/3+'% '+Math.floor(index/4)*100/3+'%';b.append(face);
        }else b.append(document.createTextNode('—'));
      }
    }
    const tag=document.createElement('span');tag.textContent=['ตี','1','2','3','4','×3'][i];b.append(tag);return b;
  }));
}
function pressAction(slot){
  const key=document.querySelector('#actions button[data-slot="'+slot+'"]');
  if(!key||key.disabled)return;
  const compact=matchMedia('(prefers-reduced-motion: reduce)').matches;
  key.getAnimations().forEach(a=>a.cancel());
  key.animate(compact?[{filter:'brightness(1.65)'},{filter:'brightness(1)'}]:
    [{filter:'brightness(1.7)',transform:'scale(.91)'},{filter:'brightness(1.16)',transform:'scale(1.035)',offset:.58},{filter:'brightness(1)',transform:'scale(1)'}],
    {duration:compact?120:185,easing:'ease-out'});
}
function action(i){
  if(state!=='play'||paused())return;
  pressAction(i);
  if(now<readyAt[i])return;
  if(i===5){
    if(health===status.hp||(!potions&&!life.reserves())){toast(health===status.hp?'พลังชีวิตเต็มแล้ว':'ยาหมดแล้ว');return;}
    if(potions)potions--;else life.consume();health=Math.min(status.hp,health+35);town.effect('#ff8198',town.player);toast('ดื่มยาฝึก');updateHUD();return;
  }
  if(expedition.zone!=='town'){expedition.cast(i);return;}
  const station=lockedDummy??stationAt(town.target);
  if(i===0&&lockedDummy){
    if(!station.hp){toast('หุ่นฝึกกำลังฟื้นตัว');return;}
    const reach=['arrow','spell'].includes(looks[profile.job].style)?10:4;
    expedition.approachDummy(station.point,reach-.18,()=>{queuedDummy=station;});
    return;
  }
  queuedDummy=null;
  practiceAction(i,station);
}
function practiceAction(i,station){
  const look=looks[profile.job],id=look.slots[i-1],skill=i?data.skills[id]:null;
  if(i&&!skill)return;
  const cost=firstLevel(skill?.Requires?.SpCost,'Amount');
  if(cost>mana){toast('SP ไม่พอ · พักฟื้นได้ในเมนู');return;}
  const againstDummy=!skill||['Attack','Ground'].includes(skill.TargetType)||id==='SM_MAGNUM';
  const ranged=look.style==='arrow'||look.style==='spell'||skill?.Type==='Magic'||id==='TF_THROWSTONE';
  const style=skill?.Type==='Magic'&&againstDummy?'spell':look.style;
  if(againstDummy && !station.hp){toast('หุ่นฝึกกำลังฟื้นตัว');return true;}
  const inRange=Math.hypot(town.player.x-station.point.x,town.player.z-station.point.z)<=(ranged?10:4);
  if(againstDummy&&!inRange){toast('เข้าใกล้หุ่นฝึกอีกนิด');return true;}
  const name=skill?.Description||look.attack;
  const color=({Fire:'#ff965e',Water:'#92d9ff',Wind:'#a9f7d3',Holy:'#ffebaa'})[skill?.Element]||look.color;
  const started=town.attack(againstDummy?station.point:town.player,style,color,()=>{
    // Count contact with a training prop. This is not a character damage formula.
    if(againstDummy){
      station.hp=Math.max(0,station.hp-10);postCount++;
      if(Math.hypot(station.point.x-town.target.x,station.point.z-town.target.z)<.2)life.hit();
      health=Math.max(1,health-3);
      if(!station.hp)station.respawnAt=now+3;
    }
    if(skill){const kind=({SM_MAGNUM:'fire',MC_CARTREVOLUTION:'earth',AC_SHOWER:'arrow',MG_NAPALMBEAT:'ghost',MG_FIREBOLT:'fire',MG_COLDBOLT:'ice',MG_LIGHTNINGBOLT:'lightning',TF_POISON:'poison'})[id]||(againstDummy?'slash':'holy');town.areaFX(kind,againstDummy?station.point:town.player,1.65);}
    toast(name+(againstDummy?' · โดนหุ่นฝึก':' · ทดลองท่า'));updateHUD();
  },id);
  if(!started)return false;
  mana-=cost;
  readyAt[i]=now+firstLevel(skill?.Cooldown,'Time')/1000;
  updateHUD();return true;
}
function moveJoy(e){const b=$('joy').getBoundingClientRect(),radius=b.width*.40;let x=(e.clientX-b.left-b.width/2)/radius,y=(e.clientY-b.top-b.height/2)/radius;const length=Math.max(1,Math.hypot(x,y));stick={x:x/length,y:y/length};$('knob').style.transform='translate('+stick.x*radius*.72+'px,'+stick.y*radius*.72+'px)';}
$('joy').onpointerdown=e=>{e.preventDefault();if(joyId!==null)return;queuedDummy=null;expedition?.cancel();joyId=e.pointerId;$('joy').setPointerCapture(joyId);moveJoy(e);};
$('joy').onpointermove=e=>{if(e.pointerId===joyId)moveJoy(e);};
$('joy').onlostpointercapture=()=>{joyId=null;stick={x:0,y:0};$('knob').style.transform='';};
const surface=$('world');
const gap=()=>{const a=[...fingers.values()];return a.length===2?Math.hypot(a[0].x-a[1].x,a[0].y-a[1].y):0;};
surface.addEventListener('contextmenu',e=>e.preventDefault());
surface.onpointerdown=e=>{
  if(!town||state!=='play'||paused())return;e.preventDefault();surface.setPointerCapture(e.pointerId);
  if(e.pointerType==='mouse'&&e.button===0){queuedDummy=null;expedition.cancel();}
  if(e.pointerType==='mouse' && e.button===0 && expedition.pick(e.clientX,e.clientY,true))return;
  if(e.pointerType!=='mouse')tap=fingers.size?null:{x:e.clientX,y:e.clientY,id:e.pointerId};
  if(e.pointerType==='mouse'){if(e.button===0)follow={x:e.clientX,y:e.clientY};if(e.button===2)orbit=e.clientX;}
  else{fingers.set(e.pointerId,{x:e.clientX,y:e.clientY});pinch=gap();}
};
surface.onpointermove=e=>{
  if(!town||state!=='play')return;
  if(tap&&Math.hypot(e.clientX-tap.x,e.clientY-tap.y)>7)tap=null;
  if(e.pointerType==='mouse'){
    if(follow&&e.buttons&1)follow={x:e.clientX,y:e.clientY};
    if(orbit!==null&&e.buttons&2){town.orbit((orbit-e.clientX)*.008);orbit=e.clientX;}
  }else if(fingers.has(e.pointerId)){
    const prev=fingers.get(e.pointerId);fingers.set(e.pointerId,{x:e.clientX,y:e.clientY});const d=gap();
    if(d&&pinch)town.zoomBy((pinch-d)*.038);else if(fingers.size===1)town.orbit((prev.x-e.clientX)*.008);pinch=d;
  }
};
surface.onpointerup=e=>{if(tap?.id===e.pointerId){expedition.pick(e.clientX,e.clientY);tap=null;}if(e.pointerType==='mouse'){if(!(e.buttons&1))follow=null;if(!(e.buttons&2))orbit=null;}fingers.delete(e.pointerId);pinch=gap();};
surface.onlostpointercapture=e=>{if(e.pointerType==='mouse'){follow=null;orbit=null;}fingers.delete(e.pointerId);pinch=gap();};
surface.onwheel=e=>{if(state==='play'){e.preventDefault();town.zoomBy(Math.sign(e.deltaY)*1.15);}};
window.addEventListener('blur',clearInput);document.addEventListener('visibilitychange',()=>{if(document.hidden)clearInput();last=performance.now();});
window.addEventListener('keydown',e=>{if(state!=='play'||paused())return;if(e.code==='KeyZ'&&!e.repeat){e.preventDefault();expedition.toggleAuto();return;}if(!e.repeat&&['KeyF','KeyX','KeyJ'].includes(e.code)){
    e.preventDefault();if(e.code==='KeyF')expedition.interact();else if(e.code==='KeyX')expedition.cast(6);else expedition.openBook();return;}
  if(['KeyW','KeyA','KeyS','KeyD'].includes(e.code)){queuedDummy=null;expedition.cancel();}
  if(['KeyW','KeyA','KeyS','KeyD','Space','Digit1','Digit2','Digit3','Digit4','KeyR'].includes(e.code)){e.preventDefault();keys.add(e.code);if(!e.repeat){if(e.code==='Space')action(0);if(e.code.startsWith('Digit'))action(controls.slot(+e.code.slice(-1)));if(e.code==='KeyR')action(5);}}});
window.addEventListener('keyup',e=>keys.delete(e.code));
$('menu').onclick=()=>{clearInput();controls.settings();$('settings').showModal();};$('resume').onclick=()=>$('settings').close();
$('edit').onclick=()=>{$('settings').close();screen('creator');};
function openBook(){clearInput();const lv=state==='play'?expedition.levels():null;showBook(data,lv?{...profile,baseLevel:lv.base.level,jobLevel:lv.job.level}:profile,lv?expedition.gear:null);$('jobBook').showModal();}
$('inspect').onclick=openBook;
$('stats').onclick=()=>{$('settings').close();openBook();};
$('closeBook').onclick=()=>$('jobBook').close();
$('rest').onclick=()=>{if(expedition.zone!=='town')expedition.recall();health=status.hp;mana=status.sp;potions=3;updateHUD();$('settings').close();toast('ฟื้นพลังและเตรียมยาฝึกแล้ว');};
bindZoneChart(()=>({town,expedition}),clearInput);
function minimap(){
  const c=$('map').getContext('2d'),wide=expedition.zone==='town',scale=wide?4:5.6;
  const x=v=>80+(v-town.player.x)*scale,z=v=>80+(v-town.player.z)*scale;
  const coords=Math.round(town.player.x)+' , '+Math.round(town.player.z);
  if($('coords').textContent!==coords)$('coords').textContent=coords;
  c.fillStyle=wide?'#384752':'#3f534b';c.fillRect(0,0,160,160);
  const map=town.mapImage;
  if(map){
    c.drawImage(map.canvas,x(map.centerX-map.extent),z(map.centerZ-map.extent),2*map.extent*scale,2*map.extent*scale);
    c.fillStyle='rgba(12,25,33,.24)';c.fillRect(0,0,160,110);
  }else for(const b of town.buildings){c.fillStyle='#9f9884';c.fillRect(x(b.x-b.w/2),z(b.z-b.d/2),b.w*scale,b.d*scale);}
  const route=expedition.routePoints;
  if(route.length){
    c.strokeStyle='#ffe196';c.lineWidth=2;c.setLineDash([3,2]);c.beginPath();c.moveTo(x(town.player.x),z(town.player.z));
    for(const p of route)c.lineTo(x(p.x),z(p.z));
    c.stroke();c.setLineDash([]);
    const end=route[route.length-1];c.beginPath();c.arc(x(end.x),z(end.z),3,0,2*Math.PI);c.fillStyle='#ffe196';c.fill();
  }
  for(const l of town.landmarks){
    if(l.to){
      c.beginPath();c.arc(x(l.x),z(l.z),5,0,Math.PI*2);c.fillStyle='#58427e';c.fill();c.strokeStyle='#f3dcff';c.lineWidth=2;c.stroke();
    }else{c.fillStyle=l.id==='keeper'?'#ffe0a0':'#91fcda';c.fillRect(x(l.x)-2,z(l.z)-2,5,5);}
  }
  for(const e of expedition.enemies){if(!e.hp)continue;c.fillStyle='#f79484';c.fillRect(x(e.x)-1,z(e.z)-1,3,3);}
  if(wide){c.fillStyle='#cea571';c.fillRect(x(town.target.x)-2,z(town.target.z)-2,4,4);}
  c.save();c.translate(x(town.player.x),z(town.player.z));c.rotate(town.heading);c.strokeStyle='#173745';c.lineWidth=1.5;c.beginPath();c.moveTo(0,-5);c.lineTo(4,4);c.lineTo(0,2);c.lineTo(-4,4);c.closePath();c.fillStyle='#b5fff5';c.fill();c.stroke();c.restore();
}
let loopStarted=false;
function loop(t){
  const dt=Math.min(.05,Math.max(0,(t-last)/1000));last=t;
  if(state==='play'&&!paused()&&!document.hidden){
    now+=dt;
    town.tick(dt,{x:stick.x+Number(keys.has('KeyD'))-Number(keys.has('KeyA')),y:stick.y+Number(keys.has('KeyS'))-Number(keys.has('KeyW'))},follow?town.onGround(follow.x,follow.y):expedition.goal);
    expedition.tick(dt);life.tick(dt);
    const nameTag=$('overheadName'),head=town.playerLabel;
    nameTag.style.left=head.x+'%';nameTag.style.top=head.y+'%';
    for(const station of practiceStations.values()){
      if(station.respawnAt&&now>=station.respawnAt){station.hp=100;station.respawnAt=0;}
    }
    const training=expedition.zone==='town';
    if(training&&queuedDummy&&practiceAction(0,queuedDummy))queuedDummy=null;
    const practice=training?(lockedDummy??stationAt(town.target)):null,enemy=expedition.lockedEnemy;
    const selected=training?(lockedDummy?.hp?lockedDummy.point:null):enemy;
    town.markTarget(selected);
    const p=training?town.project(practice.point,2.15):expedition.label(),marker=$('targetLabel');
    marker.hidden=!p?.visible||(training&&(!practice.hp||(!lockedDummy&&Math.hypot(town.player.x-practice.point.x,town.player.z-practice.point.z)>=3.25)));
    if(!marker.hidden){
      marker.classList.toggle('locked',!!selected);
      marker.firstChild.textContent=(training?'หุ่นฝึก · '+practice.hp+'/100':p.name+' · '+p.hp+'/'+p.max)+' ';
      marker.style.left=p.x+'%';marker.style.top=p.y+'%';
      marker.querySelector('i').style.width=Math.max(1,48*(training?practice.hp/100:p.ratio))+'px';
    }
    if(now>noticeUntil)$('toast').style.opacity='0';minimap();
  }requestAnimationFrame(loop);
}
init().catch(error);
