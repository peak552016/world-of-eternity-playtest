import {canInscribe} from './card-equipment.js';
import {bestiary} from './journey-rules.js';

const labels={Luk:'LUK',Dex:'DEX',Vit:'VIT',baseAtk:'ATK',maxHp:'HP สูงสุด',perfectDodge:'หลบสมบูรณ์'};
const kind=card=>card.Locations.Armor?'เสื้อเกราะ':'อาวุธ';
function bonuses(card,scale){
  const notes=Object.entries(card.bonuses).map(([key,n])=>(labels[key]||key)+' +'+n);
  for(const trigger of card.procs)notes.push('โจมตีด้วยอาวุธมีโอกาส '+(100*trigger.rate/scale)+'% ทำให้ติดพิษ');
  return notes.join(' · ');
}
function el(tag,text,cls){
  const n=document.createElement(tag);if(text!==undefined)n.textContent=text;if(cls)n.className=cls;return n;
}
function button(label,action){
  const b=el('button',label,'secondary');b.type='button';b.onclick=action;return b;
}
function thumbnail(key,name){
  const image=el('img');image.src='./art/monsters/'+key+'-card.webp';image.alt=name;return image;
}
export function cardInventory(body,api){
  const {progress,route}=api.info(),db=route.cardCatalog,eq=progress.equipment;
  const redraw=()=>{body.replaceChildren();cardInventory(body,api);};
  function choose(key){
    const card=db.cards[key];body.replaceChildren();body.append(button('‹ กลับไปที่การ์ด',redraw));
    const row=el('section',undefined,'socket-card');row.append(thumbnail(key,card.Name));
    const summary=el('div');summary.append(el('small',kind(card)),el('h3',card.Name),el('p',bonuses(card,db.procScale)));row.append(summary);body.append(row);
    let available=false;
    for(const [slot,item] of Object.entries(eq.items)){
      const def=db.equipment[item.item];
      if(!item.sockets.some((_,i)=>canInscribe(db,eq,progress.cards,slot,i,key)))continue;
      available=true;body.append(el('h4',def.Name+' ['+def.Slots+']'));
      item.sockets.forEach((v,i)=>{
        if(!canInscribe(db,eq,progress.cards,slot,i,key))return;
        const b=button('เลือกช่อง '+(i+1),()=>{
          body.replaceChildren();body.append(el('h3','ยืนยันการฝังการ์ด'),el('p',card.Name+' → '+def.Name+' · ช่อง '+(i+1)),
            el('p','ใช้การ์ด 1 ใบ การ์ดจะติดกับอุปกรณ์ชิ้นนี้ถาวร และให้ผลเมื่อสวมใส่'),
            button('ยืนยันฝังการ์ด',()=>{const ok=api.socket(slot,i,key);redraw();body.prepend(el('p',ok?'ฝัง '+card.Name+' ลงใน '+def.Name+' แล้ว':'ฝังไม่สำเร็จ กรุณาตรวจจำนวนการ์ดและช่องว่าง'));}),
            button('ย้อนกลับ',()=>choose(key)));
        });body.append(b);
      });
    }
    if(!available)body.append(el('p','อุปกรณ์ประเภทนี้ไม่มีช่องว่าง การ์ดยังอยู่ในกระเป๋า'));
  }
  const owned=Object.keys(db.cards).filter(key=>progress.cards[key]>0);
  if(!owned.length)body.append(el('h3','กระเป๋าการ์ดยังว่าง'),el('p','มอนสเตอร์มีโอกาสดรอปการ์ด เมื่อเก็บได้แล้วเลือกการ์ดที่นี่เพื่อฝังลงในอุปกรณ์'));
  for(const key of owned){
    const card=db.cards[key],row=el('article',undefined,'socket-card');row.append(thumbnail(key,card.Name));
    const info=el('div');info.append(el('small',kind(card)+' · มี '+progress.cards[key]+' ใบ'),el('h3',card.Name),el('p',bonuses(card,db.procScale)),button('ฝัง '+card.Name,()=>choose(key)));
    row.append(info);body.append(row);
  }
  const list=el('details',undefined,'drop-list');list.append(el('summary','แหล่งดรอปการ์ด'));
  for(const key of Object.keys(db.cards)){
    const m=route.monsters[key],card=db.cards[key],row=el('div',undefined,'socket-card');row.append(thumbnail(key,card.Name));const info=el('div');
    info.append(el('b',card.Name),el('p',bestiary[key]+' · '+kind(card)+' · '+(100*m.card.Rate/route.dropRateScale)+'%'),el('small',bonuses(card,db.procScale)));row.append(info);list.append(row);
  }
  body.append(list);
}
export function equipmentSlots(body,api,redraw){
  const {route,progress}=api.info(),db=route.cardCatalog;
  for(const [key,item] of Object.entries(progress.equipment.items)){
    const def=db.equipment[item.item],block=el('section',undefined,'socket-item');
    block.append(el('small',(key==='weapon'?'อาวุธ':'เสื้อเกราะ')+' · '+(item.equipped?'สวมใส่อยู่':'ในกระเป๋า')),
      el('h3',def.Name+' ['+def.Slots+']'),el('p',key==='weapon'?'ATK '+def.Attack+' · MATK '+def.MagicAttack:'DEF '+def.Defense));
    item.sockets.forEach((card,i)=>block.append(el('div',(i+1)+'　'+(card?db.cards[card].Name+' · '+bonuses(db.cards[card],db.procScale):'ช่องว่าง'),'socket-line')));
    const type=key==='weapon'?'อาวุธ':'เสื้อเกราะ';block.append(button((item.equipped?'ถอด':'สวม')+type,()=>{api.wear(key);redraw();}));body.append(block);
  }
}
