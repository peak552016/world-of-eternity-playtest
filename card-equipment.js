// One owned starter item in each wear location. Its instance ID persists across equip toggles.
const slots=['weapon','armor'];
const emptyBonuses=()=>({Str:0,Agi:0,Vit:0,Int:0,Dex:0,Luk:0,maxHp:0,baseAtk:0,perfectDodge:0,defense:0,poisonRate:0});

function own(obj,key){return typeof key==='string'&&obj!=null&&Object.hasOwn(obj,key);}
function accepts(definition,card){
  if(!definition||!card)return false;
  if(definition.Type==='Weapon'){
    return card.Locations.Right_Hand===true &&
      (definition.Locations.Right_Hand===true||definition.Locations.Both_Hand===true);
  }
  return definition.Type==='Armor' && definition.Locations.Armor===true && card.Locations.Armor===true;
}

export function readEquipment(raw,job,data,legacyArmed=true){
  if(!own(data.starterWeapon,job))throw new Error('Unknown starter job '+job);
  const items={};
  for(const slot of slots){
    const item=slot==='weapon'?data.starterWeapon[job]:data.starterArmor;
    const def=data.equipment[item],id='starter:'+job+':'+def.Id;
    const previous=raw?.version===1?raw.items?.[slot]:null;
    const valid=previous?.id===id && previous.item===item;
    const sockets=Array.from({length:def.Slots},(_,index)=>{
      const key=valid&&Array.isArray(previous.sockets)?previous.sockets[index]:null;
      return own(data.cards,key)&&accepts(def,data.cards[key])?key:null;
    });
    const initial=slot==='armor'||legacyArmed!==false;
    const equipped=valid&&typeof previous.equipped==='boolean'?previous.equipped:initial;
    items[slot]={id,item,equipped,sockets};
  }
  return {version:1,items};
}

export function setEquipped(state,slot,equipped){
  if(!slots.includes(slot)||typeof equipped!=='boolean'||state?.version!==1)return state;
  const entry=state.items[slot];
  if(!entry || entry.equipped===equipped)return state;
  return {...state,items:{...state.items,[slot]:{...entry,equipped}}};
}

export function canInscribe(data,state,counts,slot,index,species){
  if(!slots.includes(slot)||!Number.isInteger(index)||index<0||!own(data.cards,species)||
      !own(counts,species)||!Number.isSafeInteger(counts[species])||counts[species]<1)return false;
  const entry=state?.items?.[slot];
  if(!entry||state.version!==1||!own(data.equipment,entry.item))return false;
  const def=data.equipment[entry.item];
  if(!Array.isArray(entry.sockets)||entry.sockets.length!==def.Slots||index>=def.Slots||entry.sockets[index]!==null)return false;
  return accepts(def,data.cards[species]);
}

// Validate and commit the socket and inventory debit together. An occupied socket can never be overwritten.
export function inscribe(data,state,counts,slot,index,species){
  if(!canInscribe(data,state,counts,slot,index,species))return null;
  const entry=state.items[slot],sockets=entry.sockets.slice();
  sockets[index]=species;
  return {
    equipment:{...state,items:{...state.items,[slot]:{...entry,sockets}}},
    cards:{...counts,[species]:counts[species]-1}
  };
}

// Base weapon ATK/MATK remain in route-data. Only the active armor's defense and active cards are added here.
export function equippedBonuses(data,state){
  const total=emptyBonuses();
  for(const slot of slots){
    const entry=state?.items?.[slot];
    if(!entry?.equipped||!own(data.equipment,entry.item))continue;
    const def=data.equipment[entry.item];
    total.defense+=def.Defense;
    for(const key of entry.sockets.slice(0,def.Slots)){
      if(!own(data.cards,key))continue;
      const card=data.cards[key];
      if(!accepts(def,card))continue;
      for(const [stat,value] of Object.entries(card.bonuses))total[stat]+=value;
      for(const proc of card.procs){
        if(proc.trigger==='weaponHit'&&proc.status==='Poison')total.poisonRate+=proc.rate;
      }
    }
  }
  total.poisonRate=Math.min(data.procScale,total.poisonRate);
  return total;
}

