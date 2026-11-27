// Original synthesized cues; all sound starts from an accepted cast or an actual impact.
const cues={
  thrust:['blade',1.28,1],slice:['blade',1.54,1],slash:['blade',.9,1],swing:['blunt',1.0,1],
  chop:['blunt',.7,1],arrow:['bow',1.05,1],spell:['arcane',1.12,1],staff:['blunt',1.23,1],
  NV_FIRSTAID:['heal',1.21,2],NV_TRICKDEAD:['veil',.86,1],
  SM_BASH:['blunt',.82,2],SM_MAGNUM:['fire',.74,2],SM_PROVOKE:['call',.89,2],SM_ENDURE:['ward',.74,2],
  MG_FIREBOLT:['fire',1.18,2],MG_COLDBOLT:['ice',1.22,3],MG_LIGHTNINGBOLT:['storm',1.12,3],MG_NAPALMBEAT:['arcane',.71,2],
  AC_DOUBLE:['bow',1.20,2],AC_SHOWER:['bow',1.42,4],AC_CHARGEARROW:['bow',.71,1],AC_CONCENTRATION:['ward',1.46,2],
  AL_HOLYLIGHT:['holy',1.42,3],AL_HEAL:['heal',.97,3],AL_BLESSING:['holy',.95,3],AL_INCAGI:['ward',1.62,3],
  MC_CARTREVOLUTION:['earth',1.35,2],MC_MAMMONITE:['coin',1.13,3],MC_LOUD:['call',1.19,2],
  TF_POISON:['venom',1.15,3],TF_SPRINKLESAND:['sand',1,3],TF_THROWSTONE:['blunt',1.64,1],TF_HIDING:['veil',1.38,1],
  MG_FIREBALL:['fire',.68,3],NPC_EARTHQUAKE:['earth',.64,4],hurt:['blunt',.80,1],
};
let context,master,noiseBuffer,enabled=true;
try{enabled=localStorage.getItem('woe-combat-sound')!=='off';}catch{}
export function soundEnabled(){return enabled;}
export function setSound(on){
  enabled=Boolean(on);try{localStorage.setItem('woe-combat-sound',enabled?'on':'off');}catch{}
  if(enabled)unlockSound();
  if(master)master.gain.setTargetAtTime(enabled ? .33 : 0,context.currentTime,.02);
}
export function unlockSound(){
  if(!enabled)return;
  try{
    if(!context){
      const Audio=window.AudioContext||window.webkitAudioContext;if(!Audio)return;
      context=new Audio();master=context.createGain();master.gain.value=.33;
      const limiter=context.createDynamicsCompressor();limiter.threshold.value=-14;limiter.ratio.value=5;
      master.connect(limiter);limiter.connect(context.destination);
      noiseBuffer=context.createBuffer(1,Math.ceil(context.sampleRate*.75),context.sampleRate);
      const samples=noiseBuffer.getChannelData(0);for(let i=0;i<samples.length;i++)samples[i]=Math.random()*2-1;
    }
    if(context.state!=='running')context.resume().catch(()=>{});
  }catch{}
}
export function playCombatSound(skill,style,impact=false){
  if(!enabled||document.hidden||context?.state!=='running')return;
  const [kind,pitch,beats]=cues[skill]||cues[style]||cues.slash;
  const start=context.currentTime+.005;
  function envelope(source,t,duration,volume,effect){
    const gain=context.createGain();gain.gain.setValueAtTime(.0001,t);
    gain.gain.exponentialRampToValueAtTime(volume,t+Math.min(.016,duration*.17));
    gain.gain.exponentialRampToValueAtTime(.0001,t+duration);
    if(effect){source.connect(effect);effect.connect(gain);}else source.connect(gain);
    gain.connect(master);source.onended=()=>{source.disconnect();effect?.disconnect();gain.disconnect();};
    source.start(t);source.stop(t+duration+.012);
  }
  function tone(freq,end,delay,duration,volume,wave='sine'){
    const t=start+delay,node=context.createOscillator();node.type=wave;
    node.frequency.setValueAtTime(freq*pitch,t);
    node.frequency.exponentialRampToValueAtTime(Math.max(25,end*pitch),t+duration);
    envelope(node,t,duration,volume);
  }
  function noise(freq,end,delay,duration,volume,q=.9){
    const t=start+delay,src=context.createBufferSource(),filter=context.createBiquadFilter();
    src.buffer=noiseBuffer;src.loop=true;filter.type='bandpass';filter.Q.value=q;
    filter.frequency.setValueAtTime(freq*pitch,t);filter.frequency.exponentialRampToValueAtTime(Math.max(35,end*pitch),t+duration);
    envelope(src,t,duration,volume,filter);
  }
  if(!impact){
    if(['holy','heal','ward','ice','coin'].includes(kind)){tone(370,740,0,.18,.12);tone(555,925,.047,.15,.07);}
    else if(kind==='bow'){tone(230,110,0,.075,.15,'triangle');noise(2900,750,.02,.105,.19);}
    else if(kind==='earth'||kind==='blunt'){noise(410,190,0,.16,.21);tone(103,66,0,.13,.19,'triangle');}
    else if(kind==='blade'){noise(750,5200,0,.10,.4);tone(800,1450,.02,.07,.045,'triangle');}
    else{noise(540,2300,0,.17,.16);tone(150,450,0,.18,.095,'triangle');}
    return;
  }
  for(let i=0;i<beats;i++){
    const t=i*(kind==='bow'?.057:.083),v=1/(1+i*.27);
    switch(kind){
      case 'fire':noise(1150,150,t,.34,.55*v,.62);tone(145,45,t,.28,.33*v);break;
      case 'ice':tone(1175+i*284,990+i*257,t,.27,.14*v);tone(1740,1580,t+.013,.13,.09*v);noise(5300,2800,t,.055,.19*v);break;
      case 'storm':noise(5100,500,t,.074,.68*v,.50);tone(215,47,t+.022,.20,.27*v,'sawtooth');break;
      case 'earth':noise(290,77,t,.38,.62*v,.75);tone(95,37,t+.016,.34,.43*v);break;
      case 'bow':noise(3100,850,t,.070,.42*v);tone(260,65,t+.014,.092,.21*v,'triangle');break;
      case 'blade':noise(4000,630,t,.10,.46*v);tone(1130,895,t,.125,.14*v,'triangle');break;
      case 'blunt':tone(165,45,t,.15,.42*v);noise(640,180,t,.11,.41*v);break;
      case 'heal':case 'holy':case 'ward':case 'coin':{
        const notes=kind==='heal'?[392,494,587]:kind==='holy'?[523,659,784]:kind==='coin'?[988,1397,1175]:[330,440,660];
        const f=notes[i%3];tone(f,f*1.004,t,.30,.20*v);tone(f*2.01,f*2,t,.18,.085*v);break;
      }
      case 'venom':tone(390,116,t,.18,.18*v,'triangle');noise(1660,530,t,.16,.22*v,3);break;
      case 'sand':noise(4000,1500,t,.125,.36*v,.65);break;
      case 'veil':noise(2500,140,t,.32,.30*v);break;
      case 'call':tone(180,154,t,.22,.14*v,'sawtooth');noise(930,590,t,.2,.18*v,2.5);break;
      default:tone(480,96,t,.22,.19*v,'triangle');tone(641,240,t+.025,.21,.10*v);
    }
  }
}
