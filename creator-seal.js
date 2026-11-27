// The fitting room seal is an original brass astrolabe with a suspended bell at each pole.
export function engraveSeal(canvas){
  canvas.width=canvas.height=1280;
  const c=canvas.getContext('2d');
  c.translate(640,640);
  c.scale(2,2);
  const ice='#83ddd3',silver='#ddfff3',brass='#c8aa72';
  const tau=Math.PI*2;
  function circle(r,color,width=1,start=0,end=tau){
    c.strokeStyle=color;c.lineWidth=width;c.beginPath();c.arc(0,0,r,start,end);c.stroke();
  }
  function lines(points,color,width=1,close=false){
    c.strokeStyle=color;c.lineWidth=width;c.beginPath();c.moveTo(...points[0]);
    for(const point of points.slice(1))c.lineTo(...point);
    if(close)c.closePath();c.stroke();
  }
  function diamond(x,y,r){
    c.beginPath();c.moveTo(x,y-r);c.lineTo(x+r*.55,y);c.lineTo(x,y+r);c.lineTo(x-r*.55,y);c.closePath();
    c.fillStyle=brass;c.fill();
  }
  const at=(a,r)=>[r*Math.cos(a),r*Math.sin(a)];
  const mist=c.createRadialGradient(0,0,45,0,0,307);
  mist.addColorStop(0,'#59abae00');mist.addColorStop(.72,'#5ac9b714');mist.addColorStop(.92,'#64f6d615');mist.addColorStop(1,'#5ac9b700');
  c.fillStyle=mist;c.fillRect(-320,-320,640,640);
  // Paint diffused light first so the later engraved lines retain their edges.
  c.shadowColor='#67ddcb';c.shadowBlur=13;
  c.globalAlpha=.24;circle(294,ice,2.4);circle(250,ice,1.8);
  for(let i=0;i<4;i++)circle(121,ice,2.4,i*tau/4+.06,i*tau/4+1.15);
  c.shadowBlur=0;
  c.globalAlpha=.60;circle(298,ice,.8);circle(294,ice,1.7);circle(281,brass,.7);circle(254,ice,1.3);circle(250,ice,.6);
  for(let i=0;i<120;i++){
    const a=i*tau/120,r=i%5===0?283:289;
    lines([at(a,r),at(a,293)],i%5===0?brass:ice,i%5===0?1.3:.75);
  }
  for(let i=0;i<24;i++){
    c.save();c.rotate(i*tau/24);c.translate(0,-269);
    // Engraved marks are constructed from one stem and a small set of cuts.
    if(i%6===0){lines([[-7,5],[0,-8],[7,5],[-7,5]],silver,1.35);diamond(0,7,2.5);}
    else{
      lines([[0,6],[0,-7],[5,-3]],ice,1.4);
      lines(i%3===0?[[-5,-3],[0,1],[5,-3]]:i%3===1?[[-5,3],[0,0]]:[[0,2],[5,5],[5,0]],ice,1.1);
    }
    c.restore();
  }
  c.globalAlpha=.43;
  for(let i=0;i<8;i++){
    const a=i*tau/8-Math.PI/2;
    lines([at(a,239),at(a+tau/8,118),at(a+tau/4,239)],ice,.95);
    lines([at(a-.027,224),at(a,242),at(a+.027,224)],brass,1.15);
    const [x,y]=at(a,239);c.save();c.translate(x,y);circle(5,silver);circle(2,brass);c.restore();
  }
  circle(166,ice,.7);circle(121,brass,.7);circle(115,ice,1.25);
  for(let i=0;i<4;i++){
    const a=i*tau/4;c.globalAlpha=.80;circle(247,silver,1.7,a+.15,a+.64);
    c.save();c.rotate(a);diamond(0,-298,7);c.restore();
  }
  for(let i=0;i<8;i++){
    const [x,y]=at(i*tau/8,239);const glow=c.createRadialGradient(x,y,0,x,y,15);
    glow.addColorStop(0,'#d4fff5db');glow.addColorStop(.12,'#84f5deaa');glow.addColorStop(1,'#6ce8d100');
    c.globalAlpha=.8;c.fillStyle=glow;c.fillRect(x-15,y-15,30,30);
  }
  // Small irregular stars are outside the inked figure and inside the quiet outer border.
  for(let i=0;i<71;i++){
    const a=i*2.39996,r=152+((i*61)%158),[x,y]=at(a,r);
    c.globalAlpha=.22+(i%5)*.09;c.fillStyle=i%4===0?brass:silver;
    c.beginPath();c.arc(x,y,i%9===0?1.55:.7,0,tau);c.fill();
  }
  return canvas;
}
