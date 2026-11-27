const $=id=>document.getElementById(id);
const steps=['พบครูฝึกที่ลานประลอง','โจมตีหุ่นฝึก','หลบแผ่นดินไหว','รับตราจากครูฝึก','ผ่านการฝึกแล้ว'];
const price=5;
export function createTownLife(profile,route,ui){
  const key='eternity-town-v1:'+JSON.stringify([profile.name,profile.job]);
  let raw={};try{raw=JSON.parse(localStorage.getItem(key))||{};}catch{}
  const count=(v,fallback,max)=>Number.isInteger(v)&&v>=0&&v<=max?v:fallback;
  const s={stage:count(raw.stage,0,4),hits:count(raw.hits,0,3),money:count(raw.money,15,999999),reserves:count(raw.reserves,0,99999)};
  const modal=$('townWindow'),body=$('townWindowBody');
  let warning=null;
  const save=()=>{try{localStorage.setItem(key,JSON.stringify(s));}catch{}};
  function node(tag,text){const n=document.createElement(tag);n.textContent=text;return n;}
  function button(text,fn){const b=node('button',text);b.className='secondary';b.type='button';b.onclick=fn;body.append(b);return b;}
  function begin(title){ui.stop();$('townWindowTitle').textContent=title;body.replaceChildren();if(!modal.open)modal.showModal();}
  function text(t){body.append(node('p',t));}
  function stats(label,value){const row=node('div','');row.className='item-row';row.append(node('span',label),node('strong',value));body.append(row);}
  function prompt(){
    const b=$('trialLink');b.hidden=ui.zone()!=='town'||s.stage===4;
    b.textContent=s.stage===1?'หุ่นฝึก · '+s.hits+'/3':s.stage===2&&warning?'วิ่งออกจากรอยแยก':steps[s.stage];
  }
  function demo(){
    if(modal.open)modal.close();
    const p=ui.player();warning={x:p.x,z:p.z,time:2.4};
    ui.quake('quake-warning',warning,2.1,warning.time);ui.toast('แผ่นดินกำลังสั่น · วิ่งออกจากวงเตือน');
  }
  function aimDummy(){ui.target().set(s.stage===1?-7.51:2,0,s.stage===1?7.13:-.8);}
  aimDummy();
  function trainer(){
    begin('ลานฝึก • ครูฝึกอรัญ');
    text(['“ก่อนออกทุ่ง ขอดูจังหวะเท้าของเจ้าหน่อย ตีหุ่นไม้สามครั้ง แล้วลองหลบเวทของข้า”','“เข้าระยะหุ่นไม้แล้วกดตี เก็บแรงไว้ก้าวหลบด้วย”','“มองพื้นให้ดี พอรอยแยกปรากฏให้เดินออกจากวงก่อนพื้นแตก”','“ก้าวสุดท้ายมั่นคงดี รับตรานี้ไว้ เอาเหรียญไปซื้อเสบียงที่ตลาดได้เลย”','“กลับมาฝึกอ่านจังหวะพื้นได้ทุกเมื่อ”'][s.stage]);
    stats('การทดสอบ',steps[s.stage]+(s.stage===1?' '+s.hits+'/3':''));
    if(s.stage===0)button('รับการทดสอบ',()=>{s.stage=1;aimDummy();save();modal.close();ui.toast('เข้าหาหุ่นไม้ แล้วโจมตี 3 ครั้ง');prompt();});
    if(s.stage===1)button('ไปหาหุ่นฝึก',()=>{modal.close();ui.toDummy();});
    if(s.stage===2||s.stage===4)button('เริ่มทดสอบ Earthquake',demo);
    if(s.stage===3)button('รับตราผู้เดินทาง และ 15 เหรียญ',()=>{s.stage=4;s.money+=15;save();modal.close();prompt();ui.toast('ได้รับตราผู้เดินทางและ 15 เหรียญ');});
  }
  function market(){
    begin('ตลาดนัดระฆัง');stats('เหรียญในถุง',s.money);stats('ยาสำรองที่พกอยู่',s.reserves);
    text('ช่างเสบียงมีนาจัดยาฟื้นพลังไว้สำหรับนักเดินทาง ใช้ได้จากช่องยาระหว่างต่อสู้');
    const b=button('ซื้อยาฟื้นพลัง • 5 เหรียญ',()=>{if(s.money<price)return;s.money-=price;s.reserves++;save();ui.refresh();market();});b.disabled=s.money<price;
  }
  function bag(){
    begin('กระเป๋าเดินทาง');stats('อาวุธประจำอาชีพ',route.weapons[profile.job].Name);stats('ยาฝึก / ยาสำรอง',ui.supplies()+' / '+s.reserves);stats('เหรียญ',s.money);
    if(s.stage===4)stats('ของที่ระลึก','ตราผู้เดินทาง');
    stats('การ์ดในกระเป๋า',ui.cardCount()+' ใบ');button('จัดการอุปกรณ์',()=>{modal.close();ui.book('gear');});button('การ์ดและการฝัง',()=>{modal.close();ui.book('cards');});
  }
  $('townWindowClose').onclick=()=>modal.close();$('bag').onclick=bag;$('market').onclick=market;
  $('quickSkills').onclick=()=>$('inspect').click();
  $('trialLink').onclick=()=>{if(s.stage===1){ui.stop();ui.toDummy();return;}ui.travel('trainer');};
  return {reserves:()=>s.reserves,consume(){if(s.reserves>0){s.reserves--;save();}},meet(id){if(id==='trainer')trainer();else market();},
    hit(){if(s.stage!==1)return;s.hits++;if(s.hits>=3){s.stage=2;aimDummy();}save();prompt();},
    tick(dt){if(ui.zone()!=='town')warning=null;
      if(warning && (warning.time-=dt)<=0){
        const at=warning;warning=null;ui.quake('NPC_EARTHQUAKE',at,2.1,.91);
        const escaped=Math.hypot(ui.player().x-at.x,ui.player().z-at.z)>2.1;
        if(escaped&&s.stage===2){s.stage=3;save();}
        ui.toast(escaped?'หลบสำเร็จ · กลับไปคุยกับครูฝึก':'ยังอยู่ในวงเตือน · คุยกับครูฝึกเพื่อลองใหม่');
      }
      if($('trialLink').hidden!==(ui.zone()!=='town'||s.stage===4)||$('trialLink').dataset.state!==[s.stage,s.hits,!!warning].join()){
        $('trialLink').dataset.state=[s.stage,s.hits,!!warning].join();prompt();
      }
    }
  };
}
