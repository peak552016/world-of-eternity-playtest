import * as T from './vendor/three.module.min.js';

const TAU = Math.PI*2;
const bottom=1.57, crown=2.52;
const blend=(a,b,t)=>new T.Color(a).lerp(new T.Color(b),t).getStyle();
const v=(x,y,z)=>new T.Vector3(x,y,z);
const clamp=T.MathUtils.clamp;

function surface(columns,rows,at,wrap=true){
  const xyz=[],uv=[],indices=[];
  for(let j=0;j<=rows;j++){
    for(let i=0;i<=columns;i++){
      const u=i/columns,t=j/rows;
      const p=at(u,t);
      xyz.push(p.x,p.y,p.z); uv.push(u,t);
      if(i<columns && j<rows){
        const a=j*(columns+1)+i,b=a+1,c=a+columns+1,d=c+1;
        indices.push(a,b,c,b,d,c);
      }
    }
  }
  const g=new T.BufferGeometry();
  g.setAttribute('position',new T.Float32BufferAttribute(xyz,3));
  g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
  g.setIndex(indices);g.computeVertexNormals();
  if(wrap){
    const normals=g.attributes.normal;
    const p=new T.Vector3(),q=new T.Vector3();
    for(let row=0;row<=rows;row++){
      const i=row*(columns+1),j=i+columns;
      p.fromBufferAttribute(normals,i).add(q.fromBufferAttribute(normals,j)).normalize();
      normals.setXYZ(i,p.x,p.y,p.z);normals.setXYZ(j,p.x,p.y,p.z);
    }
  }
  return g;
}

export function paintFace(style,female,blink,paper){
  paper.width=1024;paper.height=640;
  const c=paper.getContext('2d');
  c.fillStyle=style.skin;c.fillRect(0,0,paper.width,paper.height);
  // Drawing coordinates follow the unwrapped head circumference. The centre of
  // the sheet is the nose and vertical distance increases down from the crown.
  c.translate(paper.width/2,0);c.scale(paper.width/(TAU*.46),paper.height/(crown-bottom));
  const dark=blend(style.hair,'#251e2a',.67);
  const lash=blend(dark,'#2f1926',.4);
  function stroke(path,color,width){
    c.beginPath();path();c.strokeStyle=color;c.lineWidth=width;c.lineCap='round';c.lineJoin='round';c.stroke();
  }
  function ellipse(x,y,rx,ry,fill){
    c.beginPath();c.ellipse(x,y,rx,ry,0,0,TAU);c.fillStyle=fill;c.fill();
  }
  function blush(x,y,sx,sy,color,opacity){
    c.save();c.translate(x,y);c.scale(sx,sy);c.globalAlpha=opacity;
    const gradient=c.createRadialGradient(0,0,0,0,0,1);
    gradient.addColorStop(0,color);gradient.addColorStop(1,'rgba(242,139,144,0)');
    ellipse(0,0,1,1,gradient);c.restore();
  }
  for(const side of [-1,1]){
    blush(side*.297,.621,.103,.049,'#d88083',.24);
    c.save();c.translate(side*.202,.506);c.scale(side,1);
    // The upper lid travels over the stationary iris. Both arcs meet at the
    // same closed curve, leaving the eyebrow and corneal glints in place.
    const ly=(open,closed)=>open+(closed-open)*blink;
    const eye=()=>{
      c.moveTo(-.111,ly(.019,.022));
      c.bezierCurveTo(-.093,ly(-.033,.044),-.057,ly(-.086,.064),.005,ly(-.089,.061));
      c.bezierCurveTo(.055,ly(-.092,.062),.091,ly(-.068,.037),.114,ly(-.045,.009));
      c.bezierCurveTo(ly(.112,.091),ly(.011,.037),ly(.079,.055),ly(.071,.062),ly(.022,.005),ly(.080,.061));
      c.bezierCurveTo(ly(-.040,-.057),ly(.089,.064),ly(-.079,-.093),ly(.055,.044),-.111,ly(.019,.022));
      c.closePath();
    };
    c.beginPath();eye();
    let white=c.createLinearGradient(0,-.09,0,.087);
    white.addColorStop(0,'#bdb3c6');white.addColorStop(.30,'#fbefe6');white.addColorStop(1,'#fff9e9');
    c.fillStyle=white;c.fill();
    c.save();c.clip();
    const irisX=-.003,irisY=-.002;
    const iris=c.createLinearGradient(0,-.080,0,.077);
    iris.addColorStop(0,blend(style.eyes,'#222031',.73));
    iris.addColorStop(.36,blend(style.eyes,'#2f1c2b',.22));
    iris.addColorStop(.70,style.eyes);
    iris.addColorStop(1,blend(style.eyes,'#ffe1b3',.59));
    ellipse(irisX,irisY,.071,.084,blend(style.eyes,'#221c29',.70));
    ellipse(irisX,irisY,.064,.079,iris);
    for(let j=0;j<7;j++){
      const theta=Math.PI*(.11+j*.13);
      stroke(()=>{c.moveTo(irisX+.045*Math.cos(theta),irisY+.052*Math.sin(theta));
        c.lineTo(irisX+.058*Math.cos(theta),irisY+.069*Math.sin(theta));},
        blend(style.eyes,'#f1c895',.39),.0025);
    }
    ellipse(irisX-.002,irisY-.008,.027,.055,blend(style.eyes,'#17121f',.83));
    // Place both corneal glints toward the same physical key light.
    ellipse(irisX-side*.024,irisY-.042,.017,.022,'#fffef4');
    ellipse(irisX+side*.026,irisY+.027,.008,.009,'#fff5d9');
    c.restore();
    c.beginPath();
    c.moveTo(-.111,ly(.020,.024));c.bezierCurveTo(-.096,ly(-.046,.038),-.059,ly(-.093,.058),.004,ly(-.100,.055));
    c.bezierCurveTo(.065,ly(-.106,.053),.095,ly(-.076,.030),.122,ly(-.057,.000));
    c.lineTo(.146,ly(-.066,-.007));c.quadraticCurveTo(.137,ly(-.045,.011),.113,ly(-.034,.014));
    c.bezierCurveTo(.082,ly(-.069,.051),.059,ly(-.083,.065),.010,ly(-.080,.069));
    c.bezierCurveTo(-.050,ly(-.079,.073),-.091,ly(-.025,.047),-.111,ly(.020,.024));
    c.fillStyle=lash;c.fill();
    if(female){
      stroke(()=>{c.moveTo(.104,ly(-.061,.022));c.quadraticCurveTo(.130,ly(-.070,.008),.135,ly(-.085,-.003));},lash,.005);
    }
    c.save();c.globalAlpha=1-blink;
    stroke(()=>{c.moveTo(.107,-.014);c.quadraticCurveTo(.083,.056,.054,.063);},
      blend(lash,style.skin,.30),.0048);
    c.restore();
    stroke(()=>{c.moveTo(-.072,ly(-.097,-.012));c.quadraticCurveTo(-.020,ly(-.128,-.043),.054,ly(-.106,-.031));},
      blend(style.skin,'#b9716b',.39),.0045);
    c.beginPath();c.moveTo(-.098,-.130);
    c.bezierCurveTo(-.052,-.154,.022,-.176,.100,-.152);
    c.bezierCurveTo(.039,-.158,-.035,-.129,-.089,-.118);
    c.closePath();c.fillStyle=blend(style.hair,'#4e3133',.33);c.fill();
    for(let j=0;j<3;j++){
      stroke(()=>{c.moveTo(.070+j*.021,.108);c.lineTo(.060+j*.021,.122);},
        blend(style.skin,'#c8807c',.37),.0026);
    }
    c.restore();
  }
  blush(0,.614,.053,.018,'#da9488',.21);
  stroke(()=>{c.moveTo(-.018,.628);c.quadraticCurveTo(-.011,.634,-.006,.632);},
    blend(style.skin,'#9d6964',.55),.0036);
  stroke(()=>{c.moveTo(.009,.632);c.quadraticCurveTo(.014,.633,.018,.629);},
    blend(style.skin,'#9d6964',.46),.003);
  const lip=style.lips;
  blush(0,.718,.070,.021,lip,.44);
  c.beginPath();c.moveTo(-.070,.709);
  c.quadraticCurveTo(-.032,.721,-.013,.715);c.quadraticCurveTo(-.002,.714,.005,.717);
  c.quadraticCurveTo(.035,.721,.065,.706);c.quadraticCurveTo(.023,.734,-.003,.735);
  c.quadraticCurveTo(-.044,.731,-.070,.709);c.fillStyle=blend(style.skin,lip,.71);c.fill();
  stroke(()=>{c.moveTo(-.067,.708);c.quadraticCurveTo(-.008,.739,.064,.706);},
    blend(lip,'#673f45',.6),.0055);
  stroke(()=>{c.moveTo(-.020,.742);c.quadraticCurveTo(0,.748,.021,.738);},
    blend(style.skin,'#fff0dd',.52),.004);
}
 
// The base portrait occupies the top 640 rows. The two rows beneath hold
// eight eye apertures per side. Only the UV selector changes during a blink.
function skinMaterial(style,female,blinkState){
  const atlas=document.createElement('canvas');atlas.width=atlas.height=1024;
  const page=atlas.getContext('2d');
  const temp=document.createElement('canvas');
  paintFace(style,female,0,temp);
  page.drawImage(temp,0,0);
  for(let k=1;k<=8;k++){
    paintFace(style,female,k/8,temp);
    for(let side=0;side<2;side++){
      const left=side?524:380;
      page.drawImage(temp,left-4,244,128,184,(k-1)*128,644+side*192,128,184);
    }
  }
  temp.width=temp.height=1;
  const map=new T.CanvasTexture(atlas);map.colorSpace=T.SRGBColorSpace;
  map.anisotropy=4;
  const mat=new T.MeshStandardMaterial({map,roughness:.86,emissive:0xffffff,emissiveMap:map,emissiveIntensity:.14});
  mat.onBeforeCompile=shader=>{
    shader.uniforms.lidFrame=blinkState;
    shader.fragmentShader=shader.fragmentShader.replace('#include <common>',`#include <common>
      uniform float lidFrame;
      vec2 skinUV(vec2 original){
        vec2 p=vec2(original.x*1024.,(1.-original.y)*640.);
        float side=step(512.,p.x),left=mix(380.,524.,side);
        vec2 local=p-vec2(left,248.);
        if(lidFrame>.5 && local.x>=0. && local.x<120. && local.y>=0. && local.y<176.){
          p=vec2((lidFrame-1.)*128.+4.,648.+side*192.)+local;
        }
        return vec2(p.x,1024.-p.y)/1024.;
      }
      vec4 skinSample(sampler2D image,vec2 uv){
        vec2 gradScale=vec2(1.,.625);
        return textureGrad(image,skinUV(uv),dFdx(uv)*gradScale,dFdy(uv)*gradScale);
      }`);
    shader.fragmentShader=shader.fragmentShader
      .replace('#include <map_fragment>',T.ShaderChunk.map_fragment.replace('texture2D( map, vMapUv )','skinSample(map,vMapUv)'))
      .replace('#include <emissivemap_fragment>',T.ShaderChunk.emissivemap_fragment.replace('texture2D( emissiveMap, vEmissiveMapUv )','skinSample(emissiveMap,vEmissiveMapUv)'));
  };
  return mat;
}

const headProfile=[
  [1.57,.009,.010,.112],[1.60,.124,.124,.087],[1.66,.235,.219,.063],
  [1.73,.333,.278,.042],[1.82,.404,.332,.022],[1.92,.455,.365,.012],
  [2.04,.474,.386,.002],[2.17,.464,.388,-.005],[2.29,.425,.352,-.008],
  [2.39,.350,.296,-.012],[2.47,.238,.202,-.016],[2.505,.135,.124,-.016],
  [2.52,.008,.009,-.016]
];
const headCurve=new T.CatmullRomCurve3(headProfile.map(p=>v(p[1],p[0],p[2])),false,'centripetal');
function skinGeometry(){
  const geometry=surface(100,68,(u,t)=>{
    const a=(u-.5)*TAU;
    const p=headCurve.getPoint(t);
    const x=p.x*Math.sin(a),y=p.y,front=Math.max(0,Math.cos(a));
    let row=0;
    while(row<headProfile.length-2 && y>headProfile[row+1][0])row++;
    const [lo,hi]=[headProfile[row],headProfile[row+1]];
    const bias=T.MathUtils.lerp(lo[3],hi[3],clamp((y-lo[0])/(hi[0]-lo[0]),0,1));
    const g=(xc,yc,sx,sy)=>Math.exp(-(((x-xc)/sx)**2+((y-yc)/sy)**2));
    const nose=.052*g(0,1.915,.060,.047)+.027*g(0,1.979,.053,.104);
    const cheeks=.027*(g(-.219,1.91,.115,.085)+g(.219,1.91,.115,.085));
    const lips=.012*g(0,1.79,.092,.045);
    return v(x,y,bias+p.z*Math.cos(a)+front*(nose+cheeks+lips));
  });
  const position=geometry.getAttribute('position'), uv=geometry.getAttribute('uv');
  for(let i=0;i<position.count;i++)uv.setY(i,(position.getY(i)-bottom)/(crown-bottom));
  return geometry;
}

export function buildHead(profile,style){
  const head=new T.Group();
  head.name='avatar-head';
  const female=['female','f'].includes(profile.gender);
  const materials=new Map();
  const solid=(color,metal=0)=>{
    const key=color+'/'+metal;
    if(!materials.has(key))materials.set(key,new T.MeshStandardMaterial({
      color,roughness:metal ? .38 : .78,metalness:metal,side:T.DoubleSide
    }));
    return materials.get(key);
  };
  function piece(name,geometry,mat){
    const mesh=new T.Mesh(geometry,mat);mesh.name=name;head.add(mesh);return mesh;
  }
  const ballShape=new T.SphereGeometry(1,24,15);
  function ball(name,p,size,mat,rot=0){
    const mesh=piece(name,ballShape,mat);mesh.position.copy(p);mesh.scale.copy(size);
    mesh.rotation.z=rot;return mesh;
  }
  function line(name,points,radius,mat){
    return piece(name,new T.TubeGeometry(new T.CatmullRomCurve3(points),Math.max(12,points.length*4),radius,6,false),mat);
  }
  // A broad pointed, convex lock with an oval cross-section. It has volume from
  // every azimuth; all strands share fixed roots on the scalp.
  function lock(name,points,width,depth,mat,normalHint){
    const curve=new T.CatmullRomCurve3(points,false,'centripetal');
    return piece(name,surface(10,15,(u,t)=>{
      const p=curve.getPoint(t),tangent=curve.getTangent(t);
      let outward=normalHint?normalHint.clone():v(p.x,.17,p.z+.018);
      let across=tangent.clone().cross(outward);
      if(across.lengthSq()<1e-6)across=tangent.clone().cross(v(1,0,0));
      across.normalize();outward=across.clone().cross(tangent).normalize();
      const taper=.015+(.52+.64*Math.sin(Math.PI*t)**.78)*(1-t)**.65;
      const a=u*TAU;
      return p.addScaledVector(across,-width*Math.cos(a)*taper)
              .addScaledVector(outward,depth*Math.sin(a)*taper);
    }),mat);
  }
  function shell(name,ringData,mat,tilt=0,flop=0){
    return piece(name,surface(64,ringData.length-1,(u,t)=>{
      const a=(u-.5)*TAU;
      const [y,rx,rz,shift=0]=ringData[Math.round(t*(ringData.length-1))];
      const x=shift+rx*Math.sin(a);
      const wave=flop*(rx/.65)**2*Math.sin(a*3+.4);
      return v(x,y+tilt*x+wave,rz*Math.cos(a)-.015);
    }),mat);
  }
  function ribbon(name,y,rx,rz,height,mat,tilt=0,shift=0){
    return shell(name,[[y-height*.5,rx*.99,rz*.99,shift],[y-height*.42,rx,rz,shift],
      [y+height*.42,rx,rz,shift],[y+height*.5,rx*.99,rz*.99,shift]],mat,tilt);
  }
  function feather(origin,direction,color){
    const mid=origin.clone().addScaledVector(direction,.52);
    const tip=origin.clone().add(direction);
    const stem=new T.CatmullRomCurve3([origin,mid.clone().add(v(.012,0,.007)),tip]);
    const side=v(direction.y,-direction.x,0).normalize();
    const featherMat=solid(color);
    piece('feather-vane',surface(10,19,(u,t)=>{
      const p=stem.getPoint(t);
      const notch=1-.23*Math.sin(t*24)**8;
      const w=.052*Math.pow(Math.max(0,Math.sin(t*Math.PI)),.75)*notch;
      return p.addScaledVector(side,(u-.5)*2*w)
              .add(v(0,0,.012*Math.sin(u*Math.PI)*Math.sin(t*Math.PI)));
    },false),featherMat);
    line('feather-shaft',[origin,mid,tip],.0027,solid(blend(color,'#997648',.42)));
    for(const t of [.22,.43,.62,.77]){
      const p=stem.getPoint(t),w=.039*Math.sin(t*Math.PI);
      for(const sign of [-1,1]){
        const end=stem.getPoint(Math.min(.97,t+.087)).addScaledVector(side,sign*w);
        line('feather-etch',[p,p.clone().lerp(end,.52),end],.0014,solid(blend(color,'#a18466',.22)));
      }
    }
  }
  function cloth(base,pattern='linen'){
    const canvas=document.createElement('canvas');canvas.width=512;canvas.height=192;
    const c=canvas.getContext('2d'),w=canvas.width,h=canvas.height;
    const color=c.createLinearGradient(0,h,0,0);
    color.addColorStop(0,blend(base,'#382c39',.29));
    color.addColorStop(.32,blend(base,'#6a3b45',.11));
    color.addColorStop(.68,base);
    color.addColorStop(1,blend(base,'#f2cc98',.17));
    c.fillStyle=color;c.fillRect(0,0,w,h);
    let seed=57;
    const random=()=>{seed=(1664525*seed+1013904223)>>>0;return seed/4294967296;};
    for(let j=0;j<5600;j++){
      const x=random()*w,y=random()*h;
      c.fillStyle=random()<.5?'rgba(247,216,169,.14)':'rgba(40,28,46,.15)';
      c.fillRect(x,y,.6+random()*2,.5+random()*.8);
    }
    if(pattern==='plaid'){
      for(let x=0;x<w;x+=32){c.fillStyle='rgba(53,31,42,.21)';c.fillRect(x,0,4,h);c.fillStyle='rgba(254,194,122,.24)';c.fillRect(x+7,0,1,h);}
      for(let y=0;y<h;y+=21){c.fillStyle='rgba(51,40,46,.24)';c.fillRect(0,y,w,3);c.fillStyle='rgba(254,194,122,.26)';c.fillRect(0,y+5,w,1);}
    }else if(pattern==='brocade'){
      for(let y=20;y<h-9;y+=29){for(let x=0;x<w;x+=34){
        const cx=x+(Math.round(y/29)%2)*17;
        c.strokeStyle='rgba(244,201,123,.39)';c.lineWidth=1.1;c.beginPath();
        c.moveTo(cx,y-5);c.quadraticCurveTo(cx+2,y-1,cx+6,y);
        c.quadraticCurveTo(cx+2,y+1,cx,y+5);
        c.quadraticCurveTo(cx-1,y+1,cx-5,y);c.quadraticCurveTo(cx-1,y-1,cx,y-5);c.stroke();
      }}
    }
    const textile=new T.CanvasTexture(canvas);textile.colorSpace=T.SRGBColorSpace;
    textile.wrapS=T.RepeatWrapping;
    return new T.MeshStandardMaterial({map:textile,roughness:.95,side:T.DoubleSide});
  }
  const hair=style.hair, skin=style.skin;
  const skinMat=solid(skin),hairMat=solid(hair);
  const blinkState={value:0};
  head.userData.blink=amount=>{blinkState.value=Math.round(clamp(Number(amount)||0,0,1)*8);};
  piece('face',skinGeometry(),skinMaterial(style,female,blinkState));
  const concha=solid(blend(skin,'#bd6a67',.28));
  for(const s of [-1,1]){
    const ear=ball('ear',v(s*.447,1.984,.005),v(.086,.114,.062),skinMat,-s*.27);
    ear.rotation.y=s*.22;
    ball('inner-ear',v(s*.477,1.984,.043),v(.050,.074,.024),concha,-s*.26);
    line('ear-fold',[v(s*.481,1.952,.064),v(s*.460,1.974,.067),v(s*.475,2.006,.066)],
      .006,skinMat);
  }
  const scalp=(theta,phi,inflate=1)=>v(.49*inflate*Math.sin(phi)*Math.sin(theta),
    2.054+.501*inflate*Math.cos(phi),-.018+.434*inflate*Math.sin(phi)*Math.cos(theta));
  const hairline=theta=>1.825-.56*Math.cos(theta)-.06*Math.cos(2*theta);
  piece('hair-cap',surface(72,33,(u,t)=>{
    const a=(u-.5)*TAU,phi=T.MathUtils.lerp(hairline(a),.002,t);
    return scalp(a,phi);
  }),hairMat);
  const shade=[hair,blend(hair,'#182237',.18),blend(hair,'#916b65',.085),blend(hair,'#eee0b6',.046)].map(c=>solid(c));
  // A sweep across the forehead, terminating above or between the eyes.
  const roots=[-1.12,-.92,-.68,-.43,-.21,.025,.26,.50,.72,.94,1.15];
  const ends=[1.80,1.70,1.51,1.54,1.43,1.53,1.42,1.39,1.55,1.72,1.85];
  roots.forEach((theta,i)=>{
    const part=female?.15:-.08;
    const tip=ends[i]+(profile.job==='Thief'?.040:0);
    const path=[
      scalp(theta*.78+part+.2,.54,1.015),
      scalp(theta+.16+part, .90,1.033),
      scalp(theta+.08+part,tip-.22,1.048),
      scalp(theta+part-.038,tip,1.05)
    ];
    lock('fringe-'+i,path,.083+(i%3)*.007,.029,shade[(i+2)%4]);
  });
  for(let i=0;i<=16;i++){
    const a=1.20+i*(TAU-2.40)/16;
    const end=1.91+.26*(.5-.5*Math.cos(a))+(female?.13:0)+.08*Math.sin(i*2.2);
    const path=[scalp(a-.21,.73,1.026),scalp(a-.15,1.15,1.042),
      scalp(a,1.64,1.052),scalp(a+.035*Math.sin(i),end,1.025)];
    lock('back-lock-'+i,path,.101,.031,shade[(i+1)%4]);
  }
  for(const s of [-1,1]){
    lock('temple-lock',[
      scalp(s*1.00,.92,1.05),scalp(s*1.20,1.42,1.063),
      scalp(s*1.16,1.71,1.074),scalp(s*(female?1.08:1.19),female?2.06:1.90,1.05)
    ],.075,.037,shade[2]);
  }
  if(female){
    for(const s of [-1,1]){
      lock('nape-tress',[v(s*.24,2.13,-.325),v(s*.35,1.99,-.33),
        v(s*.37,1.78,-.29),v(s*.27,1.61,-.27)],.118,.081,shade[s<0?0:1]);
    }
  }

  const gold=solid(blend(style.trim,'#e9b763',.38),.47);
  const hide=solid(style.leather);
  const gem=solid(blend(style.eyes,'#53b6ad',.45),.24);
  const jewel=(name,p,rx,ry,color)=>{
    ball(name+'-setting',p,v(rx,ry,.028),gold);
    ball(name+'-stone',p.clone().add(v(0,0,.018)),v(rx*.69,ry*.69,.024),color);
  };
  function beret(dye,tilt){
    const shift=-.051;
    shell('beret-felt',[
      [2.258,.456,.407,0],[2.29,.486,.43,-.016],[2.346,.516,.455,shift*.65],
      [2.423,.502,.444,shift],[2.496,.45,.396,shift],[2.555,.34,.302,shift-.007],
      [2.588,.180,.168,shift-.015],[2.598,.001,.001,shift-.023]
    ],cloth(dye,profile.job==='Merchant'?'plaid':'linen'),tilt);
    const crease=solid(blend(dye,'#63483c',.23));
    for(let i=0;i<7;i++){
      const a=i*TAU/7+.22;
      const curve=[
        [.489,.444,2.349,-.034],[.496,.447,2.409,-.049],[.446,.398,2.489,-.052],
        [.347,.306,2.551,-.063],[.185,.168,2.588,-.072],[.026,.026,2.599,-.072]
      ].map(([rx,rz,y,s])=>{
        const x=s+rx*Math.sin(a);
        return v(x,y+tilt*x,rz*Math.cos(a)-.014);
      });
      line('tailored-panel-seam',curve,.0028,crease);
    }
    ball('cloth-crown-button',v(-.074,2.602-tilt*.074,-.014),v(.027,.013,.027),crease);
    ribbon('hatband',2.276,.465,.414,.055,hide,tilt);
    ribbon('hatband-stitching',2.259,.465,.414,.008,gold,tilt);
  }
  switch(profile.job){
    case 'Novice':{
      beret(female?'#c76247':'#af5934',.135);
      const p=v(.335,2.37,.283);
      feather(p,v(.10,.227,-.01),female?'#a7cfea':'#fff0d5');
      jewel('brass-pin',p,.038,.045,gold);
      break;
    }
    case 'Merchant':{
      beret(female?'#a45137':'#a25d38',-.041);
      const brim=ball('leather-cap-visor',v(.01,2.258,.323),v(.302,.036,.176),hide);
      brim.rotation.x=-.09;
      ribbon('merchant-braid',2.298,.469,.422,.018,gold,-.041);
      jewel('trade-medallion',v(.014,2.32,.420),.040,.038,solid('#964c31'));
      break;
    }
    case 'Mage':{
      const felt=cloth(blend(style.primary,'#493c75',.40),'brocade'),band=solid(blend(style.secondary,'#423151',.45));
      const r=female?.69:.59;
      shell('witch-brim',[[2.283,.439,.37],[2.264,r*.87,r*.73],[2.268,r,r*.86],
        [2.287,r,r*.86],[2.309,r*.85,r*.73],[2.327,.43,.37]],felt,-.08,.024);
      shell('mage-crown',[[2.309,.45,.384],[2.386,.407,.358,-.006],[2.488,.316,.296,-.019],
        [2.61,.221,.21,-.047],[2.713,.136,.134,-.087],[2.778,.083,.08,-.150],
        [2.798,.043,.045,-.231],[2.759,.01,.013,-.295]],felt,-.05);
      ribbon('hat-ribbon',2.365,.429,.38,.065,band,-.06);
      ribbon('gilded-ribbon',2.349,.44,.388,.009,gold,-.06);
      jewel('mage-crystal',v(.206,2.37,.316),.043,.058,gem);
      break;
    }
    case 'Acolyte':{
      shell('chaplet',[[2.279,.445,.397],[2.311,.478,.419],[2.38,.469,.417],
        [2.465,.409,.359],[2.535,.306,.255],[2.573,.158,.137],[2.579,.01,.01]],cloth('#f0e2c8','brocade'),-.035);
      ribbon('chaplet-rim',2.31,.477,.422,.047,solid(blend(style.primary,'#658b7c',.43)),-.035);
      ribbon('gold-edge',2.292,.477,.419,.012,gold,-.035);
      const p=v(.226,2.346,.350);
      for(let i=0;i<6;i++){
        const a=i*TAU/6;
        ball('sunbeam',p.clone().add(v(Math.sin(a)*.046,Math.cos(a)*.046,.004)),
          v(.011,.028,.010),gold,-a);
      }
      jewel('sun-pin',p,.035,.035,gem);
      break;
    }
    case 'Archer':{
      ribbon('ranger-headband',2.216,.493,.468,.031,hide,.038);
      for(const s of [-1,1]){
        const green=solid(blend(style.primary,'#546a38',.50));
        const leafTip=v(s*.463,2.386,.158);
        lock('laurel-leaf',[v(s*.38,2.24,.205),v(s*.435,2.296,.186),
          v(s*.461,2.345,.169),leafTip],.043,.013,green,v(s*.5,.1,1));
        lock('laurel-leaf',[v(s*.36,2.238,.23),v(s*.39,2.268,.24),
          v(s*.421,2.303,.250)],.037,.012,gold,v(s*.6,.1,1));
      }
      break;
    }
    case 'Swordman':{
      const darkIron=solid(blend(style.metal,'#425264',.33),.54);
      ribbon('sword-band',2.218,.492,.471,.025,hide);
      const band=solid(blend(style.metal,'#d7d9cb',.42),.52);
      for(const s of [-1,1]){
        line('forged-brow',[v(0,2.184,.465),v(s*.071,2.208,.463),
          v(s*.150,2.221,.450),v(s*.229,2.226,.412)],.007,band);
      }
      jewel('sword-circlet',v(0,2.190,.466),.021,.024,solid('#a4614c'));
      for(const s of [-1,1]){
        const plate=ball('temple-plate',v(s*.392,2.25,.234),v(.056,.042,.022),darkIron,-s*.23);
        plate.rotation.y=s*.73;
        ball('brass-rivet',v(s*.407,2.256,.248),v(.012,.012,.012),gold);
      }
      break;
    }
    case 'Thief':{
      const sash=solid(blend(style.secondary,'#522d47',.60));
      ribbon('scout-headband',2.205,.491,.465,.042,sash,-.049);
      for(const s of [-1,1]){
        ball('silver-stud',v(s*.256,2.204-s*.010,.389),v(.013,.015,.012),solid(style.metal,.5));
      }
      const knot=v(-.293,2.18,-.323);
      ball('band-knot',knot,v(.058,.062,.040),sash);
      for(const s of [-1,1]){
        lock('ribbon-tail',[knot,knot.clone().add(v(-.054*s,-.096,-.021)),
          knot.clone().add(v(-.085*s,-.205,-.006)),knot.clone().add(v(-.058*s,-.265,.017))],
          .043,.012,sash,v(-.5,.03,-1));
      }
      break;
    }
  }
  return head;
}