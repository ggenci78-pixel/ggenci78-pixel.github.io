// Voice Signature. A response keeps a short list of levels only. Blend a
// fixed absolute scale with local accents to retain dynamics in quiet rooms.
function signatureProfile(q){
  const raw=(q.trace||[]).slice(-72).map(v=>Number.isFinite(v)?clamp(v):0);
  const gesture=q.mode==='move'||q.kind==='gesture'||q.signature==='motion',tap=q.kind==='tap'||q.signature==='tap';
  if(!raw.length||!raw.some(x=>x>.04)){
    // An input-free tap has its own pen flourish. Never present it as a
    // recording or recover a previous guest's contour.
    raw.splice(0,raw.length,...(gesture?[.02,.26,.59,.96,.73,.28,.04]:
       [.02,.15,.41,.68,.47,.2,.47,.86,.97,.63,.28,.11,.05]));
  }
  let last=raw.length-1;
  while(last>2&&raw[last]<.09)last--;
  const values=raw.slice(0,last+1);
  const top=max(.1,...values),sorted=values.slice().sort((a,b)=>a-b);
  const low=min(top-.105,sorted[floor(.19*(sorted.length-1))]);
  const amp=values.map((x,i)=>mix(x,((values[i-1]??x)+(values[i+1]??x))*.5,.24));
  const energy=amp.reduce((s,x)=>s+x,0)/amp.length;
  const y=amp.map(a=>clamp(.38*a+.62*clamp((a-low)/(top-low))));
  const h=y.length;
  const peaks=[];
  for(let i=0;i<h;i++){
    if(y[i]<.42||y[i]<(y[i-1]||0)||y[i]<=(y[i+1]||0))continue;
    const prev=peaks.at(-1);
    if(prev==null||i-prev>=max(3,Math.round(h*.115))&&min(...y.slice(prev,i+1))<min(y[i],y[prev])-.18)peaks.push(i);
    else if(y[i]>y[prev])peaks[peaks.length-1]=i
  }
  if(!peaks.length)peaks.push(floor(h*.5));
  // A held note has a plateau. Place its flourish at the middle of that
  // plateau instead of putting all the weight on the last sampled frame.
  const accents=peaks.map(i=>{
    let a=i,b=i;
    while(a>0&&abs(y[a-1]-y[i])<.032)a--;
    while(b<h-1&&abs(y[b+1]-y[i])<.032)b++;
    return {u:(a+b+1)/(2*h),v:y[i]}
  });
  function at(t){
    const k=clamp(t)*(h-1),i=floor(k);
    return mix(y[i],y[min(h-1,i+1)],k-i)
  }
  return {at,accents,energy,length:h,gesture,tap}
}
function signatureTier(q){return q.combo>=5?5:q.combo>=3||q.people?.length>=3?3:1}
function signatureTitle(q){if(q.combo>=5&&typeof finaleLabel==='function'&&chosenFinale(q)!=='heart')return finaleLabel(q).tag.toUpperCase();return ({1:'SHOWER',3:'RIPPLE',5:'UPSTREAM'})[signatureTier(q)]}
// Keep the hero shape readable before the secondary variations. Return a
// local coordinate for each point on a continuous top-to-bottom half-path.
function sigCurve(tier,s,u){
  const a=PI*u;
  if(tier===1)return [s*sin(a),-cos(a)];
  if(tier===3)return [s*sin(a)*(1+.055*sin(2*a)), -cos(a)-s*.135*sin(a)];
  const halfway=.43;
  const pts=u<halfway?[0,-.75,.33,-1.24,1.02,-1.03,1,-.38]:[1,-.38,.99,.14,.48,.65,0,1];
  const z=u<halfway?u/halfway:(u-halfway)/(1-halfway),m=1-z;
  const cubic=i=>m*m*m*pts[i]+3*m*m*z*pts[i+2]+3*m*z*z*pts[i+4]+z*z*z*pts[i+6];
  return [s*cubic(0),cubic(1)]
}
function inkStar(c,x,y,r,angle=0){
  if(r<.35)return;
  c.save();c.translate(x,y);c.rotate(angle);c.beginPath();
  c.moveTo(0,-r);
  c.bezierCurveTo(.095*r,-.18*r,.14*r,-.1*r,.79*r,0);
  c.bezierCurveTo(.14*r,.1*r,.095*r,.18*r,0,r);
  c.bezierCurveTo(-.095*r,.18*r,-.14*r,.1*r,-.79*r,0);
  c.bezierCurveTo(-.14*r,-.1*r,-.095*r,-.18*r,0,-r);
  c.closePath();c.fill();c.restore()
}
// A two-sided pen line, thin at each extremity. Samples outside the safe
// area and those behind the head or name are never joined across the gap.
function sigStroke(c,pts,width,alpha,room,base,taper=0){
  if(alpha<.01||pts.length<2)return;
  c.globalAlpha=base*clamp(alpha);
  c.lineWidth=width;c.beginPath();
  let pen=false;
  for(let i=0;i<pts.length;i++){
    const [x,y]=pts[i];
    if(room(x,y)<width*.53+1.2){pen=false;continue}
    if(pen)c.lineTo(x,y);else c.moveTo(x,y);
    pen=true
  }
  c.stroke();
  if(!taper)return;
  // Split into a few broad, rounded strokes so the line feels hand-drawn.
  for(let j=0;j<4;j++){
    const trim=floor((j+1)*.093*pts.length);
    if(trim<1)break;
    sigStroke(c,pts.slice(trim,pts.length-trim),width+(j+1)*taper*.25,alpha,room,base)
  }
}
// The three-gift ripple starts at the two shoulders. Two staggered chains
// of hollow drops carry the ring into the oblique orbit. Use the same pen
// and exclusion test as the orbit to keep the face clear.
function slingWater(p,t,span,cx,cy,z,env,drawLine,drawBead,star){
  if(t>.99||!Number.isFinite(p.lx+p.sx+p.ly+p.sy))return;
  for(const s of [-1,1]){
    const source=new Side(p,s).at(.48),space=(s<0?cx-VIEW.left:VIEW.right-cx);
    const width=min(span(s)*1.075,space-6)*.984;
    function at(k){
      const u=clamp(k),bend=sin(PI*u),reach=1-(1-u)**2;
      const angle=s>0?-.86+.94*u:.7-.91*u;
      const endX=cx+s*width*cos(angle)*z;
      const endY=cy+(-83*s*cos(angle)+42*sin(angle)+5*sin((s>0?0:3*PI)+3*angle+t*.4))*z;
      return [mix(source.x,endX,reach)+s*bend*13,mix(source.y-1,endY,smooth(0,1,u))-bend*(17+10*env.at(u))]
    }
    const q=clamp((t-.02)/.71),w=sin(PI*q);
    const pts=[];
    for(let i=0;i<=50;i++)pts.push(at(q-.29*(i/50)));
    drawLine(pts,1.05,w*.78,.94);
    for(let i=0;i<10;i++){
      const k=(t-.032*i)/.675;
      if(k<=0||k>=1)continue;
      const [x,y]=at(k),a=sin(PI*k)**.66;
      if(i===0)star(x,y,10*a,a,.14*s);
      else drawBead(x+6*sin(i*3.93)*a,y+8*cos(i*2.98)*a,(1.3+3.4*sin(i*5.82)**2)*a,.92*a,i%3===0)
    }
  }
}
function signatureFrame(p,q,env){
  const tier=signatureTier(q),t=q.age,flavor=q.motif||0;
  const rx=p.rx*1.03+3,ry=p.ry*1.05+4;
  const lift=tier===5?clamp((t-.27)/.67):clamp(t/.72);
  const open=tier===5?lift:clamp((t-.025)/.68),ease=1-(1-open)**3,fade=1-smooth(1.51,2.22,t);
  const show=(tier===5?smooth(.317,.692,t):smooth(.02,.33,t))*fade,rise=smooth(1.3,2.25,t);
  const ink=1-(1-lift)**(tier===5?1.52:2.65);
  const bump=sin(PI*clamp((t-.16)/.72))*.036;
  const z=tier===5?.94+.06*ease+.018*sin(PI*lift)+.018*rise:.64+.36*ease+bump+.03*rise;
  const cx=clamp(p.cx,135,345);
  const cy=clamp(p.cy-10-7*rise,203,366);
  const up=clamp(cy-89,70,ry+(tier===1?49:tier===3?59:82));
  const down=clamp(499-cy,70,ry+(tier===1?40:tier===3?50:76));
  const span=s=>max(32,min((s<0?cx-VIEW.left:VIEW.right-cx)-12,rx+(tier===1?42:tier===3?59:73)));
  function point(s,u,layer=0){
    let [xx,yy]=sigCurve(tier,s,u);
    const a=PI*u,k=sin(a),bend=sin(a*4+.43*flavor+.25*t)*k;
    const wave=env.at(clamp((u-.02)/.9)),v=k*(wave-.43);
    const glide=tier===3?sin(a*3.2+1.4*s+.8*t):cos(a*4-.4*t);
    // The same peaks drive lift, the broad strokes, and the written mark.
    let dx=tier===3?s*k*(4+3*wave)*glide:s*(3*v+2*bend);
    let dy=tier===5?-3*bend-4*v:tier===3?4*k*glide-6*v:2*bend-4*v;
    if(layer===1){
      const d=(tier===3?15:7.6)*glide*(.67+.45*wave)*sin(PI*clamp(u))**.52;
      dx+=s*k*d;dy+=-cos(a)*d;
    }
    if(layer===2){dx-=s*k*9;dy+=10*cos(a)}
    return [cx+z*(xx*span(s)+dx),cy+z*(yy*(yy<0?up:down)+dy)]
  }
  return {point,show,cx,cy,up,down,span,ink,z}
}
// Freeze and release the exact shower from the last instant of the voice.
// Upper rows run back towards the ceiling. The hair and shoulder drops rise
// along the outside of the face and snap onto the very same signed outline.
function returnPath(d,p,t,point){
  const s=d.s,a=d.key/109,b=d.seed,top=d.mode===0;
  const x0=p.cx+p.rx*d.xx,y0=p.cy+p.ry*d.yy;
  const u=clamp((t-.125-a*.058)/(.47+b*.23));
  const k=smooth(0,1,u),crest=sin(PI*k);
  if(top){
    const len=(1.08+2.27*d.r+.7*b)*clamp(p.rx/100,.66,1.34);
    const y=y0-(y0+38)*k;
    return {x:x0+s*crest*(3+10*a),y,dir:d.a*(1-k),size:len*(1+.96*crest),fade:(1-smooth(.52,.92,u))*max(smooth(49,78,y),smooth(0,22,min(x0-160,299-x0))),u}
  }
  // Lower drops take the long outside lane. Airborne beads at the top
  // settle into the cleft and the upper lobes instead of crossing the eyes.
  const v=clamp((d.yy+1.07)/2.25);
  const route=clamp(.018+v**.75*(.27+.67*a)+.14*b*(1-v),.003,.957);
  const [xx,yy]=point(s,route);
  const y=mix(y0,yy,k)-(15+23*a)*crest;
  const skirt=sqrt(max(0,1-((y-p.cy)/(p.ry+5))**2))*(p.rx+5);
  const x=p.cx+s*max(skirt,abs(mix(x0,xx,k)-p.cx)+crest*(12+24*b));
  return {x,y,dir:mix(d.a,-s*(.22+.40*b),k),size:(.91+d.r)*(1+1.53*crest),
    fade:1-smooth(.77,1,u),u}
}
function riverUp(c,p,frame,q,labels){
  if(typeof chosenFinale==='function'&&chosenFinale(q)!=='heart'){if(q.age>.40)return}
  const t=q.age;
  if(t<0||t>1.03)return;
  const {point}=signatureFrame(p,q,signatureProfile(q));
  c.save();const alpha=c.globalAlpha*(1-smooth(.06,.396,t));
  c.lineJoin=c.lineCap='round';c.strokeStyle=c.fillStyle='#fff';
  const groups=Array.from({length:6},()=>[]);
  for(const drops of [frame.sheet,frame.loose])for(const d of drops){
    const {x,y,dir,size,u,fade}=returnPath(d,p,t,point);
    if(fade<.02||y< -12||y>506||x<41||x>439)continue;
    if(t<.39&&labels.some(a=>Math.hypot(x-a.x,y-a.y)<a.r*(1-smooth(.12,.39,t))+4))continue;
    const pulse=sin(PI*u),large=d.mode&&d.key%5===0;
    if(large&&u>.025){
      const r=(2+5*d.seed)*pulse;
      c.globalAlpha=alpha*fade*.95;c.beginPath();c.lineWidth=1.27;
      c.arc(x,y,r+.73,0,PI*2);c.stroke();
      if(d.seed>.55)inkStar(c,x,y-r,6.8*pulse,.2);
      continue
    }
    const dx=size*sin(dir),dy=size*cos(dir);
    const j=(d.r>.96?3:0)+min(2,floor(fade*3));
    groups[j].push(x-dx,y-dy,x+dx,y+dy);
    if(d.mode&&d.seed>.94){c.globalAlpha=alpha*fade;inkStar(c,x,y,9*pulse,.2)}
  }
  for(let i=0;i<6;i++){
    const g=groups[i];if(!g.length)continue;
    c.globalAlpha=alpha*(i%3+1)/3*(i>2?.97:.73);
    c.lineWidth=i>2?1.61:1.06;c.beginPath();
    for(let j=0;j<g.length;j+=4){c.moveTo(g[j],g[j+1]);c.lineTo(g[j+2],g[j+3])}
    c.stroke()
  }
  c.restore()
}

// Soap film lives on the existing signed curve, in the same local tracking
// coordinates. Nested strokes simulate the clear core, the thin reflection
// and the much softer transmitted colour. Every width gets its own clearance
// test rather than using a blurred layer that would spill onto the face.
function opalRim(c,pts,room,base,width,opacity,phase,axis){
  if(opacity<.015||typeof c.createLinearGradient!=='function')return;
  const {cx,cy,up,down}=axis;
  const skew=.32*sin(phase);
  const g=c.createLinearGradient(cx+skew*up,cy-up,cx-skew*down,cy+down);
  const slide=.062*sin(phase+.4);
  g.addColorStop(0,'#dfceff');
  g.addColorStop(.12+slide,'#91c8ff');
  g.addColorStop(.32+slide,'#6effff');
  g.addColorStop(.49+slide,'#adc4ff');
  g.addColorStop(.68+slide,'#ecaeff');
  g.addColorStop(.86+slide,'#ffc6d8');
  g.addColorStop(1,'#d2edff');
  c.save();c.strokeStyle=g;
  for(const [factor,a] of [[1.56,.032],[1.23,.05],[.98,.076],[.78,.117],[.61,.142],[.46,.23],[.32,.41]]){
    sigStroke(c,pts,width*factor,opacity*a,room,base)
  }
  c.restore()
}

// One pearl for each actual sender (not each purchase). Their positions
// settle in arrival order and stay stable during the dedication. The same
// pressure sample used in the pen drives each pearl's travelling sheen.
function opalGuests(c,q,env,frame,room,base){
  const count=min(5,q.people?.length||0),tier=signatureTier(q),t=q.age;
  if(!count||!c.createRadialGradient)return;
  const start=tier===5?.49:.26;
  if(t<=start||t>=2.19)return;
  const {show,point}=frame;
  const slots=[[1,.27],[-1,.61],[1,.72],[-1,.36],[-1,.8]];
  c.save();
  for(let j=0;j<count;j++){
    const [s,u]=slots[j];
    const a=clamp((t-start-.054*j)/.61);
    if(a<=0)continue;
    const hold=1-(1-a)**3,fade=show*smooth(.04,.56,a)*(1-smooth(1.56,2.09,t));
    if(fade<.015)continue;
    const h=mix(.77,u,hold)-.096*smooth(1.18,1.97,t),
      pulse=env.at(clamp(h+.12*sin(t*4.0+j))),r0=tier===5?15.6:tier===3?12:9;
    const xy=point(s,h),dir=point(s,h+.002),dx=dir[0]-xy[0],dy=dir[1]-xy[1];
    const len=max(.001,Math.hypot(dx,dy)),nx=s*dy/len,ny=-s*dx/len;
    const d=(r0+4)*(.86+.14*hold)+13*smooth(1.38,2.1,t);
    const x=xy[0]+d*nx,y=xy[1]+d*ny;
    const r=min(room(x,y)-2,r0*(.78+.19*pulse+.07*cos(j+t*4))*smooth(0,.42,a));
    if(r<2)continue;
    const col=c.createRadialGradient(x-.22*r,y-.32*r,.08*r,x,y,r);
    col.addColorStop(0,'#d8ffff48');col.addColorStop(.6,'#9893f649');
    col.addColorStop(.83,'#a99cfbb5');col.addColorStop(1,j%2?'#ffc7fbef':'#90f9ffee');
    c.globalAlpha=base*fade;c.fillStyle=col;c.strokeStyle='#fff';
    c.lineWidth=1.03;c.beginPath();c.arc(x,y,r,0,2*PI);c.fill();c.stroke();
    c.strokeStyle='#fafaff';c.lineWidth=max(.86,.165*r);
    c.beginPath();c.arc(x,y,.76*r,PI*1.12,PI*1.42);c.stroke();
    c.strokeStyle='#ffd5e7';c.lineWidth=1.12;
    c.beginPath();c.arc(x,y,.82*r,.15*PI,.39*PI);c.stroke();
    c.fillStyle='#fff';const sx=x+r*.57,sy=y-r*.74;
    inkStar(c,sx,sy,min(room(sx,sy)-1,r*(.44+.37*pulse)),.16)
  }
  c.restore()
}

function drawFlourish(c,p,shapes,q){
  if(!c||!p||!q||!shapes||!c.globalAlpha)return;
  const tag=shapes.find(b=>b.label&&b.r>6),t=q.age;
  if(q.sent?(!Number.isFinite(t)||t<0||t>=2.5):(!tag||!(q.elapsed>.72)))return;
  if(q.sent&&q.combo>=5&&typeof showFinale==='function'&&chosenFinale(q)!=='heart')return showFinale(c,p,shapes,q);
  const base=c.globalAlpha,tier=signatureTier(q),flavor=q.motif||0;
  const rx=p.rx*1.03+3,ry=p.ry*1.05+4,minor=min(rx,ry);
  const names=shapes.filter(b=>b.label&&b.r>0);
  if(!(minor>0))return;
  function room(x,y){
    let g=min(x-VIEW.left-2,VIEW.right-2-x,y-66,510-y);
    if(g<0)return g;
    const a=(x-p.cx)/rx,b=(y-p.cy)/ry;
    g=min(g,(sqrt(a*a+b*b)-1)*minor);
    for(const n of names){
      const dx=x-n.x,dy=y-n.y;
      if(abs(dx)<n.r+34&&abs(dy)<n.r+34)g=min(g,sqrt(dx*dx+dy*dy)-n.r*(1+abs(n.squash||0))-2)
    }
    return g
  }
  c.save();c.lineCap=c.lineJoin='round';c.fillStyle=c.strokeStyle='#fff';
  const line=(pts,w,a,taper)=>sigStroke(c,pts,w,a,room,base,taper);
  const sparkle=(x,y,size,opa,rot=0)=>{
    const r=min(room(x,y)-1.6,size);
    if(r<1)return;c.globalAlpha=base*clamp(opa);inkStar(c,x,y,r,rot)
  };
  const bubble=(x,y,r,opacity,filled=false)=>{
    r=min(room(x,y)-1.5,r);if(r<.5||opacity<.01)return;
    c.globalAlpha=base*clamp(opacity);c.lineWidth=clamp(.74+r*.045,.85,1.45);
    if(airy&&!filled){c.save();c.translate(x,y);membrane(c,r,q.elapsed);c.restore();return}
    c.beginPath();c.arc(x,y,r,0,2*PI);filled?c.fill():c.stroke()
  };
  if(!q.sent){
    const u=clamp((q.elapsed-.73)/.68),v=q.progress||0;
    if(!airy)for(const s of [-1,1]){
      const pts=[];
      for(let i=0;i<=28;i++){
        const a=(i/28-.5)*1.17+.35*s*u,r=tag.r+5+17*(1-(1-u)**3);
        pts.push([tag.x+sin(a)*r,tag.y+s*cos(a)*r])
      }
      const l=sin(PI*u);
      line(pts,1.5,l,.55);sparkle(...pts[s>0?4:23],8*l,l,.23)
    }
    if(q.caught){
      const air=q.air||0;
      for(let i=0;i<(airy?3:6);i++){
        const a=2.4*i+air*.68,k=(i*.635+.5*air)%1,r=tag.r+6+(1-k)*(19+v*18);
        const x=tag.x+r*sin(a),y=tag.y+r*cos(a),l=sin(k*PI)*smooth(0,.2,air);
        if(i%3===1)sparkle(x,y,9*l,l,.32);else bubble(x,y,2+l*2.7,l)
      }
    }
    // The additional beads physically close in on the nickname as gifts
    // accumulate. A purchase never skips the catch or starts a response.
    const n=airy?0:min(4,max(0,(q.combo||1)-1));
    for(let j=0;j<n;j++){
      const dir=j%2?1:-1,dist=tag.r+14+floor(j/2)*16;
      const a=.32*sin(q.elapsed*3+j)+.27*dir;
      const x=tag.x+dist*sin(a),y=tag.y+dir*dist*cos(a);
      bubble(x,y,(j>1?5:8)*smooth(.04,.26,q.elapsed),.91);
      sparkle(x-5,y-6,3.7,.98,.2)
    }
    c.restore();return
  }
  const env=signatureProfile(q);
  const frame=signatureFrame(p,q,env),{point,show,cx,cy,up,down,span,ink,z}=frame;
  // Sweep from the named bubble to the two ends of the frame.
  const source=tag||{x:p.cx-p.rx-25,y:p.cy+35,r:21};
  const from=source.x<cx?-1:1;
  if(tier!==5&&tag&&t<.42){
    for(const s of [-1,1]){
      const arm=clamp(t/.59),u=clamp(.61+s*.53*arm),l=point(from,u),end=clamp(t/.25);
      const pts=[];
      for(let i=0;i<=32;i++){
        const h=i/32;
        pts.push([mix(source.x,l[0],h)-sin(PI*h)*9*from,mix(source.y,l[1],h)-sin(PI*h)*16])
      }
      line(pts,1.38,end*(1-smooth(.10,.34,t)),.68)
    }
  }
  // Main silhouette. All tiers read in white, even on a still frame.
  for(const s of [-1,1]){
    const pts=[],extra=[],n=126;
    const start=(tier===5?.74:.47)*(1-ink),end=tier===5?.74+.26*ink:.47+.53*ink;
    for(let i=0;i<=n;i++){
      const u=mix(start,end,i/n);pts.push(point(s,u));extra.push(point(s,u,1))
    }
    const shimmer=show*(.86+.12*env.at(clamp(.82*t))+.07*env.energy);
    opalRim(c,pts,room,base,tier===5?25:tier===3?13:10,
      (tier===5?1:tier===3?.78:.65)*shimmer,t*1.6+s*1.8+.23*flavor,frame);
    line(pts,tier===5?3.2:2.13,show);
    if(tier!==1)line(extra,tier===5?1.23:1.16,show*.83);
    const idx=s===1?31:82;
    line(pts.slice(idx-22,idx+25),tier===5?2.7:1.8,show,tier===5?3.5:1.65);
    if(tier===1)line(extra.slice(s>0?6:75,s>0?36:108),1.3,.86*show,.6);
    const head=pts[s>0?pts.length-1:0];
    sparkle(...head,13*sin(PI*ink),show);
    // A crest of level-sensitive marks follows the upper rim. The breaks
    // between words form actual spaces, even for the same sender and tier.
    const wave=(tier===5?smooth(.60,1.04,t):smooth(.17,.66,t))*(1-smooth(1.39,1.97,t));
    const count=tier===5?44:tier===3?35:27;
    c.globalAlpha=base*wave;c.lineWidth=tier===5?1.76:1.46;c.beginPath();
    for(let j=0;j<count;j++){
      const u=(j+.5)/count,a=(s>0?u:1-u),pos=.045+.36*u;
      const [x,y]=point(s,pos),[x2,y2]=point(s,pos+.002);
      const d=max(.01,Math.hypot(y2-y,x2-x)),nx=(y2-y)*s/d,ny=(x-x2)*s/d;
      const h=(1.4+(tier===5?22:tier===3?19:16)*env.at(a)**1.24)*sin(PI*u)**.48;
      const reach=min(h*wave,room(x,y)-6);
      if(reach<1)continue;
      c.moveTo(x+nx*4.2,y+ny*4.2);c.lineTo(x+nx*(4.2+reach),y+ny*(4.2+reach))
    }
    c.stroke();
    const amp=show*(.89+.11*cos(7*t+s));
    const shine=point(s,s<0?.22:.462);
    sparkle(...shine,(tier===5?21:15)*amp,show,s*.15);
    sparkle(shine[0]+s*11,shine[1]-13,5.4*amp,show,-s*.2);
    if(tier===5){
      const hi=point(s,.84);
      sparkle(...hi,8*amp,show,.18);
      line(extra.slice(65,106),2.3,.72*show,1.35)
    }
  }
  if(tier===3){
    slingWater(p,t,span,cx,cy,z,env,line,bubble,sparkle);
    // A slanting satin loop with front/back occlusion.
    for(let k=0;k<2;k++){
      const pts=[];
      for(let i=0;i<=188;i++){
        const a=2*PI*i/188,xx=cos(a);
        pts.push([cx+min(span(xx<0?-1:1)*1.075,(xx<0?cx-VIEW.left:VIEW.right-cx)-6)*xx*z*.984,cy+(-83*xx+(42+k*10)*sin(a)+5*sin(3*a+t*.4))*z])
      }
      if(!k)opalRim(c,pts,room,base,18,show,t*2.1+1.3,frame);
      line(pts,k?1.48:2.6,show);
      if(k===1)for(const j of [18,108])sparkle(...pts[j],9*show,show,.14)
    }
  }
  // Shuffled accents are secondary, independent from combo size.
  const n=tier===5?34:tier===3?20:13;
  for(let i=0;i<n;i++){
    const s=(i%2)?1:-1,h=(i*.618033+.15*flavor)%1;
    const a=(i*.371+.078*flavor)%1,k=clamp((t-(tier===5?.46:0)-a*.26)/(tier===5?1.7:2.13)),l=sin(PI*k)**.63;
    const u=(.09+.85*h+.07*(1-k))%1,pt=point(s,u,2);
    const r=(11+34*a)*(1-(1-clamp(k*2))**3);
    const x=pt[0]+s*sin(PI*u)*r*cos(i*4.31),y=pt[1]-cos(PI*u)*r-45*k*k;
    if((i+flavor)%4===0)sparkle(x,y,3+6*l*a,l,.43*i+k);
    else bubble(x,y,(2.1+10*a*a)*l,l*.96,i%5===0&&a<.4)
  }
  opalGuests(c,q,env,frame,room,base);
  if(tier===5){
    const u=smooth(.73,.96,t)*(1-smooth(1.42,1.96,t));
    sparkle(cx,cy-up*.75*z,18.8*u,u,.04);
    sparkle(cx,cy+down*z,10*u,u,.04);
  }
  c.restore()
}

