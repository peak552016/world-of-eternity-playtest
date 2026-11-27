import {readEquipment,setEquipped,inscribe,equippedBonuses} from './card-equipment.js';
import {findRoute} from './navigation.js';
import {journeyRules as rule,setting,bestiary,order,trail,readJourney,rankAt,winEncounter,claimBell,attackValue,zoneEnemies} from './journey-rules.js';
import {looks,firstLevel,statusAt} from './jobs.js';
import {bindJournal} from './journal.js';
const $=id=>document.getElementById(id);
const dist=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
const titles={town:'หอระฆัง',field:'ทุ่งหยดระฆัง',dungeon:'โพรงรากกังวาน'};
export function startJourney(town,route,data,profile,ui){
  const storageKey='row-bell-v1:'+JSON.stringify([profile.name,profile.job]);
  let stored;
  try{stored=JSON.parse(localStorage.getItem(storageKey));}catch{}
  const progress=readJourney(stored),job=data.jobs[profile.job],look=looks[profile.job];
  const catalog=route.cardCatalog;
  progress.equipment=readEquipment(stored?.equipment,profile.job,catalog,progress.armed);
  progress.armed=progress.equipment.items.weapon.equipped;
  let gear=equippedBonuses(catalog,progress.equipment),drop=null;
  let zone='town',enemies=[],selected=null,path=null,clock=0,lastPaint=0,shieldUntil=0,powerUntil=0,hiddenUntil=0;
  let busyUntil=0, aimSlot=null, clickTarget=null, auto=false, nextAuto=0;
  const ready=new Map(), point=pos=>town.player.clone().set(pos.x,0,pos.z);
  const live=()=>enemies.filter(e=>e.hp>0);
  const levels=()=>({base:rankAt(profile.baseLevel,progress.baseExp,job.baseExp,job.maxBaseLevel),
    job:rankAt(profile.jobLevel,progress.jobExp,job.jobExp,job.maxJobLevel)});
  function save(){try{localStorage.setItem(storageKey,JSON.stringify(progress));}catch{}}
  function clearPath(){path=null;town.setTrail([]);}
  function showAuto(verb=''){
    $('guide').setAttribute('aria-pressed',String(auto));
    $('guideMode').textContent=auto?'หยุด AUTO':progress.stage===6?'ดูบันทึก':'เริ่ม AUTO';
    $('guideHint').textContent=auto?verb:'';
  }
  function stop(){auto=false;clickTarget=null;clearPath();ui.clear();showAuto();}
  function toggleAuto(){
    if(auto){stop();return;}
    if(progress.stage===6){journal.open();return;}
    clearPath();ui.clear();aimSlot=clickTarget=null;auto=true;nextAuto=clock;showAuto('กำลังนำทาง');
  }
  function commitGear(equipment,cards=progress.cards){
    const previous={...progress};
    Object.assign(progress,{equipment,cards,armed:equipment.items.weapon.equipped});
    try{localStorage.setItem(storageKey,JSON.stringify(progress));}
    catch{Object.assign(progress,previous);msg('บันทึกอุปกรณ์ไม่ได้ กรุณาตรวจพื้นที่ว่างแล้วลองใหม่');return false;}
    gear=equippedBonuses(catalog,equipment);sync();return true;
  }
  const journal=bindJournal({info:()=>({route,progress,job:profile.job,zone,levels:levels()}),stop,
    guideText,guide,travel,wear:slot=>commitGear(setEquipped(progress.equipment,slot,!progress.equipment.items[slot].equipped)),socket:(slot,index,key)=>{const next=inscribe(catalog,progress.equipment,progress.cards,slot,index,key);return !!next&&commitGear(next.equipment,next.cards);}});
  function msg(s){ui.toast(s);}
  function destination(){
    const k=progress.stage;
    if(k===0||k===5||k===6)return zone==='town'?'keeper':'return';
    const desired=k<=2?'field':'dungeon';
    if(zone===desired)return order[k-1];
    if(zone==='dungeon')return 'return';
    return 'exit';
  }
  function guideText(){
    const key=destination();
    if(key==='keeper')return progress.stage===5?'ส่งลูกกระดิ่งให้ผู้ดูแล':progress.stage===6?'เติมเสบียงที่หอระฆัง':'คุยกับผู้ดูแลหอระฆัง';
    if(key==='return')return zone==='dungeon'?'กลับไปที่ทุ่ง':'กลับนครระฆังหิมะ';
    if(key==='exit')return zone==='town'?'ออกประตูเมืองไปทุ่ง':'เข้าโพรงรากกังวาน';
    return 'ตามหา '+bestiary[key]+' · Lv.'+route.monsters[key].Level;
  }
  function sync(){
    const lv=levels();
    ui.levels(lv.base.level,lv.job.level,gear);
    $('trailTitle').textContent=progress.stage===6?'ระฆังที่หายไป · สำเร็จ':progress.stage>0&&progress.stage<5?'ระฆังที่หายไป · '+progress.stage+'/4':'ระฆังที่หายไป';
    $('trailGoal').textContent=guideText();$('mapName').textContent=setting[zone].name;
    $('scrollBtn').hidden=zone==='town'||progress.stage===0;
    const charges=document.createElement('small');charges.textContent='×'+progress.scrolls;$('scrollBtn').replaceChildren(charges);$('scrollBtn').setAttribute('aria-label','คัมภีร์ Fire Ball เหลือ '+progress.scrolls+' ม้วน');$('scrollBtn').disabled=progress.scrolls<=0;
    $('scrollBtn').title='คัมภีร์ Fire Ball · กด X';$('trainingObjective').hidden=true;
  }
  let occupiedGate=null;
  const returnGate={};
  function change(next,entrance){
    clearPath();ui.clear();aimSlot=clickTarget=occupiedGate=null;zone=next;drop=null;$('cardDrop').hidden=true;town.setZone(next,entrance);
    $('doorBtn').hidden=true;
    enemies=next==='town'?[]:zoneEnemies(route,next);selected=null;busyUntil=clock;
    shieldUntil=powerUntil=hiddenUntil=0;town.setEnemies(enemies);sync();
    ui.zoneTitle(next,setting[next]);
  }
  function use(id){
    if(id==='trainer'||id==='outfitter'){ui.npc(id);return;}
    if(id==='keeper'){
      if(progress.stage===0){progress.stage=1;progress.scrolls=rule.scrollSupply;msg('รับภารกิจและคัมภีร์ Fire Ball '+rule.scrollSupply+' ม้วน');}
      else if(claimBell(progress)){stop();msg('ส่งคืนระฆัง · ได้รับเสบียงจากผู้ดูแล');}
      else{progress.scrolls=rule.scrollSupply;msg('ผู้ดูแลเติมพลัง ยา และคัมภีร์ให้แล้ว');}
      ui.rest();save();sync();return;
    }
    const gate=town.landmarks.find(l=>l.id===id&&l.to);
    if(!gate||dist(town.player,gate)>1.0)return;
    if(occupiedGate===id)return;
    occupiedGate=id;
    if(gate.to==='field'&&zone==='town'&&progress.stage===0){msg('รับภารกิจแรกจากผู้ดูแลหอระฆังก่อนออกเมือง');return;}
    if(gate.to==='dungeon'&&zone==='field'&&progress.stage<3){msg('ตามรอยหยดวารีและหนอนใบระฆังให้ครบก่อน');return;}
    if(id!=='return')returnGate[zone]=id;
    change(gate.to,id==='return'?(returnGate[gate.to]??gate.arrival):gate.arrival);
  }
  function go(pos,reach,arrive,points=findRoute(town.player,pos,reach,town.canWalk)){
    clearPath();if(!auto)ui.clear();
    if(points===null){stop();msg('หาทางไปเป้าหมายไม่ได้ ลองขยับออกจากสิ่งกีดขวาง');return;}
    if(!points.length){arrive();return;}
    path={pos,reach,arrive,points,index:0,planned:{x:pos.x,z:pos.z}};
    town.setTrail([town.player,...points]);
  }
  function walkTo(point){
    if(!town.canWalk(point.x,point.z))return false;
    const reach=.22,points=findRoute(town.player,point,reach,town.canWalk);
    if(points===null)return false;
    stop();aimSlot=null;selected=null;
    go(point,reach,()=>msg('ถึงจุดหมายแล้ว'),points);
    if(points.length)msg('กำลังเดินไปที่ '+Math.round(point.x)+' , '+Math.round(point.z));
    return true;
  }
  function walkToGate(id){
    const gate=town.landmarks.find(l=>l.id===id&&l.to);if(!gate)return false;
    const reach=.60,points=findRoute(town.player,gate,reach,town.canWalk);
    if(!points)return false;
    stop();aimSlot=null;selected=null;
    go(gate,reach,()=>use(id),points);return true;
  }
  function travel(key){
    const land=town.landmarks.find(l=>l.id===key);
    if(land)go(land,land.to ? .60 : 2.5,()=>use(key));
  }
  function closest(list){return list.reduce((a,b)=>!a||dist(town.player,b)<dist(town.player,a)?b:a,null);}
  function guide(confirmed=false){
    const key=destination();
    if(key==='keeper'&&!confirmed){journal.open();return;}
    if(!order.includes(key)){travel(key);return;}
    const e=closest(live().filter(e=>e.species===key));
    if(!e){msg('มอนสเตอร์กำลังกลับเข้าพื้นที่');return;}
    selected=e.id;go(e,2.9,()=>msg('เลือกเป้าแล้ว · กดตีหรือใช้สกิล')); 
  }
  function label(){
    const e=live().find(v=>v.id===selected)||closest(live());
    if(!e)return null;
    return {...town.project(e,town.mobLabelHeight(e.id)),name:bestiary[e.species]+(e.poisonUntil>clock?' ☠':'')+' · Lv.'+route.monsters[e.species].Level,ratio:e.hp/e.maxHp,hp:e.hp,max:e.maxHp};
  }
  function pick(px,py,attack=false){
    if(aimSlot!==null){const slot=aimSlot,ground=town.onGround(px,py);aimSlot=null;if(ground)cast(slot,ground);return true;}
    if(zone==='town'){
      const at=town.pickDummy(px,py);
      if(!at)return false;
      stop();ui.selectDummy(at,attack);return true;
    }
    const id=town.pickEnemy(px,py);
    if(id==null)return false;
    stop();selected=id;
    if(attack){clickTarget=id;driveClick();}
    return true;
  }
  function driveClick(){
    if(clickTarget===null||path||clock<busyUntil)return;
    const enemy=enemies.find(e=>e.id===clickTarget&&e.hp>0);
    if(!enemy){clickTarget=null;return;}
    cast(0,null,enemy);
  }
  function fly(text,at){
    const p=town.projectAbove(at,2.40),node=$('battleText');node.textContent=text;
    node.style.left=p.x+'%';node.style.top=p.y+'%';node.classList.remove('pop');void node.offsetWidth;node.classList.add('pop');
  }
  function landed(e,amount){
    if(e.hp<=0)return;
    e.aggro=true;e.hp=Math.max(0,e.hp-amount);
    if(e.hp)return;
    e.revive=clock+rule.respawn;e.wind=0;e.aggro=false;
    const m=route.monsters[e.species],reward=winEncounter(progress,m,Math.random(),route.dropRateScale);
    const report=['+'+m.BaseExp+' Base EXP','+'+m.JobExp+' Job EXP'];
    if(reward.advanced){
      const rank=levels().base;
      const ceiling=route.maps[zone].maxLevel;
      if(rank.level<ceiling && rank.next>rank.xp){
        const questBonus=rank.next-rank.xp;progress.baseExp+=questBonus;report.push('โบนัสเบาะแส +'+questBonus+' EXP');
      }
      report.push(progress.stage===5?'ได้ลูกกระดิ่งแล้ว':trail[progress.stage-1]);
    }
    if(reward.card){
      report.push('เก็บ '+m.card.Name+' เข้ากระเป๋า');
      drop={x:e.x,z:e.z,until:clock+2.2};
      const pic=$('cardDrop');pic.src='./art/monsters/'+e.species+'-card.webp';pic.alt=m.card.Name;
    }
    save();sync();msg(report.join(' · '));
  }
  function healAmount(){return Math.max(5,Math.round(ui.vitals().max*.23));}
  function cast(slot,ground=null,clicked=null){
    if(!clicked&&clickTarget!==null){clickTarget=null;clearPath();}
    if(zone==='town'||clock<busyUntil)return;
    const scroll=slot===6, id=scroll?route.scroll.skill:look.slots[slot-1], skill=id?data.skills[id]:null;
    if(slot&&!skill || (ready.get(id)||0)>clock)return;
    if(scroll&&progress.scrolls<=0){msg('คัมภีร์หมด · เติมที่หอระฆัง');return;}
    const cost=scroll?0:firstLevel(skill?.Requires?.SpCost,'Amount');
    if(cost>ui.vitals().mana){msg('SP ไม่พอ · ใช้คัมภีร์หรือพักที่เมือง');return;}
    const area=id&&route.areaSkills[id],self=area?.target==='Self';
    const offensive=!skill||!!area||['Attack','Ground'].includes(skill.TargetType);
    const target=clicked||live().find(e=>e.id===selected)||closest(live());
    if(offensive&&!self&&!target&&!ground&&area?.target!=='Ground'){msg('มอนสเตอร์กำลังฟื้นตัว');return;}
    const ranged=scroll||skill?.Type==='Magic'||profile.job==='Archer'&&progress.armed||id==='TF_THROWSTONE'||look.style==='spell'&&progress.armed;
    const reach=ranged?Math.max(rule.rangedReach,(route.weapons[profile.job].Range||1)*rule.cellSize):rule.meleeReach;
    if(area?.target==='Ground'&&!ground){
      if(aimSlot===slot&&target){aimSlot=null;cast(slot,point(target));return;}
      aimSlot=slot;msg('แตะพื้นเพื่อยิง Arrow Shower · กดสกิลซ้ำเพื่อยิงที่เป้า');return;
    }
    aimSlot=null;
    if(ground&&dist(town.player,ground)>reach){msg('จุดที่เลือกอยู่นอกระยะ');return;}
    if(offensive&&!self&&!ground&&dist(town.player,target)>reach){
      selected=target.id;go(target,reach-.35,()=>{if(!clicked)cast(slot);});msg('กำลังเข้าไปในระยะ');return;
    }
    const at=ground?point(ground):(self||!offensive)?town.player.clone():point(target);
    const tone=skill?.Element||area?.element||'Weapon';
    const fx=({SM_MAGNUM:'fire',MC_CARTREVOLUTION:'earth',AC_SHOWER:'arrow',MG_NAPALMBEAT:'ghost',AL_RUWACH:'holy',TF_POISON:'poison',MG_LIGHTNINGBOLT:'lightning'})[id]||
      ({Fire:'fire',Water:'ice',Holy:'holy',Wind:'lightning',Ghost:'wind'})[tone]||(look.style==='arrow'?'arrow':look.style==='spell'?'wind':'slash');
    const style=scroll||skill?.Type==='Magic'?'spell':look.style;
    const color=({fire:'#ff9253',ice:'#8ce4ff',holy:'#ffeba3',lightning:'#b9a5ff',poison:'#9cda87'})[fx]||look.color;
    const radius=area?area.area*rule.cellSize:0;
    const startZone=zone;
    const started=town.attack(at,style,color,()=>{
      if(zone!==startZone)return;
      if(!offensive){
        town.areaFX(id==='TF_HIDING'?'poison':'holy',town.player,1.7);
        if(['AL_HEAL','NV_FIRSTAID'].includes(id))ui.heal(healAmount());
        else if(['TF_HIDING','NV_TRICKDEAD','TF_BACKSLIDING'].includes(id)){hiddenUntil=clock+4;for(const e of enemies){e.aggro=false;e.wind=0;}}
        else if(['SM_ENDURE','AL_BLESSING','AL_INCAGI'].includes(id))shieldUntil=clock+5;
        else powerUntil=clock+5;
        msg(skill.Description);return;
      }
      town.areaFX(fx,at,radius||1);
      const group=radius?live().filter(e=>dist(e,at)<=radius+.28):target.hp>0?[target]:[];
      const lv=levels(),bonuses=statusAt(job,lv.base.level,lv.job.level).bonuses;
      const physical=!scroll&&skill?.Type!=='Magic';
      bonuses.Dex=(bonuses.Dex||0)+gear.Dex;
      let dealt=0;
      for(const e of group){
        const amount=attackValue(progress.armed?route.weapons[profile.job]:null,lv.base.level,bonuses,route.monsters[e.species],
          scroll?'scroll':skill?.Type==='Magic'?'magic':slot?'skill':'basic',route.ammo.Attack)+(physical?gear.baseAtk:0)+(clock<powerUntil?3:0);
        landed(e,amount);dealt+=amount;
        if(e.hp>0&&physical&&progress.armed&&gear.poisonRate>0&&!(e.poisonUntil>clock)&&Math.random()*catalog.procScale<gear.poisonRate){
          e.poisonUntil=clock+catalog.statuses.Poison.durationMs/1000;e.nextPoison=clock+3;town.areaFX('poison',e,1);
        }
      }
      if(dealt)fly(group.length>1?'−'+dealt+' · '+group.length+' เป้า':'−'+dealt,at);
      town.setEnemies(enemies);
    },id);
    if(!started)return;
    clickTarget=null;clearPath();if(target)selected=target.id;
    busyUntil=clock+.30;ui.spend(cost);
    if(scroll){progress.scrolls--;save();sync();}
    if(skill)ready.set(id,clock+firstLevel(skill.Cooldown,'Time')/1000);
  }
  function driveAuto(){
    if(!auto||path||clock<nextAuto)return;
    nextAuto=clock+.22;
    const key=destination();
    if(!order.includes(key)){
      showAuto(key==='keeper'?'คุยกับผู้ดูแล':'เดินไปประตู');
      travel(key);return;
    }
    const e=closest(live().filter(m=>m.species===key));
    if(!e){showAuto('รอเป้าหมาย');return;}
    selected=e.id;
    const vitals=ui.vitals();
    if(vitals.hp<vitals.max*.48 && vitals.potions>0)ui.potion();
    const reach=(look.style==='arrow'||look.style==='spell')&&progress.armed?8.8:3.35;
    if(dist(town.player,e)>reach){
      showAuto('เดินไปหาเป้าหมาย');go(e,reach,()=>{nextAuto=clock;});return;
    }
    showAuto('ต่อสู้กับ'+bestiary[key]);cast(0);
  }
  function tick(dt){
    clock+=dt;
    const inside=town.landmarks.find(l=>l.to&&Math.abs(town.player.x-l.x)<.85&&Math.abs(town.player.z-l.z)<.49);
    if(inside){const before=zone;use(inside.id);if(before!==zone)return;}
    else if(occupiedGate&&!town.landmarks.some(l=>l.id===occupiedGate&&dist(town.player,l)<1.12))occupiedGate=null;
    if(drop){
      const p=town.project(drop,.45+(2.2-drop.until+clock)*.30),pic=$('cardDrop');
      pic.hidden=!p.visible||drop.until<=clock;pic.style.left=p.x+'%';pic.style.top=p.y+'%';if(drop.until<=clock)drop=null;
    }
    if(clickTarget!==null&&!enemies.some(e=>e.id===clickTarget&&e.hp>0)){clickTarget=null;clearPath();}
    if(path){
      if(dist(town.player,path.pos)<=path.reach){
        const arrive=path.arrive;clearPath();arrive();
      }else if(dist(path.pos,path.planned)>1.1 || (dist(town.player,path.points[path.index])<.24 && path.index===path.points.length-1)){
        go(path.pos,path.reach,path.arrive);
      }else if(dist(town.player,path.points[path.index])<.24){
        path.index++;town.setTrail([town.player,...path.points.slice(path.index)]);
      }
    }
    driveClick();driveAuto();
    let changed=false;
    for(const e of enemies){
      const m=route.monsters[e.species];
      if(!e.hp){
        if(clock>=e.revive){Object.assign(e,{hp:e.maxHp,x:e.homeX,z:e.homeZ,cool:1.6,wind:0,aggro:false,poisonUntil:0,nextPoison:0});changed=true;}
        continue;
      }
      if(e.poisonUntil>=clock&&e.nextPoison<=clock){
        e.nextPoison+=3;const damage=Math.max(1,Math.round(e.maxHp*.015));landed(e,damage);changed=true;fly('พิษ −'+damage,e);if(!e.hp)continue;
      }
      const distance=dist(e,town.player);
      if(e.wind>0){
        e.wind-=dt;
        if(e.wind<=0){
          e.wind=0;e.cool=m.AttackDelay/1000;
          if(dist(town.player,{x:e.aimX,z:e.aimZ})<=rule.telegraphRadius && hiddenUntil<=clock){
            if(gear.perfectDodge&&Math.random()*100<gear.perfectDodge){fly('หลบได้',town.player);continue;}
            const dmg=Math.max(1,Math.ceil((m.Attack+m.Level*rule.retaliationLevel+rule.retaliationBase)*(clock<shieldUntil ? .55 : 1)-gear.defense*.12-gear.Vit*.12));
            if(ui.hurt(dmg)){stop();change('town');ui.rest();msg('ผู้ดูแลพากลับเมือง · ความคืบหน้าเควสต์ยังอยู่');return;}
            fly('−'+dmg,town.player);
          }
        }
        continue;
      }
      // These starter encounters retaliate once struck. Splash hits can wake a whole group.
      if(hiddenUntil>clock||distance>rule.leash||Math.hypot(e.x-e.homeX,e.z-e.homeZ)>rule.leash)e.aggro=false;
      e.cool=Math.max(0,e.cool-dt);
      if(e.aggro && distance<=Math.max(1.85,m.AttackRange*rule.cellSize)){
        if(e.cool===0){
          e.wind=Math.max(.42,m.AttackMotion/1000);e.aimX=town.player.x;e.aimZ=town.player.z;
          town.areaFX('warning',{x:e.aimX,z:e.aimZ},rule.telegraphRadius,e.wind);
        }
      }else{
        const dest=e.aggro?town.player:{x:e.homeX,z:e.homeZ};
        const gap=dist(e,dest);if(gap<.12)continue;
        const step=Math.min(gap,dt*Math.min(3.4,750/m.WalkSpeed)),x=e.x+(dest.x-e.x)*step/gap,z=e.z+(dest.z-e.z)*step/gap;
        if(town.canWalk(x,z)){e.x=x;e.z=z;changed=true;}
      }
    }
    if(changed)town.setEnemies(enemies);
    if(clock-lastPaint>.15){
      lastPaint=clock;
      const near=closest(town.landmarks.filter(l=>dist(town.player,l)<=2.5));
      const door=$('doorBtn');door.hidden=!near;
      if(near){door.dataset.id=near.id;door.textContent=near.id==='trainer'?'คุยกับครูฝึก · F':near.id==='outfitter'?'คุยกับช่างอุปกรณ์ · F':near.id==='keeper'?(progress.stage>0&&progress.stage!==5?'เติมเสบียง · F':'คุยกับผู้ดูแล · F'):near.to?'วาร์ปไป'+setting[near.to].name+' · F':'โต้ตอบ · F';}
    }
  }
  function interact(){const d=$('doorBtn');if(d.hidden)return;stop();
    if(d.dataset.id==='keeper' && (progress.stage===0||progress.stage===5))journal.open();else travel(d.dataset.id);}
  $('guide').onclick=toggleAuto;$('doorBtn').onclick=interact;$('scrollBtn').onclick=()=>cast(6);
  change('town');showAuto();
  return {cast,tick,pick,label,interact,levels,walkTo,walkToGate,
    approachDummy(at,reach,arrive){if(zone==='town'){stop();go(at,reach,arrive);}},
    get lockedEnemy(){return selected==null?null:enemies.find(e=>e.id===selected&&e.hp>0);},
    get gear(){return gear;},get cardCount(){return Object.values(progress.cards).reduce((n,i)=>n+i,0);},
    get zone(){return zone;}, get goal(){return path?.points[path.index];},get routePoints(){return path?path.points.slice(path.index):[];},get auto(){return auto;},toggleAuto,get enemies(){return enemies;},
    cancel(){if(auto||path||clickTarget!==null)stop();},travel,toDummy(){stop();ui.selectDummy(town.target.clone(),false);go(town.target,2.35,()=>msg('กดตีหรือใช้สกิลที่หุ่นฝึก'));},openBook(pane){journal.open(pane);},recall(){stop();change('town');},
    close(){if($('journal').open)journal.close();stop();}
  };
}
