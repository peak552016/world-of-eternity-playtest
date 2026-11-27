import * as T from './vendor/three.module.min.js';

// Static tailoring and equipment share a few vertex-coloured meshes per actor.
// Coordinates follow the body rig, with the face looking toward local +Z.
const TAU=Math.PI*2;
const point=(x,y,z)=>new T.Vector3(x,y,z);
const mix=(a,b,f)=>new T.Color(a).lerp(new T.Color(b),f);

function atelier(parent){
  const layers=new Map();
  function face(vertices,color,finish='cloth'){
    if(!layers.has(finish))layers.set(finish,{positions:[],colors:[]});
    const buf=layers.get(finish),c=new T.Color(color);
    for(let i=1;i+1<vertices.length;i++){
      for(const v of [vertices[0],vertices[i],vertices[i+1]]){
        buf.positions.push(v.x,v.y,v.z);buf.colors.push(c.r,c.g,c.b);
      }
    }
  }
  // Every band [y, x radius, z radius, x center?, z center?] has a closed cross section.
  function bands(rows,color,finish='cloth',sides=24){
    const rings=rows.map(([y,rx,rz,x=0,z=0])=>Array.from({length:sides},(_,k)=>{
      const a=TAU*k/sides;return point(x+rx*Math.sin(a),y,z+rz*Math.cos(a));
    }));
    face([...rings[0]].reverse(),color,finish);
    for(let k=1;k<rings.length;k++)for(let i=0;i<sides;i++){
      const j=(i+1)%sides;
      face([rings[k-1][i],rings[k-1][j],rings[k][j],rings[k][i]],color,finish);
    }
    face(rings.at(-1),color,finish);
  }
  function sweep(path,radii,color,finish='cloth',segments=9){
    const pts=path.map(p=>point(...p));
    const axis=pts.at(-1).clone().sub(pts[0]).normalize();
    const ref=Math.abs(axis.z)<.88?point(0,0,1):point(1,0,0);
    const rings=pts.map((p,k)=>{
      const along=pts[Math.min(pts.length-1,k+1)].clone().sub(pts[Math.max(0,k-1)]).normalize();
      const a=new T.Vector3().crossVectors(along,ref).normalize(),b=new T.Vector3().crossVectors(a,along).normalize();
      const radius=Array.isArray(radii)?radii[k]:radii;
      return Array.from({length:segments},(_,j)=>{
        const t=TAU*j/segments;return p.clone().addScaledVector(a,Math.cos(t)*radius).addScaledVector(b,Math.sin(t)*radius);
      });
    });
    face([...rings[0]].reverse(),color,finish);
    for(let k=1;k<rings.length;k++)for(let i=0;i<segments;i++){
      const j=(i+1)%segments;
      face([rings[k-1][i],rings[k-1][j],rings[k][j],rings[k][i]],color,finish);
    }
    face(rings.at(-1),color,finish);
  }
  // Rows [y,left,right,outer z,center z] define a shaped bib, apron, signet or bag.
  // Leave a visible fold along its middle rather than drawing a flat front decal.
  function panel(rows,color,finish='cloth'){
    const bands=rows.map(([y,l,r,z,m])=>[point(l,y,z),point((l+r)/2,y,m),point(r,y,z)]);
    for(let i=1;i<bands.length;i++)for(let j=0;j<2;j++){
      face([bands[i-1][j],bands[i][j],bands[i][j+1],bands[i-1][j+1]],color,finish);
    }
  }
  function stud(x,y,z,size,color){
    bands([[y-size,size*.20,size*.12,x,z],[y,size,size*.52,x,z],[y+size,size*.20,size*.12,x,z]],color,'metal',8);
  }
  function ribbon(path,width,color){
    const pts=path.map(p=>point(...p));
    const cross=pts.map((p,i)=>{
      const a=pts[Math.max(0,i-1)],b=pts[Math.min(pts.length-1,i+1)];
      const across=point(b.y-a.y,a.x-b.x,0).normalize().multiplyScalar(width/2);
      return [p.clone().sub(across),p.clone().add(across)];
    });
    for(let i=1;i<cross.length;i++)face([cross[i-1][0],cross[i][0],cross[i][1],cross[i-1][1]],color);
  }
  function finish(){
    for(const [key,v] of layers){
      const geo=new T.BufferGeometry();
      geo.setAttribute('position',new T.Float32BufferAttribute(v.positions,3));geo.setAttribute('color',new T.Float32BufferAttribute(v.colors,3));
      geo.computeVertexNormals();geo.computeBoundingSphere();
      const material=new T.MeshStandardMaterial({vertexColors:true,side:T.DoubleSide,roughness:key==='metal'?.40:.88,metalness:key==='metal'?.27:.015});
      const mesh=new T.Mesh(geo,material);mesh.name=key;parent.add(mesh);
    }
  }
  return {face,bands,sweep,panel,stud,ribbon,finish};
}

// Following an ellipse keeps the back mantle shaped when viewed from any azimuth.
function mantle(a,s,{hem,length,width,depth,folds=6,split=0}){
  const count=28,rows=[];
  for(const t of [0,.14,.55,.92,1]){
    const pts=[];
    for(let i=0;i<=count;i++){
      const theta=(.50+i/count)*Math.PI,back=-Math.cos(theta);
      const k=Math.sin(t*Math.PI/2),wave=Math.cos(i/count*TAU*folds),seam=split*Math.pow(1-Math.abs(i/count*2-1),10);
      const rx=.14+(width-.14)*k,rz=.15+(depth-.15)*k+t*.013*wave;
      const end=hem-length*back+.035*wave+seam;
      pts.push(point(Math.sin(theta)*rx,1.50+(end-1.50)*t,-.036+Math.cos(theta)*rz));
    }
    rows.push(pts);
  }
  for(let j=1;j<rows.length;j++)for(let i=0;i<count;i++){
    const ink=j===rows.length-1?s.trim:i%5===0?mix(s.primary,s.secondary,.16):s.primary;
    a.face([rows[j-1][i],rows[j][i],rows[j][i+1],rows[j-1][i+1]],ink);
  }
}
function collar(a,s,high=false){
  a.bands([[1.40,.216,.179],[1.455,.227,.18],[1.485,.161,.146],[high?1.557:1.524,.135,.132]],s.secondary);
  a.bands([[1.448,.230,.184],[1.458,.232,.185]],s.trim,'metal');
}
function belt(a,s,w){
  a.bands([[.960,w-.003,.200],[1.026,w,.198],[1.044,w-.004,.194]],s.leather);
  a.bands([[.969,w+.001,.202],[.978,w+.002,.202]],mix(s.leather,s.trim,.47));
  a.panel([[1.032,-.065,.065,.194,.212],[1.022,-.075,.075,.199,.218],[.982,-.075,.075,.199,.218],[.971,-.058,.058,.196,.212]],s.trim,'metal');
  a.panel([[1.016,-.043,.043,.218,.221],[.986,-.043,.043,.218,.221]],s.leather);
  a.stud(0,1.002,.224,.012,s.metal);
}
function sash(a,s,reverse=false){
  const f=reverse?-1:1;
  for(const sign of [1,-1]){
    const path=[[.215*f,1.45,sign*.16],[.12*f,1.36,sign*.207],[-.006*f,1.26,sign*.218],[-.14*f,1.13,sign*.193],[-.236*f,1.02,sign*.132]];
    a.ribbon(path,.075,s.leather);
    a.ribbon(path.map(([x,y,z])=>[x+.020*f,y+.018,z+sign*.003]),.010,s.trim);
  }
  a.stud(.085*f,1.326,.221,.034,s.trim);
}
function pouch(a,s,x,y,z,size=.12){
  a.bands([[y-size*.70,size*.74,size*.31,x,z],[y-size*.50,size,size*.52,x,z],[y+size*.51,size,size*.55,x,z],[y+size*.68,size*.77,size*.34,x,z]],s.leather,'cloth',12);
  const sign=z<0?-1:1;
  a.panel([[y+size*.51,x-size*.84,x+size*.84,z+sign*size*.44,z+sign*size*.61],[y+size*.03,x-size*.72,x+size*.72,z+sign*size*.56,z+sign*size*.65],[y-size*.12,x-size*.18,x+size*.18,z+sign*size*.66,z+sign*size*.69]],mix(s.leather,s.trim,.27));
  a.stud(x,y+size*.02,z+sign*size*.69,size*.12,s.trim);
}
function frontCoat(a,s,w,accent,tail){
  a.bands([[1.028,w*.86,.195],[1.14,w*.88,.192],[1.34,w,.211],[1.423,w*.92,.180],[1.46,w*.70,.152]],s.primary);
  const p=[[1.43,-.11,.11,.165,.188],[1.34,-.096,.096,.203,.222],[1.20,-.082,.082,.203,.217],[1.04,-.078,.078,.195,.207]];
  a.panel(p,accent);
  if(tail){
    for(const f of [-1,1]){
      a.panel([[.99,.025*f,.176*f,.199,.211],[.81,.027*f,.202*f,.218,.226],[.65,.046*f,.225*f,.222,.235],[tail,.067*f,.194*f,.235,.25]],accent);
      a.ribbon([[.163*f,.968,.21],[.186*f,.81,.226],[.209*f,.65,.238],[.185*f,tail,.25]],.015,s.trim);
    }
  }
}
function headdressCord(a,s){
  const circle=[];
  for(let k=0;k<=18;k++){const t=TAU*k/18;circle.push([Math.sin(t)*.16,1.49-.15*Math.max(Math.cos(t),0),Math.cos(t)*.198]);}
  a.sweep(circle,.014,s.trim,'metal',7);
  a.stud(0,1.317,.207,.045,s.trim);a.stud(0,1.32,.231,.026,s.secondary);
}
function quiver(a,s){
  const from=[-.176,.90,-.240],to=[.216,1.52,-.284];
  a.sweep([from,to],[.072,.105],s.leather,'cloth',12);
  a.sweep([[.195,1.482,-.281],[.222,1.529,-.286]],.109,s.trim,'metal',12);
  for(let i=-1;i<=1;i++){
    const x=.18+i*.067,y=1.69+.05*(i+1),z=-.31+i*.015;
    a.sweep([[x-.141,y-.27,z],[x,y,z]],.011,s.leather);
    for(const f of [-1,1])a.face([point(x-.055,y-.085,z),point(x+.019*f,y+.009,z),point(x+.047*f,y+.017,z),point(x-.021,y-.068,z)],i%2?s.secondary:s.trim);
  }
}
function knightPlate(a,s,w){
  a.bands([[1.078,.244,.185],[1.18,.268,.212],[1.33,w+.018,.229],[1.405,.283,.207],[1.446,.187,.154]],s.metal,'metal');
  a.panel([[1.405,-.175,.175,.187,.216],[1.31,-.206,.206,.177,.249],[1.227,-.156,.156,.190,.236],[1.148,-.019,.019,.217,.225]],mix(s.metal,s.primary,.33),'metal');
  for(const f of [-1,1]){
    a.sweep([[.028*f,1.16,.228],[.16*f,1.246,.208],[.208*f,1.31,.191]],.012,s.trim,'metal',6);
    a.stud(.215*f,1.34,.173,.018,s.trim);
    a.bands([[1.35,.137,.127,.307*f,0],[1.405,.153,.147,.300*f,0],[1.46,.123,.142,.285*f,0],[1.495,.054,.081,.276*f,0]],s.metal,'metal',16);
    a.bands([[1.348,.139,.130,.307*f,0],[1.371,.146,.135,.305*f,0]],s.trim,'metal',16);
  }
}
function apron(a,s){
  a.panel([[1.38,-.126,.126,.178,.221],[1.12,-.156,.156,.171,.219],[.98,-.234,.234,.14,.211],[.77,-.279,.279,.135,.225],[.625,-.243,.243,.155,.238]],mix(s.secondary,'#ead3a6',.64));
  a.panel([[.857,-.145,.145,.214,.233],[.794,-.137,.137,.226,.24],[.755,-.104,.104,.229,.241]],s.leather);
  for(const x of [-.105,.105])a.stud(x,.845,.234,.012,s.trim);
}
function hood(a,s){
  a.bands([[1.37,.20,.18,0,-.035],[1.426,.248,.22,0,-.041],[1.482,.222,.211,0,-.024],[1.54,.145,.147]],s.secondary,'cloth',20);
  a.panel([[1.501,-.155,.155,-.173,-.205],[1.382,-.190,.19,-.204,-.291],[1.25,-.108,.108,-.213,-.279],[1.185,-.017,.017,-.221,-.242]],s.primary);
}
function tiedScarf(a,s){
  collar(a,s);
  a.panel([[1.47,.105,.17,.13,.156],[1.398,.057,.166,.175,.185],[1.273,.107,.177,.19,.207],[1.234,.127,.166,.202,.212]],s.secondary);
  a.stud(.10,1.443,.166,.030,s.trim);
}
function flasks(a,s){
  for(const f of [-1,1]){
    const x=.151+f*.041;
    a.bands([[.837,.028,.023,x,.191],[.852,.036,.029,x,.197],[.907,.034,.028,x,.198],[.926,.014,.012,x,.197]],f<0?'#557a91':'#6c938a','metal',10);
    a.bands([[.926,.016,.013,x,.197],[.946,.018,.015,x,.197]],s.trim,'metal',8);
  }
}
function clothes(a,job,s,female){
  const w=female?.285:.304,b=female?.255:.269;
  if(job==='Swordman'){
    frontCoat(a,s,w,s.secondary,.639);knightPlate(a,s,w);tiedScarf(a,s);
    mantle(a,s,{hem:1.15,length:.35,width:.325,depth:.29});belt(a,s,b);
  }else if(job==='Mage'){
    frontCoat(a,s,w,s.secondary,.41);mantle(a,s,{hem:1.14,length:.62,width:.34,depth:.33,split:.16});
    collar(a,s,true);headdressCord(a,s);belt(a,s,b);pouch(a,s,-.21,.91,-.11,.11);
    for(const f of [-1,1])a.stud(f*.091,.705,.248,.023,s.trim);
  }else if(job==='Archer'){
    frontCoat(a,s,w,mix(s.primary,s.leather,.53),.736);mantle(a,s,{hem:1.27,length:.17,width:.363,depth:.26,folds:8});
    sash(a,s,true);tiedScarf(a,s);belt(a,s,b);quiver(a,s);pouch(a,s,-.216,.925,.126,.096);
  }else if(job==='Acolyte'){
    const ivory=mix('#f1e5cf',s.primary,.15);
    frontCoat(a,s,w,ivory,.455);mantle(a,{...s,primary:ivory},{hem:1.30,length:.27,width:.38,depth:.27});
    for(const f of [-1,1]){
      a.panel([[1.493,.075*f,.154*f,.116,.145],[1.365,.099*f,.175*f,.196,.22],[1.21,.094*f,.16*f,.208,.231],[1.04,.078*f,.155*f,.203,.220],[.87,.089*f,.162*f,.218,.235],[.604,.090*f,.168*f,.231,.25],[.565,.101*f,.159*f,.237,.248]],s.secondary);
      a.sweep([[.126*f,.625,.252],[.126*f,.729,.25]],.009,s.trim,'metal',6);
      a.sweep([[.096*f,.689,.250],[.156*f,.689,.248]],.009,s.trim,'metal',6);
    }
    collar(a,s);headdressCord(a,s);
    pouch(a,s,.212,.928,-.125,.11);
  }else if(job==='Merchant'){
    frontCoat(a,s,w,s.secondary,0);apron(a,s);sash(a,s);tiedScarf(a,s);belt(a,s,b);
    pouch(a,s,-.058,1.17,-.240,.235);pouch(a,s,-.227,.928,.122,.098);flasks(a,s);
  }else if(job==='Thief'){
    frontCoat(a,s,w,mix(s.primary,s.leather,.32),.706);
    mantle(a,s,{hem:1.274,length:.22,width:.34,depth:.25,split:.12});hood(a,s);sash(a,s);belt(a,s,b);
    a.panel([[1.44,-.235,-.137,-.198,-.214],[1.245,-.317,-.221,-.266,-.283],[1.145,-.415,-.276,-.322,-.345],[1.12,-.442,-.394,-.327,-.344]],s.secondary);
    pouch(a,s,.219,.921,-.124,.11);
  }else{
    frontCoat(a,s,w,mix(s.primary,s.secondary,.55),.76);mantle(a,s,{hem:1.293,length:.15,width:.349,depth:.248});
    tiedScarf(a,s);sash(a,s);belt(a,s,b);pouch(a,s,.171,.91,-.19,.143);
  }
}

function blade(a,s,long=false,curved=false){
  const len=long?.90:curved?.54:.38;
  a.sweep([[0,-.146,0],[0,.153,0]],.032,s.leather,'cloth',10);
  for(let i=0;i<4;i++)a.sweep([[0,-.102+i*.048,0],[0,-.09+i*.048,0]],.037,mix(s.trim,s.leather,.48),'metal',10);
  a.stud(0,-.164,0,.055,s.trim);
  const guard=long?.166:curved?.119:.098;
  a.sweep([[-guard,.187,.008],[-guard*.68,.173,.004],[0,.143,0],[guard*.68,.161,.004],[guard,.179,.008]],[.017,.025,.041,.024,.014],s.trim,'metal');
  const widths=long?[.058,.071,.058,.023,.001]:[.05,.063,.054,.023,.001],ts=[0,.10,.68,.89,1];
  let last;
  for(let k=0;k<ts.length;k++){
    const t=ts[k],center=curved?-.145*t*t:-.035*t*t,y=.159+len*t,z=.012*t;
    const shape=[point(center-widths[k],y,z),point(center,y,z+.029*(1-t*.8)),point(center+widths[k],y,z),point(center,y,z-.026*(1-t*.8))];
    if(last)for(let i=0;i<4;i++){
      const j=(i+1)%4,col=i===0||i===3?mix(s.metal,'#eff8fe',.65):mix(s.metal,'#8092a8',.43);
      a.face([last[i],last[j],shape[j],shape[i]],col,'metal');
    }
    last=shape;
  }
}
function shield(a,s){
  // Slightly bowed kite with a raised central rib and brass rim.
  const rim=[[-.040,.355],[.179,.291],[.259,.171],[.226,-.027],[.095,-.267],[-.044,-.385],[-.192,-.242],[-.282,-.055],[-.300,.136],[-.220,.277]];
  const front=point(-.024,.01,.185),back=point(-.014,.02,.036);
  for(let i=0;i<rim.length;i++){
    const [x,y]=rim[i],[xx,yy]=rim[(i+1)%rim.length],outer=point(x,y,.075),outer2=point(xx,yy,.075),inner=point(x*.91,y*.91,.098),inner2=point(xx*.91,yy*.91,.098);
    a.face([outer,outer2,inner2,inner],s.trim,'metal');
    a.face([inner,inner2,front],mix(s.primary,i<4?'#dee9f6':'#2d465a',i<4?.17:.2),'metal');
    a.face([outer,point(x,y,.029),point(xx,yy,.029),outer2],s.leather);
    a.face([point(x,y,.029),point(xx,yy,.029),back],s.leather);
  }
  a.sweep([[0,.266,.107],[-.016,.10,.168],[-.032,-.17,.133],[-.044,-.297,.093]],[.019,.025,.018,.008],s.trim,'metal',7);
  a.sweep([[-.146,.048,.139],[-.016,.090,.177],[.130,.066,.136]],[.009,.019,.009],s.trim,'metal',6);
  a.stud(-.017,.08,.182,.044,s.trim);
}
function grip(a,s,from,to){
  a.sweep([[0,from,0],[0,to,0]],.035,s.leather,'cloth',10);
  for(let i=0;i<3;i++){
    const y=from+(to-from)*i/3;
    a.sweep([[0,y,0],[0,y+.013,0]],.039,mix(s.trim,s.leather,.38),'metal',10);
  }
}
function staff(a,s){
  a.sweep([[.025,-.79,-.01],[.013,-.43,0],[0,0,0],[-.024,.49,.014],[-.098,.78,.021],[-.16,.93,.02]],[.025,.034,.039,.045,.057,.025],s.leather);
  a.sweep([[.025,-.81,-.01],[.020,-.737,-.01]],[.026,.032],s.trim,'metal');grip(a,s,-.118,.132);
  a.sweep([[-.061,.64,.018],[-.127,.733,.018],[-.19,.854,.018],[-.175,.977,.017],[-.105,1.033,.02]],[.041,.052,.041,.025,.007],s.trim,'metal');
  a.sweep([[-.069,.66,.022],[.024,.744,.02],[.093,.867,.02],[.052,.991,.02],[.018,1.012,.02]],[.046,.048,.033,.019,.007],s.trim,'metal');
  a.bands([[.746,.005,.005,-.054,.023],[.850,.082,.06,-.06,.024],[.915,.067,.052,-.065,.024],[1.019,.005,.005,-.073,.022]],mix(s.secondary,'#ab8cdf',.56),'metal',7);
  a.stud(-.110,.738,.055,.038,s.trim);
}
function bow(a,s){
  for(const sign of [-1,1]){
    const arc=[[0,.04*sign,.016],[.076,.23*sign,.012],[.082,.366*sign,0],[.023,.533*sign,-.012],[-.102,.714*sign,-.018],[-.148,.762*sign,-.025],[-.154,.803*sign,-.024]];
    a.sweep(arc,[.040,.052,.046,.037,.026,.021,.012],s.leather,'cloth',10);
    a.sweep(arc.slice(2,5).map(([x,y,z])=>[x+.025,y,z+.006]),[.017,.014,.007],s.trim,'metal',7);
    a.stud(-.148,.758*sign,-.009,.024,s.trim);
  }
  a.sweep([[-.152,-.778,-.024],[-.152,.778,-.024]],.0056,'#ddd1ad','cloth',6);grip(a,s,-.117,.117);
}
function mace(a,s){
  a.sweep([[0,-.138,0],[0,.497,0],[0,.625,0]],[.034,.029,.045],s.metal,'metal');grip(a,s,-.122,.143);
  a.bands([[.440,.05,.050],[.47,.066,.066],[.493,.050,.050],[.534,.054,.054]],s.trim,'metal');
  a.bands([[.515,.044,.044],[.597,.084,.084],[.700,.072,.072],[.748,.037,.037],[.79,.002,.002]],mix(s.trim,'#f3e7b5',.40),'metal',8);
  for(let i=0;i<6;i++){
    const t=i*TAU/6,pt=(r,y,d=0)=>point(Math.cos(t)*r-Math.sin(t)*d,y,Math.sin(t)*r+Math.cos(t)*d);
    const fin=[pt(.057,.521),pt(.129,.565),pt(.148,.646),pt(.098,.719),pt(.036,.756)];
    const side=pt(.086,.623,.020);
    for(let k=0;k<fin.length-1;k++)a.face([fin[k],fin[k+1],side],k%2?s.metal:s.trim,'metal');
  }
}
function axe(a,s){
  a.sweep([[.014,-.27,0],[0,0,0],[-.023,.406,.009],[-.012,.60,.013]],[.027,.037,.035,.044],s.leather);
  grip(a,s,-.124,.117);
  a.bands([[.400,.052,.055,-.023,.009],[.46,.066,.063,-.014,.009],[.562,.057,.055,-.010,.012]],s.trim,'metal',9);
  const edge=[[.008,.553],[.068,.581],[.143,.635],[.203,.661],[.222,.607],[.237,.528],[.228,.458],[.19,.390],[.145,.356],[.11,.422],[.056,.452],[.002,.461]];
  const mid=point(.128,.517,.046);
  for(let k=0;k<edge.length;k++){
    const j=(k+1)%edge.length,[x,y]=edge[k],[xx,yy]=edge[j];
    const outer=point(x,y,.009),outer2=point(xx,yy,.009);
    a.face([outer,outer2,mid],k>=3&&k<9?mix(s.metal,'#e1edf4',.53):s.metal,'metal');
    a.face([outer2,outer,point(.128,.517,-.032)],s.metal,'metal');
  }
  a.stud(.03,.510,.046,.032,s.trim);
}
export function buildOutfit(profile,style){
  const outfit=new T.Group();outfit.name='wardrobe';
  const clothGroup=new T.Group();clothGroup.name='tailoring';outfit.add(clothGroup);
  const garment=atelier(clothGroup),job=profile.job;
  clothes(garment,job,style,['f','female'].includes(profile.gender));garment.finish();
  function held(side,tilt,craft){
    const group=new T.Group();group.name=side<0?'heldR':'heldL';
    group.position.set(side*.47,.92,.10);group.rotation.z=tilt;outfit.add(group);
    const piece=atelier(group);craft(piece,style);piece.finish();
  }
  // The avatar's anatomical right is on the viewer's left in the front view.
  if(job==='Archer')held(1,-.17,bow);
  else if(job==='Mage')held(-1,.22,staff);
  else if(job==='Acolyte')held(-1,.38,mace);
  else if(job==='Merchant')held(-1,.46,axe);
  else if(job==='Swordman'){held(-1,.47,(a,s)=>blade(a,s,true));held(1,-.20,shield);}
  else held(-1,job==='Thief'?.70:.54,(a,s)=>blade(a,s,false,job==='Thief'));
  return outfit;
}

