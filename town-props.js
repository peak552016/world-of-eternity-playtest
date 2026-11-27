// Static tradespeople's furniture, built into the same atlas and world-space meshes as the town.
const metal=0xe1cf99, oak=0xc2a078, blue=0x52778b, red=0xa45356;
function vertical(p,x,z,height,base){
  p.box(x,base+height*.5,z,.095,height,.095,'timber',oak);
}
function market(p,outfitter){
  p.box(0,.10,0,2.40,.20,1.28,'wood',oak);
  for(const x of [-1.11,1.11])for(const z of [-.51,.51])vertical(p,x,z,z<0?2.48:2.07,.12);
  p.box(0,.47,.13,2.14,.65,.66,'wood',oak);
  p.box(0,.84,.11,2.35,.13,.87,'timber',0xe7cca0);
  p.beam([-1.18,2.62,-.51],[1.18,2.62,-.51],.10,'wood',oak);
  p.beam([-1.18,2.14,.71],[1.18,2.14,.71],.09,'wood',oak);
  p.beam([-1.10,1.12,-.51],[-.65,1.62,-.51],.08,'timber',oak);
  p.beam([1.10,1.12,-.51],[.65,1.62,-.51],.08,'timber',oak);
  for(let i=0;i<9;i++){
    const a=-1.34+i*.30,b=a+.302,c=i%2?0xffebbf:outfitter?blue:red;
    p.surface([[a,2.12,.81],[b,2.12,.81],[b,2.61,-.55],[a,2.61,-.55]],'plaster',c);
    p.surface([[a,2.60,-.55],[b,2.60,-.55],[b,2.32,-.80],[a,2.32,-.80]],'plaster',c);
    p.surface([[a,2.12,.81],[b,2.12,.81],[(a+b)*.5,1.94,.81]],'white',c);
  }
  if(outfitter){
    for(const [x,tint] of [[-.63,0x747f9e],[-.18,0xcd8b76],[.30,0x83aa8e]]) {
      p.box(x,.955,.10,.40,.12,.51,'plaster',tint);p.box(x,1.055,.09,.38,.09,.49,'plaster',tint);
      p.box(x,1.107,.08,.065,.016,.50,'white',metal);
    }
    p.box(.78,1.12,-.07,.39,.46,.24,'wood',0x836c54);
    p.surface([[.56,1.39,.065],[1.00,1.39,.065],[.98,1.10,.065],[.77,.96,.065],[.58,1.10,.065]],'metal',0xb8ccce,[[0,1],[1,1],[.95,.3],[.5,0],[.05,.3]]);
  }else{
    for(let i=0;i<3;i++){
      const x=-.72+i*.70;p.box(x,.94,0,.62,.12,.49,'wood',0xb59670);
      for(let j=0;j<5;j++){
        const xx=x+(j%3-1)*.18,zz=-.105+(j>2?.19:0),h=1.005;
        p.rings([[xx,h,zz,.07,.07],[xx,h+.09,zz,.12,.11],[xx,h+.17,zz,.075,.078]],7,'plaster',[0xff9972,0xeeb563,0x95b97e][i]);
      }
    }
  }
}
function sword(p,x,y,z,scale=1){
  const point=(xx,yy)=>[x+xx*scale,y+yy*scale,z];
  p.beam(point(0,0),point(0,.84),.052*scale,'wood',oak);
  p.beam(point(-.18,.25),point(.18,.25),.062*scale,'metal',metal);
  p.surface([point(-.053,.3),point(.065,.3),point(.06,.91),point(0,1.08),point(-.053,.90)],'metal',0xd8e1da,[[0,0],[1,0],[1,.8],[.5,1],[0,.8]]);
}
function rack(p){
  for(const x of [-.92,.92]){
    p.box(x,.65,0,.14,1.30,.16,'wood',oak);p.box(x,.12,0,.26,.24,.76,'wood',oak);
  }
  p.box(0,.85,0,2.05,.18,.14,'timber',oak);p.box(0,.36,.16,2.05,.12,.26,'wood',oak);
  for(const x of [-.56,-.17,.24])sword(p,x,.16,.22,1.22);
  const x=.64,z=.16;
  p.surface([[x-.25,1.20,z],[x+.25,1.20,z],[x+.22,.77,z],[x,.58,z],[x-.22,.77,z]],'metal',0xc59567,[[0,1],[1,1],[.95,.3],[.5,0],[.05,.3]]);
}
// Open revolved bands let water sit inside the coping and the clapper sit inside the bell.
function fountainBands(p,profile,segments,tile,tint){
  for(let i=0;i<segments;i++){
    const a=i*Math.PI*2/segments,b=(i+1)*Math.PI*2/segments;
    const point=([y,r],angle)=>[r*Math.cos(angle),y,r*Math.sin(angle)];
    for(let j=1;j<profile.length;j++){
      const lower=profile[j-1],upper=profile[j];
      const color=typeof tint==='function'?tint((a+b)*.5,j):tint;
      p.surface([point(lower,b),point(lower,a),point(upper,a),point(upper,b)],tile,color);
    }
  }
}
function bronzeBell(p){
  // Satin bronze with a broad warm highlight; the lighter machined edges take the same light.
  const satin=a=>{
    const v=(.5+.5*Math.cos(a-1.0))*.66+.34*Math.pow(.5+.5*Math.cos(a+1.72),7);
    return ((178+Math.round(71*v))<<16)|((112+Math.round(76*v))<<8)|(28+Math.round(46*v));
  };
  const skin=[[1.48,.47],[1.49,.515],[1.52,.535],[1.55,.528],[1.57,.503],[1.64,.454],
    [1.72,.410],[1.87,.346],[2.09,.307],[2.19,.295],[2.24,.284],[2.29,.24],[2.32,.15],[2.33,.084]];
  fountainBands(p,skin,32,'white',satin);
  fountainBands(p,[[1.48,.47],[1.51,.440],[1.66,.37],[1.84,.30],[2.15,.22],[2.22,.04]],32,'white',0x795a3e);
  for(const [h,r] of [[1.545,.531],[1.596,.49],[2.146,.307],[2.203,.295]]){
    fountainBands(p,[[h-.008,r-.004],[h,r+.004],[h+.012,r]],32,'white',0xedc784);
  }
  for(let i=0;i<8;i++){
    const a=(i+.5)*Math.PI/4;
    const point=(y,r,da=0)=>[r*Math.cos(a+da),y,r*Math.sin(a+da)];
    p.surface([point(2.108,.308),point(2.014,.327,.123),point(1.894,.349),point(2.014,.327,-.123)],'white',0x546c63);
    p.surface([point(2.08,.319),point(2.013,.331,.051),point(1.940,.345),point(2.013,.331,-.051)],'white',0xe3bd72);
  }
  // Cannon, headstock straps and pivot pins connect the bell to the masonry bearings.
  p.rings([[0,2.323,0,.094,.094],[0,2.38,0,.088,.088]],16,'white',0xa47d4f);
  p.box(0,2.44,0,1.38,.20,.23,'timber',0xa68d72);
  for(const side of [-1,1]){
    p.box(side*.134,2.435,0,.052,.236,.258,'metal',0xb4a17d);
    p.beam([side*.13,2.345,0],[side*.051,2.296,0],.045,'white',0xc6a16c);
    p.beam([side*.64,2.44,0],[side*.868,2.44,0],.105,'metal',0xae9471);
  }
  p.rings([[0,1.26,0,.032,.032],[0,1.30,0,.075,.075],[0,1.355,0,.098,.098],
    [0,1.41,0,.084,.084],[0,1.47,0,.030,.030],[0,2.23,0,.028,.028]],16,'white',0x79654c);
}
function fountain(p){
  const limestone=0xe2d5b8,shadowStone=0xb7aa97,brass=0xc8a568,seaGlass=0x568983;
  // Stepped stone foundation; its outside radius is also the solid fountain footprint.
  p.rings([[0,.015,0,1.015,1.015],[0,.075,0,1.05,1.05],[0,.135,0,1.05,1.05],
    [0,.16,0,.98,.98],[0,.195,0,.95,.95],[0,.398,0,.947,.947]],24,'stone-gable',limestone);
  fountainBands(p,[[.166,.980],[.179,.982],[.19,.96]],24,'white',shadowStone);
  fountainBands(p,[[.385,.944],[.415,.983],[.459,.995],[.484,.995]],24,'white',0xc3b397);
  fountainBands(p,[[.484,.995],[.518,1.017],[.553,1.017],[.574,.990],[.574,.790],[.545,.757],[.443,.757]],24,'white',limestone);
  // The piers run up from below water level on integral buttresses. A stepped base, square
  // bearing plate and headstock journals give the bell an uninterrupted load path.
  for(const side of [-1,1]){
    const x=side*.805;
    p.rings([[x,.090,0,.197,.243],[x,.159,0,.214,.243],[x,.32,0,.195,.221],
      [x,.521,0,.175,.206],[x,.584,0,.192,.211],[x,.638,0,.19,.211],[x,.686,0,.148,.174]],
      8,'stone-gable',limestone,Math.PI/8);
    p.rings([[x,.639,0,.158,.18],[x,.704,0,.171,.185],[x,.755,0,.138,.155],
      [x,1.94,0,.119,.144],[x,2.184,0,.128,.148]],8,'white',0xd7ad58,Math.PI/8);
    p.rings([[x,.725,0,.162,.177],[x,.763,0,.151,.165]],8,'white',brass,Math.PI/8);
    p.rings([[x,2.139,0,.126,.148],[x,2.185,0,.152,.174],[x,2.222,0,.181,.194],
      [x,2.296,0,.181,.194]],8,'white',limestone,Math.PI/8);
    p.box(x,2.326,0,.29,.074,.335,'metal',brass);
    p.rings([[x,2.35,0,.092,.132],[x,2.469,0,.108,.131],[x,2.503,0,.083,.092]],
      12,'white',0x706c59);
    for(const dir of [-1,1]){
      const z=dir*.147;
      p.surface([[x,1.80,z],[x+.039,1.64,z],[x,1.33,z],[x-.039,1.64,z]],'white',seaGlass);
    }
  }
  // Upper bowl has an open mouth, a lower stalk and four brass spill lips leading to the jets.
  p.rings([[0,.40,0,.248,.248],[0,.559,0,.27,.27],[0,.611,0,.283,.283],[0,.682,0,.165,.165],
    [0,.862,0,.127,.127],[0,.922,0,.162,.162],[0,.956,0,.17,.17]],16,'stone-gable',limestone);
  fountainBands(p,[[.928,.14],[.965,.178],[1.012,.237],[1.090,.310],[1.138,.355],[1.158,.374],
    [1.214,.374],[1.220,.347],[1.155,.319],[1.07,.235]],24,'white',0xd5c6a5);
  for(let i=0;i<4;i++){
    const a=.55+i*Math.PI/2;
    const end=(r,y,side)=>[Math.cos(a)*r+Math.sin(a)*side,y,-Math.sin(a)*r+Math.cos(a)*side];
    p.surface([end(.306,1.190,-.038),end(.306,1.190,.038),end(.397,1.148,.040),end(.397,1.148,-.040)],'metal',brass);
  }
  bronzeBell(p);
}
function gate(p){
  for(const x of [-2.42,2.42]){
    p.box(x,.15,0,1.22,.3,1.16,'stone-gable');p.box(x,1.40,0,1.03,2.30,.99,'stone-gable',0xd6c6b5);
    p.box(x,2.60,0,1.32,.21,1.22,'timber',0xdebf93);
    p.rings([[x,2.70,0,.93,.92],[x,3.76,0,.04,.04]],4,'apothecary-roof',0xd3dfde,Math.PI/4);
    p.beam([x,3.69,0],[x,4.04,0],.045,'metal',metal);
    p.box(x,1.63,.516,.44,.60,.066,'glass');
  }
  p.beam([-2.42,2.61,0],[2.42,2.61,0],.20,'timber',oak);
  for(let k=0;k<7;k++){
    const x=(k-3)*.53,c=k%2?red:blue;
    p.surface([[x-.17,2.52,.12],[x+.17,2.52,.12],[x+.16,2.16,.12],[x,1.99,.12],[x-.16,2.16,.12]],'plaster',c,[[0,1],[1,1],[1,.3],[.5,0],[0,.3]]);
  }
}
function bench(p){
  for(const x of [-.67,.67])for(const z of [-.22,.22])p.box(x,.20,z,.14,.40,.13,'wood',oak);
  p.box(0,.43,0,1.74,.13,.61,'timber',oak);p.box(0,.76,-.22,1.74,.39,.13,'wood',0xe5be8f);
}
function urn(p){
  p.rings([[0,.015,0,.33,.33],[0,.08,0,.40,.40],[0,.14,0,.30,.30],[0,.20,0,.32,.32],
    [0,.38,0,.57,.57],[0,.46,0,.59,.59],[0,.49,0,.53,.53]],12,'stone-gable',0xdbccb0);
  p.rings([[0,.46,0,.595,.595],[0,.49,0,.595,.595]],12,'metal',0xe9c686);
  p.rings([[0,.485,0,.526,.526],[0,.493,0,.520,.520]],12,'wood',0x68634c);
}
function standard(p){
  p.rings([[0,0,0,.24,.24],[0,.17,0,.22,.22],[0,.35,0,.12,.12]],8,'stone-gable',0xcbc7a7);
  p.beam([0,.23,0],[0,3.85,0],.090,'metal',0x916a43);
  p.beam([-.52,3.57,0],[.52,3.57,0],.076,'metal',metal);
  p.rings([[0,3.65,0,.04,.04],[0,3.82,0,.13,.13],[0,4.04,0,.012,.012]],6,'metal',0xf8cf73);
  for(const side of [-1,1]){
    const z=side*.048;
    const panel=(w,high,low,c,off=0)=>p.surface([[-w,high,z+off],[w,high,z+off],[w,low+.20,z+off],[0,low,z+off],[-w,low+.20,z+off]],'plaster',c,[[0,1],[1,1],[1,.18],[.5,0],[0,.18]]);
    panel(.42,3.50,2.10,0xf7ce7d);panel(.35,3.40,2.22,0x2b6d90,side*.006);
    const h=2.89;p.surface([[0,h+.27,z+side*.014],[.14,h,z+side*.014],[0,h-.23,z+side*.014],[-.14,h,z+side*.014]],'metal',0xf1cf88);
  }
}
export const townFixtures={flowerUrn:urn,townStandard:standard,outfitterStall:p=>market(p,true),produceStall:p=>market(p,false),weaponRack:rack,plazaFountain:fountain,fieldGate:gate,bench};
