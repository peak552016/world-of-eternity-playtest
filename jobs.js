// The look and training loadout are ROW designs. Numerical tables come from the archive.
export const looks = {
  Novice:   {name:'นักผจญภัย', weapon:'Dagger', attack:'แทงมีดฝึก', style:'thrust', color:'#8ee8db', slots:['NV_FIRSTAID','NV_TRICKDEAD']},
  Swordman: {name:'นักดาบ', weapon:'1hSword', attack:'ฟันดาบ', style:'slash', color:'#a9c9ff', slots:['SM_BASH','SM_MAGNUM','SM_PROVOKE','SM_ENDURE']},
  Mage:     {name:'นักเวท', weapon:'Staff', attack:'ปล่อยพลังจากคทา', style:'spell', color:'#c7a4ff', slots:['MG_FIREBOLT','MG_COLDBOLT','MG_LIGHTNINGBOLT','MG_NAPALMBEAT']},
  Archer:   {name:'นักธนู', weapon:'Bow', attack:'ยิงธนู', style:'arrow', color:'#c3df7c', slots:['AC_DOUBLE','AC_SHOWER','AC_CHARGEARROW','AC_CONCENTRATION']},
  Acolyte:  {name:'นักบวช', weapon:'Mace', attack:'เหวี่ยงกระบอง', style:'swing', color:'#ffdf9f', slots:['AL_HOLYLIGHT','AL_HEAL','AL_BLESSING','AL_INCAGI']},
  Merchant: {name:'พ่อค้า', weapon:'1hAxe', attack:'จามขวาน', style:'chop', color:'#ffc77b', slots:['MC_CARTREVOLUTION','MC_MAMMONITE','MC_LOUD','NV_FIRSTAID']},
  Thief:    {name:'โจร', weapon:'Dagger', attack:'ตวัดมีด', style:'slice', color:'#fa92a3', slots:['TF_POISON','TF_SPRINKLESAND','TF_THROWSTONE','TF_HIDING']}
};
export function boundedLevel(value, max) {
  return Math.min(max, Math.max(1, Math.trunc(Number(value)) || 1));
}
export function skillTree(data, id) {
  const tree = new Map();
  for (const parent of data.jobs[id].inherit) {
    for (const entry of skillTree(data,parent)) if (!entry.Exclude) tree.set(entry.Name,entry);
  }
  for (const entry of data.jobs[id].skills) tree.set(entry.Name, {...entry, origin:id});
  return [...tree.values()];
}
export function statusAt(job, baseLevel, jobLevel) {
  const bonuses = {Str:0,Agi:0,Vit:0,Int:0,Dex:0,Luk:0};
  for (const [level, grants] of Object.entries(job.bonusStats)) {
    if (+level <= jobLevel) for (const [key,amount] of Object.entries(grants)) bonuses[key] += amount;
  }
  return {hp:job.baseHp[baseLevel], sp:job.baseSp[baseLevel], bonuses};
}
export function firstLevel(field, key) {
  if (Array.isArray(field)) return field.find(row=>row.Level===1)?.[key] ?? 0;
  return field ?? 0;
}
function list(parent, pairs) {
  const dl=document.createElement('dl');
  for(const [label,value] of pairs){
    const dt=document.createElement('dt'), dd=document.createElement('dd');
    dt.textContent=label;dd.textContent=value==null?'—':Number.isFinite(value)?value.toLocaleString('th-TH'):value;
    dl.append(dt,dd);
  }
  parent.replaceChildren(dl);
}
export function showBook(data, profile, equipment=null) {
  const id=profile.job, job=data.jobs[id], look=looks[id];
  const $=key=>document.getElementById(key);
  const base=profile.baseLevel, level=profile.jobLevel, stats=statusAt(job,base,level);
  $('bookTitle').textContent=look.name+' · '+id;
  $('bookLevels').textContent='Base Lv. '+base+' / '+job.maxBaseLevel+'   ·   Job Lv. '+level+' / '+job.maxJobLevel;
  list($('coreStats'),[['HP พื้นฐาน',stats.hp],['SP พื้นฐาน',stats.sp],['Base EXP ในตาราง',job.baseExp[base]],['Job EXP ในตาราง',job.jobExp[level]],['แต้มสเตตัสสะสมในตาราง',data.statPoints[base]?.Points],['น้ำหนักพื้นฐาน (หน่วยข้อมูล)',job.growth.MaxWeight]]);
  list($('jobBonus'),Object.entries(stats.bonuses).map(([k,v])=>[k.toUpperCase(),'+'+v]));
  const line=$('equippedStats');line.hidden=!equipment;
  if(equipment)line.textContent='รวมเมื่อสวมใส่ · HP '+(stats.hp+equipment.maxHp)+' · DEF '+equipment.defense+' · ATK จากการ์ด +'+equipment.baseAtk+' · VIT +'+equipment.Vit+' · DEX +'+equipment.Dex+' · LUK +'+equipment.Luk+' · หลบสมบูรณ์ +'+equipment.perfectDodge;
  list($('coeffs'),Object.entries(job.baseAspd));
  list($('growth'),Object.entries(job.growth).filter(([key])=>key!=='MaxWeight'));
  $('gear').textContent='อาวุธลานฝึก '+look.weapon+' · ค่า ASPD พื้นฐานในตาราง '+job.baseAspd[look.weapon];
  const tree=skillTree(data,id);
  $('treeHead').textContent='สายสกิล ('+tree.length+')';
  const items=tree.map(entry=>{
    const def=data.skills[entry.Name], li=document.createElement('li'), title=document.createElement('b'), sub=document.createElement('small');
    title.textContent=def.Description+' · Lv. '+entry.MaxLevel;
    const notes=[entry.origin,def.TargetType||'Passive'];
    if(entry.Requires?.length) notes.push('ต้องมี '+entry.Requires.map(r=>(data.skills[r.Name]?.Description||r.Name)+' '+r.Level).join(', '));
    sub.textContent=notes.join(' · ');
    const details=document.createElement('details'), summary=document.createElement('summary');
    summary.append(title,sub);details.append(summary);
    details.addEventListener('toggle',()=>{
      if(!details.open || details.children.length>1) return;
      const label=document.createElement('label'), select=document.createElement('select'), values=document.createElement('div');
      label.textContent='ดูค่าที่ระดับ ';select.setAttribute('aria-label','ระดับสกิล '+def.Description);
      for(let n=1;n<=entry.MaxLevel;n++) select.add(new Option(n,n));
      const at=(field,key)=>Array.isArray(field)?field.find(r=>r.Level===+select.value)?.[key]:field;
      function update(){
        const pairs=[['SP',at(def.Requires?.SpCost,'Amount')??0]];
        for(const [label,field,key] of [['ค่าใช้จ่าย Zeny',def.Requires?.ZenyCost,'Amount'],['ระยะในตาราง',def.Range,'Size'],['ร่าย (ms)',def.CastTime,'Time'],['ร่ายคงที่ (ms)',def.FixedCastTime,'Time'],['หลังร่าย (ms)',def.AfterCastActDelay,'Time'],['คูลดาวน์ (ms)',def.Cooldown,'Time'],['ธาตุ',def.Element,'Element']]){
          const value=at(field,key);
          if(value!=null) pairs.push([label,value]);
        }
        list(values,pairs);
      }
      select.onchange=update;label.append(select);details.append(label,values);update();
    });
    li.append(details);return li;
  });
  $('treeList').replaceChildren(...items);
}
