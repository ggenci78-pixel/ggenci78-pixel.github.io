// The last water jets return through both sides of the portrait. Three
// diminishing wavefronts carry the singer's envelope back across the glass.
function drawEchoRoom(c,p,shapes,q){
  const t=q?.age;
  if(!c||!p||!q?.sent||!(t>=0&&t<2.48)||!(c.globalAlpha>0))return;
  const env=signatureProfile(q),base=c.globalAlpha;
  const rx=p.rx*1.02+3,ry=p.ry*1.02+2,f=min(rx,ry),cx=clamp(p.cx,112,368);
  const cy=clamp(p.cy,209,388),hi=clamp(cy-ry,95,198);
  const room=(x,y)=>{
    let v=min(x-VIEW.left-2,VIEW.right-x-2,y-64,505-y,
      f*(Math.hypot((x-p.cx)/rx,(y-p.cy)/ry)-1));
    for(const h of shapes||[])if(h.label)v=min(v,Math.hypot(x-h.x,y-h.y)-h.r-2);
    return v
  };
  const axis={cx,cy,up:cy-hi+71,down:150};
  const roll=clamp(p.roll||0,-.28,.28)*.46;
  const clear=1-smooth(1.79,2.41,t);
  const gap=clamp((hi-96)/2.3,12,33);
  const k=clamp((hi-81)/90,.5,1.16);
  const peak=hi-15-gap;
  c.save();c.lineCap=c.lineJoin='round';c.strokeStyle=c.fillStyle='#fff';
  const line=(pts,w,a)=>sigStroke(c,pts,w,a,room,base);
  const flare=(x,y,r,a)=>{
    r=min(r,room(x,y)-1);if(r<1||a<.01)return;
    c.globalAlpha=base*clamp(a);c.fillStyle='#fff';inkStar(c,x,y,r,.1)
  };
  // Signed arc coordinate, 0 directly above the hair, ±1 at the shoulders.
  function at(u,j=0,offset=0){
    const s=u<0?-1:1,z=abs(u),a=z*1.98;
    const breath=sin(t*4-j*.54+z*3.8),aura=smooth(.61,2.4,t)*6;
    const shoulder=clamp(s<0?cx-p.lx:p.sx-cx,rx+16,rx+50);
    const due=clamp((t-(.61+j*.07))/.58);
    const spread=j*(.18+.82*(1-(1-due)**2));
    const limit=s<0?cx-VIEW.left:VIEW.right-cx;
    const half=min(limit-8,rx+39+spread*18+offset);
    const wave=3.1*sin(u*6.8+t*2.1)+2.5*sin(11*u-t*3.2)+1.8*breath;
    const amp=env.at(.5+u*.49);
    const cap=peak-spread*gap+wave*k-amp*k*3-aura-offset;
    const x=cx+s*(sin(a)*(half+wave*.55)+(shoulder-half*.91)*smooth(.8,1,z));
    const y=cy-(cy-cap)*cos(a)+roll*(x-cx)+(z**3)*22;
    return [x,y]
  }
  // Reverse the spray. A curved tangent keeps each white dash aligned with its path.
  if(t<1.10){
    for(const s of [-1,1]){
      const shoulder=new Side(p,s);
      const seed=seeded(45278+7*s);
      for(let i=0;i<34;i++){
        const v=seed(),r=seed(),delay=seed()*.21;
        const start=shoulder.at(.32+.59*r),goal=.05+.65*v;
        const z=clamp((t-delay)/(.7+.08*r-.12*v));
        if(z<=0||z>=1)continue;
        const pt=m=>{
          const e=1-(1-m)**1.64;
          const b=at(s*mix(1,goal,e),0,16*(r-.5)*sin(PI*m));
          const cross=smooth(0,.38,m),sway=sin(PI*m);
          return [mix(start.x,b[0],cross)+s*(11+11*r)*sway,mix(start.y,b[1],smooth(0,.40,m))-sway*(13+17*v)]
        };
        const [x,y]=pt(z),amp=sin(PI*z)**.52;
        if(room(x,y)<4)continue;
        if(i%7===2){
          c.globalAlpha=base*amp*.92;c.lineWidth=1.05;c.beginPath();c.arc(x,y,(2+4*r)*amp,0,PI*2);c.stroke()
        }else line([pt(max(0,z-.0045-.006*r)),[x,y]],1.08+.53*r,amp*.94)
      }
    }
  }
  // The outer line lifts and fades first. The inner line repeats after it.
  const reach=smooth(.12,.77,t);
  const alpha=smooth(.11,.52,t)*clear;
  for(const j of [1,-1,0]){
    const early=j===0,dt=j===1?.59:.84;
    const reveal=early?reach:smooth(dt,dt+.59,t);
    if(!reveal)continue;
    const strength=early?alpha:(j===1?.88:.63)*smooth(dt,dt+.31,t)*(1-smooth(dt+1.06,dt+1.64,t));
    const lo=early?1-reveal:0,hiU=early?1:.87*reveal;
    for(const s of [-1,1]){
      const path=[];
      for(let n=0;n<=78;n++)path.push(at(s*mix(lo,hiU,n/78),j));
      opalRim(c,path,room,base,early?17:8,strength,t+.58*j,axis);
      line(path,early?2.25:1.3,strength);
      const w=early?lo:hiU;
      flare(...at(s*w,j),early?13*(1-smooth(.72,.91,t)):7*sin(reveal*PI),strength);
      // A narrow secondary reflection lags behind the leading wave.
      if(early&&t>.49){
        const edge=[];
        for(let n=0;n<=44;n++){
          const z=mix(max(.15,lo),.97,n/44);
          edge.push(at(s*z,0,(3.5+4.2*sin(z*8+1.3*t))*sin(PI*n/44)))
        }
        line(edge,1.0,strength*.78);
        const sparkle=.12+.77*((t*.59+(s>0?.52:.90))%1);
        flare(...at(s*sparkle),15.8*sin(PI*(sparkle-.12)/.77),strength)
      }
    }
  }
  // A few suspended beads roll down each rim like water on a shower wall.
  for (const s of [-1,1]) for(let i=0;i<5;i++){
    const trail=clamp((t-.69-.076*i-.059*s)/1.23);
    if(!(trail>0&&trail<1))continue;
    const u=.37+.094*i+.16*trail;
    const [x,y]=at(s*u,0,-6-9*trail);
    const z=sin(PI*trail)**.68,rr=min(room(x,y)-2,(2.0+2.8*sin(i*2.27+s)**2)*z);
    if(rr<.7)continue;
    c.globalAlpha=base*z*.88;c.lineWidth=.94;
    c.beginPath();c.arc(x,y,rr,0,2*PI);c.stroke();
    if(i%3===1)flare(x-s*.65*rr,y-.84*rr,4.7*z,z,.12)
  }
  // The five bold strokes in the centre are echoed by thin shower dashes.
  const live=smooth(.49,.89,t)*clear;
  if(live>.005){
    c.beginPath();c.globalAlpha=base*live;c.lineWidth=1.28;
    for(let i=-42;i<=42;i++){
      if(abs(i)<6)continue;
      const u=i/76,a=u*1.98,amp=env.at(.5+.88*u);
      const [x,y]=at(u);
      const z=(1.9+amp*12.2+2.1*sin(4*u+6*t)**2)*k*smooth(.57,.39,abs(u));
      if(!(z>1&&room(x,y)>z+2))continue;
      c.moveTo(x+sin(a)*3,y-cos(a)*3);c.lineTo(x+sin(a)*(z+3),y-cos(a)*(z+3))
    }
    c.stroke();
  }
  if(t>.48){
    const frame={show:clear,point:(s,u)=>at(s*(.1+.97*u),0)};
    opalGuests(c,q,env,frame,room,base);
  }
  const op=smooth(.58,.84,t)*(1-smooth(1.81,2.23,t));
  if(op>0){
    const [x,y]=at(0),r=min(19.5*k,room(x,y)-2);
    if(r>8){
      const u=op*(1+.12*sin(PI*smooth(.62,1.03,t)));
      c.save();c.translate(x,y);c.scale(u*r/20,u*r/20);
      c.globalAlpha=base*op;
      const grad=c.createLinearGradient(-17,-17,17,17);
      grad.addColorStop(0,'#bdfdff');grad.addColorStop(.32,'#759afc');grad.addColorStop(.65,'#947cff');grad.addColorStop(1,'#ffd9ed');
      c.fillStyle=grad;c.beginPath();c.arc(0,0,20,0,PI*2);c.fill();c.lineWidth=1.32;c.stroke();
      c.beginPath();c.arc(0,0,17,3.63,4.51);c.stroke();
      c.beginPath();c.lineWidth=3.17;
      for(let j=-2;j<=2;j++){
        const h=(8.3-3.1*abs(j))*(.91+.22*env.at(.5+j*.16+.06*sin(t*5)));
        c.moveTo(j*5.24,-h);c.lineTo(j*5.24,h)
      }
      c.stroke();c.fillStyle='#fff';inkStar(c,14,-13,5.9,.1);c.restore()
    }
  }
  c.restore()
}

