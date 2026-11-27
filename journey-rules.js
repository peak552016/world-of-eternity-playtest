// Original ROW tuning for the offline encounter. Source numbers are read from route-data.
import {cellSize,fieldGates,dungeonGate} from './map-scale.js';
export const journeyRules = Object.freeze({
  cellSize, meleeReach:3.8, rangedReach:10, leash:9, aggro:4.2, respawn:12,
  powerBase:5, levelPower:1.6, skillPower:1.55, spellPower:2.15, defenceScale:.15,
  retaliationBase:1, retaliationLevel:.23, telegraphRadius:2, scrollSupply:5
});
export const setting={
  town:{name:'นครระฆังหิมะ',short:'FROSTBELL',theme:'#e5c693'},
  field:{name:'ทุ่งหยดระฆัง',short:'DEWBELL MEADOW',theme:'#94dbb4'},
  dungeon:{name:'โพรงรากกังวาน',short:'THE RESONANT HOLLOW',theme:'#b7a0e5'}
};
export const bestiary={
  PORING:'หยดวารี', FABRE:'หนอนใบระฆัง', ROCKER:'จิ้งหรีดสายพิณ', SNAKE:'งูรากไม้'
};
export const order=['PORING','FABRE','ROCKER','SNAKE'];
export const trail=['ตามเสียงหยดน้ำ','รอยแทะบนสายระฆัง','ตามทำนองใต้รากไม้','ชิงลูกกระดิ่งคืน'];
// Near-gate encounters teach combat; further habitats follow the trail deeper into each zone.
function habitats(zone,index){
  const gate=zone==='field'?fieldGates.south:dungeonGate;
  const x=index?6:-5;
  return [[x,gate-(index?47:14)],[x-3,gate-(index?54:21)],[x+12,gate*.58],[x-16,gate*.24],
    [x, index?-10:-3],[x+24,-gate*.42],[x-23,-gate*.72],[x,-gate+17]];
}
const uint=x=>Number.isSafeInteger(x)&&x>=0?Math.min(x,1e9):0;
export function readJourney(raw={}){
  const s=raw||{};
  return {stage:Math.min(6,uint(s.stage)),baseExp:uint(s.baseExp),jobExp:uint(s.jobExp),
    scrolls:Math.min(journeyRules.scrollSupply,uint(s.scrolls)),armed:s.armed!==false,
    found:Object.fromEntries(order.map(k=>[k,uint(s.found?.[k])])),
    cards:Object.fromEntries(order.map(k=>[k,uint(s.cards?.[k])]))};
}
export function rankAt(initial,points,curve,cap){
  let level=initial,remaining=points;
  while(level<cap && curve[level]>0 && remaining>=curve[level]){
    remaining-=curve[level];level++;
  }
  return {level,xp:remaining,next:level===cap?0:curve[level]};
}
export function winEncounter(s,m,roll,denominator){
  const id=m.AegisName;s.found[id]++;s.baseExp+=m.BaseExp;s.jobExp+=m.JobExp;
  const card=roll*denominator<m.card.Rate;
  if(card)s.cards[id]++;
  const advanced=order[s.stage-1]===id;
  if(advanced)s.stage++;
  return {card,advanced};
}
export function claimBell(s){
  if(s.stage!==5)return false;
  s.stage=6;s.scrolls=journeyRules.scrollSupply;return true;
}
export function attackValue(weapon,level,bonuses,monster,mode,ammoAttack=0){
  const magic=mode==='magic'||mode==='scroll';
  const stat=magic?bonuses.Int:weapon?.SubType==='Bow'?bonuses.Dex:bonuses.Str;
  const gear=magic?Math.max((weapon?.MagicAttack||0)+(weapon?.equipMagicAttackBonus||0),(weapon?.Attack||0)*.55):(weapon?.Attack||0)+(weapon?.SubType==='Bow'?ammoAttack:0);
  const power=journeyRules.powerBase+level*journeyRules.levelPower+gear+(stat||0);
  const guard=(magic?monster.MagicDefense:monster.Defense)||0;
  return Math.max(1,Math.round(power*(mode==='scroll'?journeyRules.spellPower:mode==='basic'?1:journeyRules.skillPower)-guard*journeyRules.defenceScale));
}
export function zoneEnemies(route,zone){
  return (route.maps[zone].monsters||[]).flatMap((species,index)=>habitats(zone,index).map(([x,z],n)=>{
    const m=route.monsters[species];
    return {id:species+'-'+n,species,x,z,homeX:x,homeZ:z,hp:m.Hp,maxHp:m.Hp,cool:1+n*.45,wind:0,revive:0,aggro:false};
  }));
}
