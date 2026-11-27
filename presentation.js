const $=id=>document.getElementById(id);
const paths={
 bag:'M5 9h14l2 12H3L5 9Zm3 0V7a4 4 0 0 1 8 0v2M8 13h8',
 market:'M3 10l2-6h14l2 6M3 10q2 5 5 0 3 5 5 0 3 5 5 0 2 4 3 0M5 13v7h14v-7M9 20v-5h5v5',
 quickSkills:'m13 3 6 1-2 6L7 20l-3-3L13 3Zm-9 9 8 8M4 20l-1 1',
 folioBtn:'M4 5q4-2 8 1 4-3 8-1v14q-4-2-8 1-4-3-8-1V5Zm8 1v14',
 menu:'M4 6h16M4 12h16M4 18h16M8 4v4m8 2v4m-6 2v4'
};
for(const [id,d] of Object.entries(paths)){
 const n=$(id),svg=document.createElementNS('http://www.w3.org/2000/svg','svg');
 svg.setAttribute('viewBox','0 0 24 24');svg.setAttribute('aria-hidden','true');
 const line=document.createElementNS(svg.namespaceURI,'path');line.setAttribute('d',d);svg.append(line);n.prepend(svg);
}
export function preferences(job,skills,afterChange){
 let prefs={};try{prefs=JSON.parse(localStorage.getItem('eternity-controls'))||{};}catch{}
 const fonts=[['2','อนุพันธ์ · Anuphan'],['3','ไมตรี · Maitree'],['0','สารบรรณ · Sarabun'],['1','ใบจามจุรี · Bai Jamjuree']];
 if(prefs.fontVersion!==2||!fonts.some(([v])=>Number(v)===prefs.font)){prefs.font=2;prefs.fontVersion=2;}
 const picker=$('creatorFont');for(const [v,name] of fonts)picker.add(new Option(name,v));
 picker.onchange=()=>{prefs.font=Number(picker.value);save();};
 if(!['wide','arc'].includes(prefs.layout))prefs.layout='arc';
 if(!prefs.slots||typeof prefs.slots!=='object')prefs.slots={};
 const getOrder=()=>{const v=prefs.slots[job()];return Array.isArray(v)&&v.length===4&&new Set(v).size===4&&v.every(n=>[1,2,3,4].includes(n))?[...v]:[1,2,3,4];};
 function apply(){picker.value=String(prefs.font);document.documentElement.dataset.font=prefs.font;document.documentElement.dataset.layout=prefs.layout;}
 function save(){apply();try{localStorage.setItem('eternity-controls',JSON.stringify(prefs));}catch{}afterChange();}
 function select(parent,label,values,selected,onChange){
    const row=document.createElement('label'),text=document.createElement('span'),s=document.createElement('select');text.textContent=label;
    for(const [v,t] of values)s.add(new Option(t,v));s.setAttribute('aria-label',label);s.value=String(selected);s.onchange=()=>onChange(s.value);row.append(text,s);parent.append(row);
 }
 function settings(){
   const root=$('preferences');root.replaceChildren();
   select(root,'ตัวอักษร',fonts,prefs.font,v=>{prefs.font=Number(v);save();});
   select(root,'ตำแหน่งปุ่มสกิล',[['arc','โค้งรอบปุ่มตี'],['wide','สองแถว']],prefs.layout,v=>{prefs.layout=v;save();});
   const order=getOrder(),pool=skills();
   for(let i=0;i<4;i++)select(root,'ช่อง '+(i+1),[1,2,3,4].map((n)=>[n,pool[n-1]||'ช่องว่าง '+n]),order[i],v=>{
     const next=getOrder(),j=next.indexOf(Number(v));[next[i],next[j]]=[next[j],next[i]];prefs.slots[job()]=next;save();settings();
   });
 }
 apply();return {settings,slot:i=>i>0&&i<5?getOrder()[i-1]:i};
}
export function resourceMeter(total){
 let complete=0;
 function update(){
   const percent=Math.round(100*complete/total);
   $('resource').value=percent;$('loadPercent').value=percent+'%';
   $('load').textContent=percent===100?'พร้อมออกเดินทาง':'กำลังโหลดทรัพยากร';
 }
 update();return ()=>{complete++;update();};
}
