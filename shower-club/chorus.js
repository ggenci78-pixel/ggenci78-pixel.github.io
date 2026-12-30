// All positions are in the tracking coordinate space. Keep each guest in its
// own lane. A single host gesture releases the full group, once.
// The room selects the silhouette, falling water and echo path. Glass
// selects the bubble membrane and condensation, independently of the room.
let warmRoom=true,iridescentGlass=true,daylightPose=null;
function applyMaterials(room,glass){
  warmRoom=room;iridescentGlass=glass;
  opal=glass;
  // Only the old blue introduction delays its lettering for a flying orb.
  prismCue=!room
}
function photoPose(){
  if(warmRoom&&daylightPose)return {...daylightPose};
  if(warmRoom)return {...sampleView(),quality:1,roll:0};
  return {cx:240,cy:300,rx:125,ry:135,lx:79,ly:495,sx:409,sy:480,roll:-.07,quality:1}
}
function guestBubbles(p,shapes,q){
  const group=q.people||[],tag=shapes.find(b=>b.label),items=[];
  if(group.length<2)return items;
  const primary=tag?.x<p.cx?-1:1;
  const clock=q.start+q.elapsed;
  for(let i=1;i<group.length;i++){
    const sender=group[i],age=clock-sender.at;
    if(age<0)continue;
    const s=i===1||i===3?-primary:primary;
    const gap=s<0?p.cx-VIEW.left-p.rx:VIEW.right-p.cx-p.rx;
    const room=clamp((gap-12)*.5,16,27);
    const swell=sin(PI*clamp(age/.52));
    const r=room*smooth(.015,.25,age)*(1+.072*swell+.065*q.progress);
    if(r<2)continue;
    let x=p.cx+s*(p.rx+gap*.54+3.7*sin(q.elapsed*2+i));
    const shoulder=new Side(p,s).at(.65);
    const target=shoulder.y-r-9-[0,0,111,97,198][i];
    const ride=clamp(q.air/2);
    let y=target-49*ride+sin(q.elapsed*1.69+i)*6-57*smooth(0,1,q.softAge);
    y-=38*(1-smooth(0,.43,age))+14*smooth(.05,.61,q.age);
    if(gap<2*r+6){y=min(y,p.cy-p.ry-r-12);x=p.cx+s*p.rx*.71}
    const blocked=items.concat(tag?[tag]:[]);
    const fitY=(ay,ax=x)=>ay>61+r&&ay<527-r&&blocked.every(z=>Math.hypot(z.x-ax,z.y-ay)>r+z.r+7)
       &&Math.hypot((ax-p.cx)/(p.rx*.90+r),(ay-p.cy)/(p.ry*.99+r))>=1;
    x=clamp(x,VIEW.left+r+6,VIEW.right-r-6);
    let good=fitY(y);
    if(!good){
      for(let dy=1;dy<315&&!good;dy+=2)for(const sign of [-1,1])if(fitY(y+sign*dy)){y+=sign*dy;good=true;break}
    }
    if(!good){
      for(const ax of [82,397,161,318,240])if(fitY(100,ax)){x=ax;y=100;good=true;break}
    }
    if(good)items.push({x,y,r,label:true,guest:sender,glyphSize:r*1.02,phase:q.elapsed,ageOfReply:q.age,voice:q.progress,heart:smooth(.08,.37,q.age)})
  }
  return items
}
function drawEcho(c,p,shapes,reply,encore,penAlpha=1){
  const extra=guestBubbles(p,shapes,reply),total=shapes.concat(extra);
  const age=reply.age,clear=smooth(.05,.39,age);
  if(reply.combo<5&&encore.active&&age<.64){
    c.save();c.globalAlpha*=.64*(1-smooth(.13,.59,age));encore.paint(c,p,total);c.restore()
  }
  if(reply.combo<5&&reply.sent&&age<.46){
    c.save();c.globalAlpha*=.42*(1-smooth(.09,.44,age));drawReplyWave(c,p,total,reply);c.restore()
  }
  // Once the names have merged, keep the entire silhouette uninterrupted.
  drawFlourish(c,p,clear>=1?[]:total,reply);
  if(reply.caught&&!reply.sent&&penAlpha>0){c.save();c.globalAlpha*=penAlpha;drawPen(c,reply,clamp(p.cy+p.ry+118,557,567),true);c.restore()}
  if(reply.sent&&age<.72)joinNames(c,p,total,reply);

  c.save();c.lineCap=c.lineJoin='round';c.fillStyle=c.strokeStyle='white';
  c.globalAlpha*=1-clear;
  for(const b of extra){
    const z=smooth(.06,.45,reply.age)*(1-smooth(.82,1.71,reply.age));
    c.save();c.lineWidth=1.04;
    c.beginPath();c.arc(b.x,b.y,b.r,0,2*PI);
    c.fillStyle='rgba(10,20,55,.25)';c.fill();c.fillStyle='#fff';c.stroke();
    if(z>0){
      c.save();c.globalAlpha*=z*.85;
      c.beginPath();c.arc(b.x,b.y,b.r+6+min(1.4,reply.age)*13,0,2*PI);c.lineWidth=.83;c.stroke();c.restore()
    }
    if(b.r>6)lettering(c,b,b.guest.name);
    c.restore()
  }
  // Tiny handwritten response mark for a bubble that drifted away.
  // Never call this a personal dedication if the host did not respond.
  if(reply.soft){
    const tag=shapes.find(b=>b.label),u=clamp(reply.softAge/.97);
    if(tag)for(let j=0;j<7;j++){
      const a=j*2.4+u*.3,r=tag.r+8+22*u;
      c.beginPath();c.arc(tag.x+cos(a)*r,tag.y+sin(a)*r,(3+2*cos(j))*sin(u*PI),0,PI*2);c.stroke()
    }
  }
  c.restore();
  return total
}
// The last line is built from the recorded pressure peaks. No raw audio.
function drawPen(c,q,y,live=false){
  if(live&&!q.trace?.length)return;
  const env=signatureProfile(q);
  const amp=live?smooth(.01,.25,q.air)*(1-.35*q.progress):smooth(.13,.51,q.age)*(1-smooth(1.87,2.46,q.age));
  if(amp<=0)return;
  const w=live?156:152+min(106,env.length*1.9),k=live?1:1-(1-clamp((q.age-.17)/.86))**2.4;
  const n=134,peaks=env.accents,full=peaks.length;
  c.save();c.globalAlpha*=amp;c.lineJoin=c.lineCap='round';
  c.lineWidth=live?1.6:2.05;c.strokeStyle=c.fillStyle='white';c.translate(240,y);
  if(opal){c.shadowColor='#93afff';c.shadowBlur=5;c.strokeStyle=spectrum(c,-.46*w,0,.47*w,0,true)}
  c.beginPath();let x=0,h=0;
  for(let i=0;i<=n*k;i++){
    const u=i/n,v=env.at(u),b=sin(PI*u);
    // Each attack draws a loop. A pause leaves a flat stretch of paper.
    x=w*(u-.5);h=2.8*cos(PI*1.07*u)-2.1*sin(PI*u);
    for(const a of peaks){
      const z=(u-(.115+a.u*.77))*(full>4?10:full>2?7:5.4);
      if(abs(z)>1)continue;
      const ww=(1+cos(z*PI))*.5*a.v;
      h-=ww*(live?11:13)*sin(PI*(z+.43));x-=ww*min(25,w/full*.34)*sin(PI*z)
    }
    h+=v*b*(live?6:4)*sin(PI*u*7);
    if(!i)c.moveTo(x,h);else c.lineTo(x,h)
  }
  c.stroke();
  if(live){c.beginPath();c.arc(x,h,2.3,0,PI*2);c.fill()}
  else inkStar(c,x,h,4.4+4.7*sin(PI*k),.2);
  c.restore()
}
function joinNames(c,p,shapes,q){
  if(airy)return driftJoin(c,p,shapes,q)
  const a=q.age,t=clamp(a/.68),z=t*t*(3-2*t);
  if(t<=0||t>=1)return;
  c.save();c.fillStyle=c.strokeStyle='white';c.lineWidth=1.26;
  for(const b of shapes)if(b.label){
    const s=b.x<p.cx?-1:1,xx=s<0?VIEW.left+15:VIEW.right-15;
    const path=k=>[mix(b.x,xx,sin(k*PI)*.5)+s*sin(k*PI*2)*3,mix(b.y,clamp(p.cy-p.ry-14,95,248),k)];
    const r=mix(b.r*.84,3.8,z),[x,y]=path(z);
    if(Math.hypot((x-p.cx)/(p.rx+r),(y-p.cy)/(p.ry+r))<=1)continue;
    c.globalAlpha=sin(PI*t)**.57;
    if(opal){c.save();c.translate(x,y);film(c,r,a,0);c.restore()}
    c.beginPath();c.arc(x,y,r,0,2*PI);c.stroke();
    inkStar(c,x,y,2+6*z,.35)
  }
  c.restore()
}
function signEcho(c,q,y){
  if(!q.visible)return;
  const shifted=q.combo>=5?{...q,visible:true,age:q.age-.35*(1-smooth(.86,1.84,q.age))}:q;
  if(shifted.age<0)return;
  drawDedication(c,shifted,y);
  drawPen(c,shifted,y+38)
}
function signatureWash(c,q,p){
  if(!q?.sent)return;
  const gain=smooth(.01,.32,q.age)*(1-smooth(1.48,2.26,q.age));
  if(!gain)return;
  c.save();c.globalAlpha*=gain;
  const g=c.createRadialGradient(p.cx,p.cy,32,p.cx,p.cy,265);
  g.addColorStop(0,'#09092500');g.addColorStop(.35,'#130e3100');g.addColorStop(.65,'#19113e55');g.addColorStop(1,signatureTier(q)===5?'#1b123eb8':'#12103283');
  c.fillStyle=g;c.fillRect(37.5,0,405,720);c.restore()
}
function contrastWash(c,opacity){
  c.save();c.globalAlpha*=opacity;
  const g=c.createLinearGradient(0,0,0,720);
  g.addColorStop(0,'#0b124a46');g.addColorStop(.38,'#0b124a12');g.addColorStop(.72,'#0a103945');g.addColorStop(1,'#080c271e');
  c.fillStyle=g;c.fillRect(37.5,0,405,720);c.restore()
}

// The shutter is opt-in. Never capture or keep a camera frame automatically.
function echoPrint(c,q,sign,p){
  c.save();
  const shade=c.createLinearGradient(0,485,0,720);
  shade.addColorStop(0,'#0b124400');shade.addColorStop(1,'#07143799');
  c.fillStyle=shade;c.fillRect(37.5,485,405,235);
  if(sign)signEcho(c,{...q,visible:true,age:1.1},clamp(p.cy+p.ry+85,539,573));
  c.strokeStyle=c.fillStyle='#fff';c.lineWidth=.85;c.globalAlpha=.87;
  c.beginPath();c.moveTo(63,640);c.lineTo(417,640);c.stroke();
  c.textAlign='left';c.textBaseline='middle';c.font='italic 24px "Times New Roman",serif';
  c.fillText('Shower Club',63,671);
  c.font='500 10px "Helvetica Neue",Arial,sans-serif';c.textAlign='right';
  c.fillText(!q?'BUBBLE FM':(signatureTitle(q)+'   /   '+(q.people.length>1?'TOGETHER':'SOLO')),417,672);
  c.restore()
}

