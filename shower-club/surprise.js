// A catch awards one illustrated bubble. GiftCue already shuffles its three
// motifs. Never sample a new one while painting, encoding or saving a still.
// Coordinates follow dots.js (480x720, cropped to a 405-wide live viewport).
function surpriseFrame(p,shapes,q,time,labels){
  if(!q?.caught||!q.name||q.soft||!p||!shapes)return null;
  const since=q.surpriseAt??q.caughtAt;
  const now=time??(q.start+q.elapsed);
  const age=now-since;
  if(!(age>0&&age<1.4))return null;
  const a=smooth(0,.11,age)*(1-smooth(1.12,1.4,age))*(1-smooth(.01,.28,q.age||0));
  if(a<.001)return null;
  const k=clamp(p.rx/104,.82,1.10);
  const tag=shapes.find(b=>b.label);
  if(!labels){
    labels=shapes.filter(b=>b.label);
    if(q.people?.length>1&&typeof guestBubbles==='function')labels=labels.concat(guestBubbles(p,shapes,q));
  }
  // The sender already has the host's near shoulder. Pop on the other
  // shoulder so both drawings can be seen at once. If a guest is already
  // there, depart from the crest of that guest's bubble, never its lettering.
  const left=p.cx-p.rx-VIEW.left,right=VIEW.right-p.cx-p.rx;
  if(!tag||tag.r<=5)return null;
  const side=tag.x<p.cx?1:-1;
  const gap=side<0?left:right;
  const foot=new Side(p,side).at(.68);
  const reach=clamp((gap-12)*.5,19,29*k);
  const bloom=1-Math.exp(-14*age)*Math.cos(age*14);
  const pop=smooth(1.04,1.35,age);
  const fullness=reach*(.985+.023*Math.sin(2.2+age*5.6)+.15*pop);
  let r=fullness*bloom;
  const travel=age/1.4;
  const sway=5*k*Math.sin(age*4.9);
  const x0=foot.x+side*((14*k+sway)*(1-Math.exp(-age*7))+7*k*travel);
  const low=VIEW.left+reach+6,high=VIEW.right-reach-6;
  const border=p.cx+side*(p.rx+reach+7);
  const x=clamp(side>0?Math.max(x0,border):Math.min(x0,border),low,high);
  const lift=k*(28*(1-Math.exp(-age*5.8))+67*travel+16*travel*travel);
  let start=foot.y-2;
  for(const b of labels){
    if((b.x-p.cx)*side<=0||b.r<=0)continue;
    // Avoid a sudden lane change when a fourth guest floats in from above.
    const joined=smooth(0,20,b.r)*smooth(foot.y-116*k,foot.y-74*k,b.y);
    start=Math.min(start,foot.y-2+joined*(b.y-b.r-5-foot.y+2));
  }
  let y=start-r-lift;
  // A very tight crop or a full chorus leaves space just below the names.
  // Keep a small floating reflection on the shoulder instead of crossing them.
  const squeeze=q.people?.length>=4?1:1-smooth(29,68,gap);
  if(squeeze>0){
    let lowY=Math.max(foot.y+28*k-lift*.40,p.cy+p.ry+r+6);
    for(const b of labels)if(Math.abs(x-b.x)<reach+b.r+7)lowY=Math.max(lowY,b.y+b.r+r+6);
    y+=(lowY-y)*squeeze;
  }
  let allowed=Math.min(x-VIEW.left,VIEW.right-x,y-54,529-y)-3;
  // Distance to the head's bounding box is conservative even for a large tilt.
  const dx=Math.max(0,Math.abs(x-p.cx)-p.rx);
  const dy=Math.max(0,Math.abs(y-p.cy)-p.ry);
  allowed=Math.min(allowed,Math.hypot(dx,dy)-3);
  for(const b of labels)allowed=Math.min(allowed,Math.hypot(x-b.x,y-b.y)-b.r-4);
  r=Math.min(r,allowed);
  if(!(r>2))return null;
  return {x,y,r,age,pop,alpha:a*smooth(2,11,r)*smooth(5,20,tag.r),side,motif:q.motif||0};
}

// Optional hook in DotShower.paint: only dim nearby non-text decoration.
// These shapes are newly laid out every frame. No particles or names change.
function reserveSurprise(p,shapes,q,labels){
  const h=surpriseFrame(p,shapes,q,undefined,labels);
  if(!h)return;
  labels.push({x:h.x,y:h.y,r:h.r*h.alpha});
  for(const b of shapes){
    if(b.label)continue;
    const d=Math.hypot(b.x-h.x,b.y-h.y)-b.r-h.r;
    b.r*=1-h.alpha*(1-smooth(1,15,d));
  }
}

// The miniatures share one white pen. Curves use a local 60 x 60 design grid.
function drawCatchStamp(c,motif,phase=1){
  c.save();
  c.lineJoin=c.lineCap='round';c.lineWidth=2.15;c.strokeStyle=c.fillStyle='#fff';
  c.rotate(-.13+.07*Math.sin(phase*5));
  const star=(x,y,a)=>{
    c.beginPath();c.moveTo(x,y-a);
    for(let j=0;j<4;j++){
      const u=(j-1)*Math.PI/2,v=u+Math.PI/2;
      c.bezierCurveTo(x+Math.cos(u)*a*.28,y+Math.sin(u)*a*.28,x+Math.cos(v)*a*.28,y+Math.sin(v)*a*.28,x+Math.cos(v)*a,y+Math.sin(v)*a)
    }
    c.closePath();c.fill()
  };
  if(motif===1){ // Loops, a little knot and two loose tails.
    c.rotate(.22);
    c.beginPath();c.moveTo(-2,-1.8);
    c.bezierCurveTo(-11,-14,-17,-16,-18,-4);
    c.bezierCurveTo(-19,8,-10,5,-2,1.3);
    c.moveTo(2,-1.6);c.bezierCurveTo(11,-14,17,-13,18,-3);
    c.bezierCurveTo(19,6,10,7,2,1.4);
    c.moveTo(-1,2.3);c.bezierCurveTo(-7,5,-4,12,-13,15);
    c.moveTo(1,2.4);c.bezierCurveTo(8,5,4,14,14,14);c.stroke();
    c.beginPath();c.arc(0,0,2.8,0,Math.PI*2);c.stroke();
    c.lineWidth=1.28;c.beginPath();c.moveTo(-3,.1);c.lineTo(-10,-3.2);
    c.moveTo(3,0);c.lineTo(9,-3);c.stroke();star(1,-14,3.4)
  }else if(motif===2){ // A falling star with two loose comet tails.
    c.save();c.translate(6,-4);c.rotate(.20);c.beginPath();
    c.moveTo(0,-13);
    c.bezierCurveTo(2,-4,3,-2,12,0);c.bezierCurveTo(3,2,2,3,0,13);
    c.bezierCurveTo(-2,4,-3,2,-12,0);c.bezierCurveTo(-3,-2,-2,-4,0,-13);
    c.stroke();c.restore();
    c.beginPath();c.moveTo(-3,-.6);c.bezierCurveTo(-8,2,-14,6,-18,13);
    c.moveTo(.2,4);c.quadraticCurveTo(-7,8,-11,17);c.stroke();
    star(-10,-10,4.7);star(12,11,3.6)
  }else{ // A looping heart with a second inner stroke.
    c.beginPath();c.moveTo(.8,15.1);
    c.bezierCurveTo(-5,9.5,-22,-2.1,-14,-11.3);
    c.bezierCurveTo(-10.4,-15.6,-3,-13.6,-.3,-6);
    c.bezierCurveTo(4,-13.6,12,-16,15.6,-10);
    c.bezierCurveTo(21,-1,6,10,-1.5,16.4);c.stroke();
    c.lineWidth=1.55;c.beginPath();c.moveTo(-10,-4);c.quadraticCurveTo(-9,.4,-4,4.4);c.stroke();
    star(14,10,4.9)
  }
  c.restore()
}
function drawSurprise(c,p,shapes,reply,t){
  const h=surpriseFrame(p,shapes,reply,t);
  if(!h||!c||!c.globalAlpha)return;
  const {x,y,r,age,pop,alpha,motif}=h;
  c.save();
  c.translate(x,y);c.scale(r/30,r/30);
  c.lineCap=c.lineJoin='round';
  const base=c.globalAlpha*alpha,turn=age*.68;
  c.globalAlpha=base*(1-pop);
  // A cool veil in the middle keeps the white mark visible against light
  // interiors. Warm reflected light lives only in the last few edge pixels.
  if(opal)film(c,28.8,t,1);
  const glass=c.createRadialGradient(-4,-4,4,0,0,29);
  glass.addColorStop(0,'#17245759');glass.addColorStop(.70,'#20296064');
  glass.addColorStop(.88,'#d4a9ff48');glass.addColorStop(1,'#cef4ff68');
  c.beginPath();c.arc(0,0,28.4,0,Math.PI*2);c.fillStyle=glass;if(!opal)c.fill();
  const rim=c.createLinearGradient(-23,-22,22,23);
  rim.addColorStop(0,'#9efaff');rim.addColorStop(.27,'#fff');rim.addColorStop(.68,'#f9ccff');rim.addColorStop(1,'#ffdfc3');
  c.lineWidth=airy?.81:1.65;c.strokeStyle=rim;c.globalAlpha=base*(airy?.28:1);
  if(pop<.001)c.stroke();
  else for(let j=0;j<4;j++){
    const start=j*Math.PI/2+turn;
    c.beginPath();c.arc(0,0,28.4,start+.72*pop,start+Math.PI/2-.72*pop);c.stroke()
  }
  c.globalAlpha=base*(1-pop);
  c.strokeStyle="#fff";c.lineWidth=1.85;if(airy)c.globalAlpha*=.18;
  c.beginPath();c.arc(0,0,24.6,3.64+turn*.31,4.14+turn*.31);c.stroke();
  c.lineWidth=1.05;c.beginPath();c.arc(0,0,25,.65+turn*.26,1.22+turn*.26);c.stroke();
  c.globalAlpha=base*(1-pop);c.save();c.globalAlpha*=smooth(.008,.16,age);
  c.shadowColor='#242457ae';c.shadowBlur=2.3;c.shadowOffsetY=1;
  const size=1+.084*Math.sin(Math.PI*smooth(.04,.49,age))-.14*pop;
  c.scale(size,size);drawCatchStamp(c,motif,age);c.restore();
  c.restore();
  return h
}

