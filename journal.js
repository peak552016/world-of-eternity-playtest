import {cardInventory,equipmentSlots} from './card-ui.js';
import {order,setting,bestiary,trail,journeyRules} from './journey-rules.js';
import {maps} from './map-scale.js';
const $=id=>document.getElementById(id);
function el(tag,text,cls){
  const node=document.createElement(tag);
  if(text!=null)node.textContent=text;
  if(cls)node.className=cls;
  return node;
}
function button(text,fn,cls='gold'){
  const node=el('button',text,cls);node.type='button';node.onclick=fn;return node;
}
export function bindJournal(api){
  const dialog=$('journal'),body=$('journalBody');
  let pane='quest';
  function open(tab='quest'){
    pane=tab;api.stop();draw();
    if(!dialog.open)dialog.showModal();
  }
  function close(){dialog.close();}
  function draw(){
    const {route,progress,job,zone,levels}=api.info(), stage=progress.stage;
    const species=order[stage-1],current=route.monsters[species];
    $('journalKicker').textContent=setting[zone].short;
    $('journalTitle').textContent=({quest:'ระฆังที่หายไป',atlas:'เส้นทางเสียงระฆัง',cards:'การ์ดในกระเป๋า',gear:'อุปกรณ์ของตัวละคร'})[pane];
    for(const b of dialog.querySelectorAll('nav button'))b.setAttribute('aria-selected',b.dataset.pane===pane);
    body.replaceChildren();
    if(pane==='quest'){
      const message=[
        '“สายระฆังขาดตรงทุ่ง แล้วมีเสียงกระดิ่งดังจากใต้รากไม้ ช่วยตามเสียงกลับมาที” — ผู้ดูแลหอระฆัง',
        'หยดวารีคาบเศษสายระฆังไว้ ลองแตะเลือกตัวที่อยู่ใกล้ทางเข้าแล้วโจมตี',
        'ตามรอยสายที่ขาดไปหาหนอนใบระฆังบริเวณปลายทุ่ง',
        'ประตูใต้รากไม้เปิดแล้ว ตามหาจิ้งหรีดสายพิณที่ส่งเสียงตอบระฆัง',
        'เสียงสุดท้ายมาจากงูรากไม้ในส่วนลึก นำลูกกระดิ่งกลับมา',
        'ได้ลูกกระดิ่งแล้ว กลับไปส่งให้ผู้ดูแลหอระฆังเพื่อรับการ์ดที่ระลึก',
        'เสียงระฆังกลับมาดังทั่วเมืองแล้ว คุณกลับไปล่าการ์ดจากทั้งสองแผนที่ได้'
      ][stage];
      body.append(el('h3',stage===0?'คำขอจากหอระฆัง':stage===5?'นำกระดิ่งกลับเมือง':stage===6?'ส่งคืนระฆังแล้ว':trail[stage-1]),el('p',message));
      for(const [i,id] of order.entries()){
        const m=route.monsters[id],line=el('div',null,'entry '+(stage>i+1?'done':stage===i+1?'current':''));
        line.append(el('b',stage>i+1?'✓':String(i+1)),el('div',bestiary[id]+' · '+m.Name),el('small','Lv.'+m.Level+' · HP '+m.Hp));body.append(line);
      }
      if(stage>0&&stage<5)body.append(el('small','โบนัสเบาะแสครั้งแรกให้ EXP ถึง Base Lv. ถัดไป ภายในช่วงเลเวลมอนสเตอร์ของแผนที่','gearSub'));
      if(current)body.append(el('p','พลังของเป้าหมาย · ATK '+current.Attack+' · DEF '+current.Defense+' · Base EXP '+current.BaseExp));
      body.append(button(api.guideText(),()=>{close();api.guide(true);}));
      if(stage<6)body.append(el('small','แตะ เริ่ม AUTO บนหน้าจอเกมเพื่อเดินตามเควสต์ ต่อสู้ และใช้ยาเมื่อ HP ต่ำกว่า 48% · แตะซ้ำหรือขยับจอยเพื่อหยุด','gearSub'));
      if(stage===0)body.append(el('small','รับคัมภีร์ Fire Ball '+journeyRules.scrollSupply+' ม้วนจากผู้ดูแล','gearSub'));
    }
    if(pane==='atlas'){
      for(const [id,location] of Object.entries(setting)){
        const map=route.maps[id],node=el('section',null,'routeStop');
        node.append(el('h3',location.name+(id===zone?' · อยู่ที่นี่':'')));
        const pop=map.monsters.map(k=>route.monsters[k].Name+' Lv.'+route.monsters[k].Level);
        node.append(el('p',id==='town'?'หอระฆัง · รับภารกิจและเติมคัมภีร์':pop.join(' / ')));
        if(map.sourceMap)node.append(el('small',map.sourceMap+' · '+maps[id].columns+' × '+maps[id].rows+' ช่อง','gearSub'));
        if(id===zone)node.append(button('เปิดแผนที่เพื่อเลือกจุดหมาย',()=>{close();$('openZoneMap').click();}));
        body.append(node);
      }
      if(zone!=='town')body.append(button('กลับแผนที่ก่อนหน้า',()=>{close();api.travel('return');},'secondary'));
    }
    if(pane==='cards')cardInventory(body,api);
    if(pane==='gear'){
      const item=route.weapons[job];equipmentSlots(body,api,draw);
      body.append(el('p','Base Lv.'+levels.base.level+' · EXP '+levels.base.xp+' / '+levels.base.next+'   |   Job Lv.'+levels.job.level+' · EXP '+levels.job.xp+' / '+levels.job.next));
      if(item.SubType==='Bow')body.append(el('p',route.ammo.Name+' · ATK '+route.ammo.Attack+'   |   โบนัส MATK เมื่อสวม +'+(item.equipMagicAttackBonus||0)));
      if(stage>0)body.append(el('p',route.scroll.Name+' · '+progress.scrolls+' ม้วน · เติมได้ที่ผู้ดูแลในเมือง'));
      body.append(el('small','ค่าพลังอาวุธและมอนสเตอร์อ้างอิงจากข้อมูลเกม สูตรความเสียหายเป็นบาลานซ์ของ ROW เวอร์ชันทดสอบ','gearSub'));
    }
  }
  $('folioBtn').onclick=()=>open('quest');$('journalClose').onclick=close;
  for(const b of dialog.querySelectorAll('nav button'))b.onclick=()=>{pane=b.dataset.pane;draw();};
  return {open,close};
}
